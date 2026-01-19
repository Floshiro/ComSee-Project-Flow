import { Router, Request, Response } from "express";
import { db } from "./db";
import { imagePromptTemplates, insertImagePromptTemplateSchema } from "@shared/schema";
import { eq, desc } from "drizzle-orm";

const router = Router();

router.get("/", async (req: Request, res: Response) => {
  try {
    const templates = await db
      .select()
      .from(imagePromptTemplates)
      .orderBy(desc(imagePromptTemplates.createdAt));
    res.json(templates);
  } catch (error) {
    console.error("Error fetching image prompt templates:", error);
    res.status(500).json({ error: "Failed to fetch image prompt templates" });
  }
});

router.get("/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const [template] = await db
      .select()
      .from(imagePromptTemplates)
      .where(eq(imagePromptTemplates.id, id));
    
    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }
    res.json(template);
  } catch (error) {
    console.error("Error fetching image prompt template:", error);
    res.status(500).json({ error: "Failed to fetch image prompt template" });
  }
});

router.post("/", async (req: Request, res: Response) => {
  try {
    const data = insertImagePromptTemplateSchema.parse(req.body);
    const [template] = await db
      .insert(imagePromptTemplates)
      .values(data)
      .returning();
    res.status(201).json(template);
  } catch (error) {
    console.error("Error creating image prompt template:", error);
    res.status(500).json({ error: "Failed to create image prompt template" });
  }
});

router.put("/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    const validated = insertImagePromptTemplateSchema.partial().parse(req.body);
    
    const [template] = await db
      .update(imagePromptTemplates)
      .set({
        ...validated,
        updatedAt: new Date(),
      })
      .where(eq(imagePromptTemplates.id, id))
      .returning();
    
    if (!template) {
      return res.status(404).json({ error: "Template not found" });
    }
    res.json(template);
  } catch (error) {
    console.error("Error updating image prompt template:", error);
    res.status(500).json({ error: "Failed to update image prompt template" });
  }
});

router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(imagePromptTemplates).where(eq(imagePromptTemplates.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting image prompt template:", error);
    res.status(500).json({ error: "Failed to delete image prompt template" });
  }
});

export default router;
