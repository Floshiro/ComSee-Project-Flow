import { Router } from "express";
import { db } from "./db";
import { wpQualityAudits } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { requireAuth } from "./auth";

const router = Router();

// GET /api/wp-audits?clientId=X
router.get("/", requireAuth, async (req: any, res: any) => {
  try {
    const clientId = req.query.clientId ? parseInt(req.query.clientId) : null;

    const results = clientId
      ? await db.select().from(wpQualityAudits).where(eq(wpQualityAudits.clientId, clientId)).orderBy(desc(wpQualityAudits.createdAt))
      : await db.select().from(wpQualityAudits).orderBy(desc(wpQualityAudits.createdAt));

    res.json(results);
  } catch (error: any) {
    console.error("Error fetching wp audits:", error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/wp-audits/:id
router.get("/:id", requireAuth, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id);
    const [audit] = await db.select().from(wpQualityAudits).where(eq(wpQualityAudits.id, id));
    if (!audit) return res.status(404).json({ error: "Audit not found" });
    res.json(audit);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/wp-audits
router.post("/", requireAuth, async (req: any, res: any) => {
  try {
    const { clientId, name, status, assigneeId, checkData, pages } = req.body;
    const [created] = await db
      .insert(wpQualityAudits)
      .values({
        clientId: clientId || null,
        name: name || "Nouvel audit",
        status: status || "en_cours",
        assigneeId: assigneeId || null,
        checkData: checkData || {},
        pages: pages || [],
      })
      .returning();
    res.status(201).json(created);
  } catch (error: any) {
    console.error("Error creating wp audit:", error);
    res.status(500).json({ error: error.message });
  }
});

// PATCH /api/wp-audits/:id
router.patch("/:id", requireAuth, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id);
    const { name, status, assigneeId, clientId, checkData, pages } = req.body;

    const updateData: any = { updatedAt: new Date() };
    if (name !== undefined) updateData.name = name;
    if (status !== undefined) updateData.status = status;
    if (assigneeId !== undefined) updateData.assigneeId = assigneeId;
    if (clientId !== undefined) updateData.clientId = clientId;
    if (checkData !== undefined) updateData.checkData = checkData;
    if (pages !== undefined) updateData.pages = pages;

    const [updated] = await db
      .update(wpQualityAudits)
      .set(updateData)
      .where(eq(wpQualityAudits.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: "Audit not found" });
    res.json(updated);
  } catch (error: any) {
    console.error("Error updating wp audit:", error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/wp-audits/:id
router.delete("/:id", requireAuth, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(wpQualityAudits).where(eq(wpQualityAudits.id, id));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
