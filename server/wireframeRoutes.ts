import { Router } from "express";
import { db } from "./db";
import { 
  wireframes, 
  wireframePages, 
  wireframeElements,
  insertWireframeSchema,
  insertWireframePageSchema,
  insertWireframeElementSchema
} from "@shared/schema";
import { eq, asc } from "drizzle-orm";
import { z } from "zod";

const router = Router();

router.get("/wireframes", async (req, res) => {
  try {
    const allWireframes = await db.select().from(wireframes).orderBy(asc(wireframes.createdAt));
    res.json(allWireframes);
  } catch (error) {
    console.error("Error fetching wireframes:", error);
    res.status(500).json({ error: "Failed to fetch wireframes" });
  }
});

router.get("/wireframes/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [wireframe] = await db.select().from(wireframes).where(eq(wireframes.id, id));
    
    if (!wireframe) {
      return res.status(404).json({ error: "Wireframe not found" });
    }

    const pages = await db.select().from(wireframePages)
      .where(eq(wireframePages.wireframeId, id))
      .orderBy(asc(wireframePages.position));

    const pagesWithElements = await Promise.all(
      pages.map(async (page) => {
        const elements = await db.select().from(wireframeElements)
          .where(eq(wireframeElements.pageId, page.id))
          .orderBy(asc(wireframeElements.zIndex));
        return { ...page, elements };
      })
    );

    res.json({ ...wireframe, pages: pagesWithElements });
  } catch (error) {
    console.error("Error fetching wireframe:", error);
    res.status(500).json({ error: "Failed to fetch wireframe" });
  }
});

router.post("/wireframes", async (req, res) => {
  try {
    const validationResult = insertWireframeSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({ error: "Invalid data", details: validationResult.error.errors });
    }

    const { name, description, projectId, clientId, seoAuditId, width, height, backgroundColor } = validationResult.data;
    const userId = (req as any).user?.id || (req as any).session?.userId || "demo";

    const [newWireframe] = await db.insert(wireframes).values({
      name: name || "Nouveau wireframe",
      description,
      projectId,
      clientId,
      seoAuditId,
      width: width || 1200,
      height: height || 800,
      backgroundColor: backgroundColor || "#ffffff",
      createdBy: userId,
    }).returning();

    const [defaultPage] = await db.insert(wireframePages).values({
      wireframeId: newWireframe.id,
      name: "Page 1",
      position: 0,
    }).returning();

    res.json({ ...newWireframe, pages: [{ ...defaultPage, elements: [] }] });
  } catch (error) {
    console.error("Error creating wireframe:", error);
    res.status(500).json({ error: "Failed to create wireframe" });
  }
});

router.patch("/wireframes/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const updates = req.body;

    const [updated] = await db.update(wireframes)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(wireframes.id, id))
      .returning();

    res.json(updated);
  } catch (error) {
    console.error("Error updating wireframe:", error);
    res.status(500).json({ error: "Failed to update wireframe" });
  }
});

router.delete("/wireframes/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    const pages = await db.select().from(wireframePages).where(eq(wireframePages.wireframeId, id));
    for (const page of pages) {
      await db.delete(wireframeElements).where(eq(wireframeElements.pageId, page.id));
    }
    await db.delete(wireframePages).where(eq(wireframePages.wireframeId, id));
    await db.delete(wireframes).where(eq(wireframes.id, id));

    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting wireframe:", error);
    res.status(500).json({ error: "Failed to delete wireframe" });
  }
});

router.post("/wireframes/:id/pages", async (req, res) => {
  try {
    const wireframeId = parseInt(req.params.id);
    const { name } = req.body;

    const existingPages = await db.select().from(wireframePages)
      .where(eq(wireframePages.wireframeId, wireframeId));
    
    const [newPage] = await db.insert(wireframePages).values({
      wireframeId,
      name: name || `Page ${existingPages.length + 1}`,
      position: existingPages.length,
    }).returning();

    res.json({ ...newPage, elements: [] });
  } catch (error) {
    console.error("Error creating page:", error);
    res.status(500).json({ error: "Failed to create page" });
  }
});

router.patch("/wireframe-pages/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const updates = req.body;

    const [updated] = await db.update(wireframePages)
      .set(updates)
      .where(eq(wireframePages.id, id))
      .returning();

    res.json(updated);
  } catch (error) {
    console.error("Error updating page:", error);
    res.status(500).json({ error: "Failed to update page" });
  }
});

router.delete("/wireframe-pages/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(wireframeElements).where(eq(wireframeElements.pageId, id));
    await db.delete(wireframePages).where(eq(wireframePages.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting page:", error);
    res.status(500).json({ error: "Failed to delete page" });
  }
});

router.post("/wireframe-pages/:pageId/elements", async (req, res) => {
  try {
    const pageId = parseInt(req.params.pageId);
    const elementData = { ...req.body, pageId };

    const validationResult = insertWireframeElementSchema.safeParse(elementData);
    if (!validationResult.success) {
      return res.status(400).json({ error: "Invalid element data", details: validationResult.error.errors });
    }

    const [newElement] = await db.insert(wireframeElements).values(validationResult.data).returning();

    res.json(newElement);
  } catch (error) {
    console.error("Error creating element:", error);
    res.status(500).json({ error: "Failed to create element" });
  }
});

router.patch("/wireframe-elements/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const updates = req.body;

    const [updated] = await db.update(wireframeElements)
      .set(updates)
      .where(eq(wireframeElements.id, id))
      .returning();

    res.json(updated);
  } catch (error) {
    console.error("Error updating element:", error);
    res.status(500).json({ error: "Failed to update element" });
  }
});

router.delete("/wireframe-elements/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(wireframeElements).where(eq(wireframeElements.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting element:", error);
    res.status(500).json({ error: "Failed to delete element" });
  }
});

router.post("/wireframe-elements/batch", async (req, res) => {
  try {
    const { pageId, elements } = req.body;

    const createdElements = await Promise.all(
      elements.map((el: any) =>
        db.insert(wireframeElements).values({ pageId, ...el }).returning()
      )
    );

    res.json(createdElements.map(([e]) => e));
  } catch (error) {
    console.error("Error batch creating elements:", error);
    res.status(500).json({ error: "Failed to batch create elements" });
  }
});

export default router;
