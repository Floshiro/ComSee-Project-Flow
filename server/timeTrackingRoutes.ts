import { Router } from "express";
import { db } from "./db";
import { timeEntries, tasks, users } from "@shared/schema";
import { eq, desc, and, isNull, sql } from "drizzle-orm";
import { z } from "zod";

const router = Router();

const startTimeEntrySchema = z.object({
  taskId: z.number().int().positive(),
  description: z.string().max(500).optional(),
});

const stopTimeEntrySchema = z.object({
  entryId: z.number().int().positive().optional(),
});

const addTimeEntrySchema = z.object({
  taskId: z.number().int().positive(),
  duration: z.number().int().min(1).max(86400),
  description: z.string().max(500).optional().nullable(),
});

router.get("/task/:taskId", async (req: any, res) => {
  try {
    const taskId = parseInt(req.params.taskId);
    
    const entries = await db
      .select()
      .from(timeEntries)
      .where(eq(timeEntries.taskId, taskId))
      .orderBy(desc(timeEntries.startTime));
    
    res.json(entries);
  } catch (error) {
    console.error("Error fetching time entries:", error);
    res.status(500).json({ error: "Failed to fetch time entries" });
  }
});

router.get("/task/:taskId/total", async (req: any, res) => {
  try {
    const taskId = parseInt(req.params.taskId);
    
    const result = await db
      .select({
        totalSeconds: sql<number>`COALESCE(SUM(${timeEntries.duration}), 0)`,
      })
      .from(timeEntries)
      .where(and(
        eq(timeEntries.taskId, taskId),
        eq(timeEntries.isRunning, false)
      ));
    
    res.json({ totalSeconds: result[0]?.totalSeconds || 0 });
  } catch (error) {
    console.error("Error calculating total time:", error);
    res.status(500).json({ error: "Failed to calculate total time" });
  }
});

router.get("/active", async (req: any, res) => {
  try {
    const userId = req.session?.userId || "demo-user";
    
    const activeEntry = await db
      .select({
        entry: timeEntries,
        task: tasks,
      })
      .from(timeEntries)
      .innerJoin(tasks, eq(timeEntries.taskId, tasks.id))
      .where(and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.isRunning, true)
      ))
      .limit(1);
    
    if (activeEntry.length > 0) {
      res.json({
        ...activeEntry[0].entry,
        taskTitle: activeEntry[0].task.title,
      });
    } else {
      res.json(null);
    }
  } catch (error) {
    console.error("Error fetching active time entry:", error);
    res.status(500).json({ error: "Failed to fetch active time entry" });
  }
});

router.post("/start", async (req: any, res) => {
  try {
    const userId = req.session?.userId || "demo-user";
    
    const validationResult = startTimeEntrySchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ error: validationResult.error.errors[0]?.message || "Invalid input" });
    }
    
    const { taskId, description } = validationResult.data;

    const existingActive = await db
      .select()
      .from(timeEntries)
      .where(and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.isRunning, true)
      ));
    
    if (existingActive.length > 0) {
      const activeEntry = existingActive[0];
      const now = new Date();
      const durationSeconds = Math.floor((now.getTime() - new Date(activeEntry.startTime).getTime()) / 1000);
      
      await db
        .update(timeEntries)
        .set({
          endTime: now,
          duration: durationSeconds,
          isRunning: false,
        })
        .where(eq(timeEntries.id, activeEntry.id));
    }

    const [newEntry] = await db
      .insert(timeEntries)
      .values({
        taskId,
        userId,
        startTime: new Date(),
        description: description || null,
        isRunning: true,
      })
      .returning();
    
    res.status(201).json(newEntry);
  } catch (error) {
    console.error("Error starting time tracking:", error);
    res.status(500).json({ error: "Failed to start time tracking" });
  }
});

router.post("/stop", async (req: any, res) => {
  try {
    const userId = req.session?.userId || "demo-user";
    
    const validationResult = stopTimeEntrySchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ error: validationResult.error.errors[0]?.message || "Invalid input" });
    }
    
    const { entryId } = validationResult.data;

    let activeEntry;
    
    if (entryId) {
      const entries = await db
        .select()
        .from(timeEntries)
        .where(eq(timeEntries.id, entryId));
      activeEntry = entries[0];
    } else {
      const entries = await db
        .select()
        .from(timeEntries)
        .where(and(
          eq(timeEntries.userId, userId),
          eq(timeEntries.isRunning, true)
        ));
      activeEntry = entries[0];
    }
    
    if (!activeEntry) {
      return res.status(404).json({ error: "No active time entry found" });
    }

    const now = new Date();
    const durationSeconds = Math.floor((now.getTime() - new Date(activeEntry.startTime).getTime()) / 1000);

    const [updated] = await db
      .update(timeEntries)
      .set({
        endTime: now,
        duration: durationSeconds,
        isRunning: false,
      })
      .where(eq(timeEntries.id, activeEntry.id))
      .returning();
    
    res.json(updated);
  } catch (error) {
    console.error("Error stopping time tracking:", error);
    res.status(500).json({ error: "Failed to stop time tracking" });
  }
});

router.post("/add", async (req: any, res) => {
  try {
    const userId = req.session?.userId || "demo-user";
    
    const validationResult = addTimeEntrySchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ error: validationResult.error.errors[0]?.message || "Invalid input" });
    }
    
    const { taskId, duration, description } = validationResult.data;

    const now = new Date();
    const startTime = new Date(now.getTime() - duration * 1000);

    const [newEntry] = await db
      .insert(timeEntries)
      .values({
        taskId,
        userId,
        startTime,
        endTime: now,
        duration,
        description: description || null,
        isRunning: false,
      })
      .returning();
    
    res.status(201).json(newEntry);
  } catch (error) {
    console.error("Error adding time entry:", error);
    res.status(500).json({ error: "Failed to add time entry" });
  }
});

router.delete("/:id", async (req: any, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(timeEntries).where(eq(timeEntries.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting time entry:", error);
    res.status(500).json({ error: "Failed to delete time entry" });
  }
});

router.get("/user/summary", async (req: any, res) => {
  try {
    const userId = req.session?.userId || "demo-user";
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const entries = await db
      .select({
        entry: timeEntries,
        task: tasks,
      })
      .from(timeEntries)
      .innerJoin(tasks, eq(timeEntries.taskId, tasks.id))
      .where(and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.isRunning, false)
      ))
      .orderBy(desc(timeEntries.startTime));

    let todayTotal = 0;
    let weekTotal = 0;
    let monthTotal = 0;

    entries.forEach(({ entry }) => {
      const entryDate = new Date(entry.startTime);
      const duration = entry.duration || 0;
      
      if (entryDate >= today) {
        todayTotal += duration;
      }
      if (entryDate >= weekStart) {
        weekTotal += duration;
      }
      if (entryDate >= monthStart) {
        monthTotal += duration;
      }
    });

    res.json({
      todaySeconds: todayTotal,
      weekSeconds: weekTotal,
      monthSeconds: monthTotal,
      recentEntries: entries.slice(0, 10).map(({ entry, task }) => ({
        ...entry,
        taskTitle: task.title,
      })),
    });
  } catch (error) {
    console.error("Error fetching time summary:", error);
    res.status(500).json({ error: "Failed to fetch time summary" });
  }
});

export default router;
