import { Router, Request, Response } from "express";
import { db } from "./db";
import { aiPrompts, insertAiPromptSchema } from "@shared/schema";
import { eq, desc } from "drizzle-orm";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    const prompts = await db
      .select()
      .from(aiPrompts)
      .orderBy(desc(aiPrompts.createdAt));
    res.json(prompts);
  } catch (error) {
    console.error("Error fetching AI prompts:", error);
    res.status(500).json({ error: "Failed to fetch AI prompts" });
  }
});

router.get("/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const [prompt] = await db
      .select()
      .from(aiPrompts)
      .where(eq(aiPrompts.id, id));
    
    if (!prompt) {
      return res.status(404).json({ error: "Prompt not found" });
    }
    res.json(prompt);
  } catch (error) {
    console.error("Error fetching AI prompt:", error);
    res.status(500).json({ error: "Failed to fetch AI prompt" });
  }
});

router.get("/by-name/:name", async (req: Request, res: Response) => {
  try {
    const name = req.params.name;
    const [prompt] = await db
      .select()
      .from(aiPrompts)
      .where(eq(aiPrompts.name, name));
    
    if (!prompt) {
      return res.status(404).json({ error: "Prompt not found" });
    }
    res.json(prompt);
  } catch (error) {
    console.error("Error fetching AI prompt by name:", error);
    res.status(500).json({ error: "Failed to fetch AI prompt" });
  }
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const data = insertAiPromptSchema.parse(req.body);
    const [prompt] = await db
      .insert(aiPrompts)
      .values(data)
      .returning();
    res.status(201).json(prompt);
  } catch (error) {
    console.error("Error creating AI prompt:", error);
    res.status(500).json({ error: "Failed to create AI prompt" });
  }
});

router.put("/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const data = req.body;
    
    const [prompt] = await db
      .update(aiPrompts)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(aiPrompts.id, id))
      .returning();
    
    if (!prompt) {
      return res.status(404).json({ error: "Prompt not found" });
    }
    res.json(prompt);
  } catch (error) {
    console.error("Error updating AI prompt:", error);
    res.status(500).json({ error: "Failed to update AI prompt" });
  }
});

router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(aiPrompts).where(eq(aiPrompts.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting AI prompt:", error);
    res.status(500).json({ error: "Failed to delete AI prompt" });
  }
});

export default router;
