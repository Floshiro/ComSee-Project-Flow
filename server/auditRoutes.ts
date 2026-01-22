import { Router } from "express";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";
import { seoAudits, serpResults } from "@shared/schema";
import { serpAuditService } from "./serpAuditService";

const router = Router();

router.post("/run", async (req, res) => {
  try {
    const { keyword, clientId, projectId } = req.body;

    if (!keyword || typeof keyword !== "string" || keyword.trim().length === 0) {
      return res.status(400).json({ error: "Le mot-clé est requis" });
    }

    const userId = (req as any).user?.id || null;
    const startTime = Date.now();

    const [audit] = await db
      .insert(seoAudits)
      .values({
        keyword: keyword.trim(),
        clientId: clientId || null,
        projectId: projectId || null,
        status: "processing",
        createdBy: userId,
      })
      .returning();

    res.json({ 
      message: "Audit démarré", 
      auditId: audit.id,
      status: "processing"
    });

    (async () => {
      try {
        const { results, insights } = await serpAuditService.runAudit(keyword.trim());

        for (const result of results) {
          await db.insert(serpResults).values({
            auditId: audit.id,
            rank: result.position,
            title: result.title,
            url: result.url || result.link,
            snippet: result.snippet,
            domain: result.domain,
            contentType: result.contentType,
            wordCount: result.wordCount,
            h1Count: result.h1Count,
            h2Count: result.h2Count,
            h3Count: result.h3Count,
            imageCount: result.imageCount,
            hasLists: result.hasLists,
            hasTables: result.hasTables,
            hasVideo: result.hasVideo,
            hasFaq: result.hasFaq,
            structureAnalysis: result.structureAnalysis,
            aiNotes: result.h2Titles?.join(", ") || null,
          });
        }

        const durationMs = Date.now() - startTime;

        await db
          .update(seoAudits)
          .set({
            status: "completed",
            totalResults: results.length,
            summaryInsights: insights,
            executedAt: new Date(),
            durationMs,
          })
          .where(eq(seoAudits.id, audit.id));

        console.log(`Audit ${audit.id} completed in ${durationMs}ms`);
      } catch (error) {
        console.error(`Audit ${audit.id} failed:`, error);
        await db
          .update(seoAudits)
          .set({ status: "failed" })
          .where(eq(seoAudits.id, audit.id));
      }
    })();

  } catch (error) {
    console.error("Error starting audit:", error);
    res.status(500).json({ error: "Erreur lors du démarrage de l'audit" });
  }
});

router.get("/list", async (req, res) => {
  try {
    const clientId = req.query.clientId ? parseInt(req.query.clientId as string) : undefined;

    let query = db.select().from(seoAudits).orderBy(desc(seoAudits.createdAt));
    
    if (clientId) {
      query = query.where(eq(seoAudits.clientId, clientId)) as any;
    }

    const audits = await query.limit(50);
    res.json(audits);
  } catch (error) {
    console.error("Error fetching audits:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des audits" });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const auditId = parseInt(req.params.id);

    const [audit] = await db
      .select()
      .from(seoAudits)
      .where(eq(seoAudits.id, auditId));

    if (!audit) {
      return res.status(404).json({ error: "Audit introuvable" });
    }

    const results = await db
      .select()
      .from(serpResults)
      .where(eq(serpResults.auditId, auditId))
      .orderBy(serpResults.rank);

    res.json({ ...audit, results });
  } catch (error) {
    console.error("Error fetching audit:", error);
    res.status(500).json({ error: "Erreur lors de la récupération de l'audit" });
  }
});

router.patch("/result/:resultId", async (req, res) => {
  try {
    const resultId = parseInt(req.params.resultId);
    const { contentType, contentTags } = req.body;

    const updateData: { contentType?: string; contentTags?: string[] } = {};
    
    if (contentType !== undefined) {
      updateData.contentType = contentType;
    }
    
    if (contentTags !== undefined) {
      updateData.contentTags = contentTags;
    }

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ error: "Aucune donnée à mettre à jour" });
    }

    await db
      .update(serpResults)
      .set(updateData)
      .where(eq(serpResults.id, resultId));

    res.json({ success: true });
  } catch (error) {
    console.error("Error updating result:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const auditId = parseInt(req.params.id);
    const { clientId, projectId, comments } = req.body;

    const updateData: { clientId?: number | null; projectId?: number | null; comments?: string | null } = {};
    if (clientId !== undefined) updateData.clientId = clientId;
    if (projectId !== undefined) updateData.projectId = projectId;
    if (comments !== undefined) updateData.comments = comments;

    await db
      .update(seoAudits)
      .set(updateData)
      .where(eq(seoAudits.id, auditId));

    res.json({ success: true });
  } catch (error) {
    console.error("Error updating audit:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour de l'audit" });
  }
});

router.patch("/:id/manual-recurring-elements", async (req, res) => {
  try {
    const auditId = parseInt(req.params.id);
    const { manualRecurringElements } = req.body;

    if (!Array.isArray(manualRecurringElements)) {
      return res.status(400).json({ error: "manualRecurringElements doit être un tableau" });
    }

    const [audit] = await db
      .select()
      .from(seoAudits)
      .where(eq(seoAudits.id, auditId));

    if (!audit) {
      return res.status(404).json({ error: "Audit introuvable" });
    }

    const currentInsights = (audit.summaryInsights || {}) as Record<string, any>;
    const updatedInsights = {
      ...currentInsights,
      manualRecurringElements,
    };

    await db
      .update(seoAudits)
      .set({ summaryInsights: updatedInsights })
      .where(eq(seoAudits.id, auditId));

    res.json({ success: true, manualRecurringElements });
  } catch (error) {
    console.error("Error updating manual recurring elements:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour des éléments récurrents" });
  }
});

router.delete("/result/:resultId", async (req, res) => {
  try {
    const resultId = parseInt(req.params.resultId);
    await db.delete(serpResults).where(eq(serpResults.id, resultId));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting result:", error);
    res.status(500).json({ error: "Erreur lors de la suppression du résultat" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const auditId = parseInt(req.params.id);

    await db.delete(serpResults).where(eq(serpResults.auditId, auditId));
    await db.delete(seoAudits).where(eq(seoAudits.id, auditId));

    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting audit:", error);
    res.status(500).json({ error: "Erreur lors de la suppression de l'audit" });
  }
});

export default router;
