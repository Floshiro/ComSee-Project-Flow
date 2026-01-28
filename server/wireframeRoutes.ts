import { Router } from "express";
import { db } from "./db";
import { 
  wireframes, 
  wireframePages, 
  wireframeElements,
  seoAudits,
  serpResults,
  insertWireframeSchema,
  insertWireframePageSchema,
  insertWireframeElementSchema
} from "@shared/schema";
import { eq, asc } from "drizzle-orm";
import { z } from "zod";
import { openaiService, PageConstructionRecommendations, generateAIWireframeStructure } from "./openaiService";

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

router.post("/wireframes/:id/duplicate", async (req, res) => {
  try {
    const sourceId = parseInt(req.params.id);
    const userId = (req as any).user?.id || (req as any).session?.userId || "demo";

    const sourceWireframe = await db.select().from(wireframes).where(eq(wireframes.id, sourceId)).limit(1);
    if (!sourceWireframe.length) {
      return res.status(404).json({ error: "Wireframe not found" });
    }

    const source = sourceWireframe[0];
    const [newWireframe] = await db.insert(wireframes).values({
      name: `${source.name} (copie)`,
      description: source.description,
      projectId: source.projectId,
      clientId: source.clientId,
      width: source.width,
      height: source.height,
      backgroundColor: source.backgroundColor,
      createdBy: userId,
    }).returning();

    const sourcePages = await db.select().from(wireframePages).where(eq(wireframePages.wireframeId, sourceId));
    
    for (const page of sourcePages) {
      const [newPage] = await db.insert(wireframePages).values({
        wireframeId: newWireframe.id,
        name: page.name,
        position: page.position,
      }).returning();

      const pageElements = await db.select().from(wireframeElements).where(eq(wireframeElements.pageId, page.id));
      
      for (const element of pageElements) {
        await db.insert(wireframeElements).values({
          pageId: newPage.id,
          type: element.type,
          label: element.label,
          x: element.x,
          y: element.y,
          width: element.width,
          height: element.height,
          rotation: element.rotation,
          backgroundColor: element.backgroundColor,
          borderColor: element.borderColor,
          borderWidth: element.borderWidth,
          borderRadius: element.borderRadius,
          textColor: element.textColor,
          fontSize: element.fontSize,
          fontWeight: element.fontWeight,
          zIndex: element.zIndex,
          parentId: element.parentId,
          properties: element.properties,
        });
      }
    }

    const newPages = await db.select().from(wireframePages).where(eq(wireframePages.wireframeId, newWireframe.id));
    const pagesWithElements = await Promise.all(newPages.map(async (page) => {
      const elements = await db.select().from(wireframeElements).where(eq(wireframeElements.pageId, page.id));
      return { ...page, elements };
    }));

    res.json({ ...newWireframe, pages: pagesWithElements });
  } catch (error) {
    console.error("Error duplicating wireframe:", error);
    res.status(500).json({ error: "Failed to duplicate wireframe" });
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

// Valid wireframe element types (must match WireframeBuilder.tsx ELEMENT_TYPES)
const VALID_ELEMENT_TYPES = new Set([
  // Containers
  "section", "header", "footer", "sidebar", "card",
  // Text
  "heading", "paragraph", "list",
  // Interactive
  "button", "link", "input", "select", "checkbox", "textarea",
  // Media
  "image", "icon", "video",
  // Navigation
  "menu", "breadcrumb", "tabs", "pagination"
]);

// Normalize AI-generated element type to a valid type
function normalizeElementType(aiType: string): string {
  const normalized = aiType.toLowerCase().trim();
  if (VALID_ELEMENT_TYPES.has(normalized)) {
    return normalized;
  }
  // Map common AI variations to valid types
  const typeMapping: Record<string, string> = {
    "hero": "section",
    "banner": "section",
    "container": "section",
    "div": "section",
    "nav": "menu",
    "navigation": "menu",
    "navbar": "menu",
    "title": "heading",
    "h1": "heading",
    "h2": "heading",
    "h3": "heading",
    "text": "paragraph",
    "p": "paragraph",
    "content": "paragraph",
    "cta": "button",
    "btn": "button",
    "form": "section",
    "img": "image",
    "photo": "image",
    "gallery": "section",
    "carousel": "section",
    "slider": "section",
    "testimonial": "card",
    "feature": "card",
    "pricing": "card",
    "faq": "section",
    "accordion": "section",
  };
  return typeMapping[normalized] || "section"; // Default to section
}

// Generate wireframe from SEO audit recommendations using AI
router.post("/wireframes/generate-from-audit", async (req, res) => {
  try {
    const { auditId, contentDraft } = req.body;
    
    if (!auditId) {
      return res.status(400).json({ error: "L'identifiant de l'audit est requis" });
    }

    // Fetch the audit with its recommendations
    const [audit] = await db.select().from(seoAudits).where(eq(seoAudits.id, auditId));
    
    if (!audit) {
      return res.status(404).json({ error: "Audit non trouvé" });
    }

    // Extract page construction recommendations and recurring elements from summaryInsights
    const insights = audit.summaryInsights as {
      pageConstructionRecommendations?: PageConstructionRecommendations;
      recurringElements?: string[];
      manualRecurringElements?: string[];
      commonStructures?: string[];
      recommendations?: string[];
    } | null;

    if (!insights?.pageConstructionRecommendations) {
      return res.status(400).json({ error: "Aucune recommandation de construction de page trouvée dans cet audit" });
    }

    // Fetch SERP results to get contentTags (recurring elements from audit)
    const auditResults = await db.select().from(serpResults).where(eq(serpResults.auditId, auditId));
    
    // Compute recurring tags from SERP results contentTags (like CTA, FAQ, Formulaire, etc.)
    const tagCounts: Record<string, number> = {};
    auditResults.forEach((result) => {
      (result.contentTags || []).forEach((tag) => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });
    
    // Get tags that appear on at least 1 result, sorted by frequency
    const serpRecurringTags = Object.entries(tagCounts)
      .filter(([, count]) => count >= 1)
      .sort((a, b) => b[1] - a[1])
      .map(([tag, count]) => `${tag} (${count}/${auditResults.length})`);

    // Build recurring elements from insights + SERP contentTags
    const recurringElements = [
      ...serpRecurringTags, // Priority to SERP-tagged elements
      ...(insights.recurringElements || []),
      ...(insights.manualRecurringElements || []),
      ...(insights.commonStructures || []),
    ];

    // Generate wireframe structure using AI with content and recurring elements
    let generatedWireframe;
    try {
      generatedWireframe = await openaiService.generateWireframeFromRecommendations(
        audit.keyword,
        insights.pageConstructionRecommendations,
        contentDraft,
        recurringElements
      );
    } catch (aiError) {
      console.error("AI generation error:", aiError);
      return res.status(500).json({ error: "Échec de la génération IA du wireframe" });
    }

    const userId = (req as any).user?.id || (req as any).session?.userId || "demo";

    // Use transaction for atomicity
    const result = await db.transaction(async (tx) => {
      // Create the wireframe
      const [newWireframe] = await tx.insert(wireframes).values({
        name: generatedWireframe.pageName || `Wireframe - ${audit.keyword}`,
        description: `Généré à partir de l'audit SEO: ${audit.keyword}`,
        projectId: audit.projectId,
        clientId: audit.clientId,
        seoAuditId: auditId,
        width: 1200,
        height: Math.max(800, generatedWireframe.totalHeight || 800),
        backgroundColor: "#ffffff",
        createdBy: userId,
      }).returning();

      // Create the default page
      const [defaultPage] = await tx.insert(wireframePages).values({
        wireframeId: newWireframe.id,
        name: "Page principale",
        position: 0,
      }).returning();

      // Insert all generated elements with type validation
      const createdElements = [];
      const elements = generatedWireframe.elements || [];
      
      for (let i = 0; i < elements.length; i++) {
        const el = elements[i];
        const validType = normalizeElementType(el.type || "section");
        
        const [createdElement] = await tx.insert(wireframeElements).values({
          pageId: defaultPage.id,
          type: validType,
          label: el.label || "",
          x: typeof el.x === "number" ? el.x : 0,
          y: typeof el.y === "number" ? el.y : 0,
          width: typeof el.width === "number" ? el.width : 100,
          height: typeof el.height === "number" ? el.height : 50,
          backgroundColor: el.backgroundColor || "#e5e7eb",
          borderColor: el.borderColor || "#9ca3af",
          borderWidth: 1,
          borderRadius: 4,
          textColor: "#1f2937",
          fontSize: 14,
          fontWeight: "normal",
          zIndex: i + 1,
        }).returning();
        createdElements.push(createdElement);
      }

      return { 
        ...newWireframe, 
        pages: [{ ...defaultPage, elements: createdElements }] 
      };
    });

    res.json(result);
  } catch (error) {
    console.error("Error generating wireframe from audit:", error);
    res.status(500).json({ error: "Échec de la génération du wireframe" });
  }
});

// Generate wireframe from consolidated audit data using AI
router.post("/wireframes/generate-from-consolidated", async (req, res) => {
  try {
    const { name, keywords, recurringTags, structureRecommendations, contentTypes, aiSummary, clientId, projectId } = req.body;

    if (!aiSummary) {
      return res.status(400).json({ error: "Données consolidées requises" });
    }

    // Use the AI summary to generate wireframe structure
    const prioritizedElements = aiSummary.prioritizedElements || [];
    const keyRecommendations = aiSummary.keyRecommendations || [];
    const structureSummary = aiSummary.structureSummary || "";
    
    // Generate AI-powered wireframe structure
    console.log("[Wireframe AI] Generating intelligent wireframe structure...");
    const aiStructure = await generateAIWireframeStructure(
      keywords || [],
      recurringTags || [],
      prioritizedElements,
      structureSummary,
      keyRecommendations
    );
    console.log("[Wireframe AI] Generated structure with", aiStructure.sections.length, "sections");

    // Convert AI structure to wireframe elements with positions
    const generatedElements: any[] = [];
    let yPosition = 0;
    const pageWidth = 800;

    for (const section of aiStructure.sections) {
      const elementType = normalizeElementType(section.type);
      const isFullWidth = ["header", "footer", "menu"].includes(elementType);
      
      generatedElements.push({
        type: elementType,
        content: section.content,
        x: isFullWidth ? 0 : 20,
        y: yPosition,
        width: isFullWidth ? pageWidth : section.suggestedWidth || (pageWidth - 40),
        height: section.suggestedHeight || (section.priority === "high" ? 150 : 100),
      });
      
      yPosition += (section.suggestedHeight || (section.priority === "high" ? 150 : 100)) + 20;
    }

    // Create the wireframe in database
    const result = await db.transaction(async (tx) => {
      const [newWireframe] = await tx.insert(wireframes).values({
        name: name || aiStructure.pageName || `Wireframe Consolidé - ${keywords?.[0] || 'Page'}`,
        description: aiStructure.pageDescription || `Généré depuis ${keywords?.length || 0} mots-clés analysés. ${structureSummary}`,
        clientId: clientId || null,
        projectId: projectId || null,
      }).returning();

      const [defaultPage] = await tx.insert(wireframePages).values({
        wireframeId: newWireframe.id,
        name: aiStructure.pageName || "Page principale",
        position: 0,
        width: pageWidth,
        height: Math.max(yPosition + 100, 800),
      }).returning();

      const createdElements = [];
      for (let i = 0; i < generatedElements.length; i++) {
        const el = generatedElements[i];
        const [createdElement] = await tx.insert(wireframeElements).values({
          pageId: defaultPage.id,
          type: el.type,
          content: el.content,
          x: el.x,
          y: el.y,
          width: el.width,
          height: el.height,
          backgroundColor: el.type === "header" ? "#3b82f6" : el.type === "footer" ? "#1f2937" : "#e5e7eb",
          borderColor: "#9ca3af",
          borderWidth: 1,
          borderRadius: 4,
          textColor: el.type === "header" || el.type === "footer" ? "#ffffff" : "#1f2937",
          fontSize: el.type === "heading" ? 24 : 14,
          fontWeight: el.type === "heading" ? "bold" : "normal",
          zIndex: i + 1,
        }).returning();
        createdElements.push(createdElement);
      }

      return {
        ...newWireframe,
        pages: [{ ...defaultPage, elements: createdElements }]
      };
    });

    res.json(result);
  } catch (error) {
    console.error("Error generating wireframe from consolidated:", error);
    res.status(500).json({ error: "Échec de la génération du wireframe consolidé" });
  }
});

export default router;
