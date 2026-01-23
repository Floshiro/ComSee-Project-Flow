import { Router } from "express";
import { storage } from "./storage";
import { db } from "./db";
import { z } from "zod";
import { eq, and, isNull, ne } from "drizzle-orm";
import {
  insertSeoBriefSchema,
  insertSeoKeywordSchema,
  insertKeywordMetricsSchema,
  insertKeywordIntentSchema,
  insertKeywordClusterSchema,
  insertClusterKeywordSchema,
  insertScoreConfigSchema,
  insertKeywordScoreSchema,
  insertContentBriefSchema,
  insertRoadmapItemSchema,
  insertKeywordPipelineStateSchema,
  insertKeywordStrategyProjectSchema,
  seoKeywords,
  siteMenuPages,
  insertSiteMenuPageSchema,
  type SiteMenuPage,
  type SiteMenuPageWithChildren,
} from "@shared/schema";
import keywordStrategyService from "./services/keywordStrategyService";

const router = Router();

// ========== STRATEGY PROJECTS ==========

router.get("/projects", async (req, res) => {
  try {
    const projects = await storage.getKeywordStrategyProjects();
    res.json(projects);
  } catch (error) {
    console.error("Error fetching strategy projects:", error);
    res.status(500).json({ message: "Failed to fetch strategy projects" });
  }
});

router.get("/projects/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const project = await storage.getKeywordStrategyProject(id);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    res.json(project);
  } catch (error) {
    console.error("Error fetching strategy project:", error);
    res.status(500).json({ message: "Failed to fetch strategy project" });
  }
});

router.post("/projects", async (req, res) => {
  try {
    const data = insertKeywordStrategyProjectSchema.parse(req.body);
    const project = await storage.createKeywordStrategyProject(data);
    res.status(201).json(project);
  } catch (error) {
    console.error("Error creating strategy project:", error);
    res.status(500).json({ message: "Failed to create strategy project" });
  }
});

router.put("/projects/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const project = await storage.updateKeywordStrategyProject(id, req.body);
    if (!project) {
      return res.status(404).json({ message: "Project not found" });
    }
    res.json(project);
  } catch (error) {
    console.error("Error updating strategy project:", error);
    res.status(500).json({ message: "Failed to update strategy project" });
  }
});

router.delete("/projects/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await storage.deleteKeywordStrategyProject(id);
    res.status(204).send();
  } catch (error) {
    console.error("Error deleting strategy project:", error);
    res.status(500).json({ message: "Failed to delete strategy project" });
  }
});

// ========== PIPELINE STATE ==========

router.get("/projects/:projectId/pipeline-state", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const state = await storage.getPipelineState(projectId);
    res.json(state || { projectId, currentStep: 0, status: "not_started" });
  } catch (error) {
    console.error("Error fetching pipeline state:", error);
    res.status(500).json({ message: "Failed to fetch pipeline state" });
  }
});

router.put("/projects/:projectId/pipeline-state", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const data = insertKeywordPipelineStateSchema.parse({
      ...req.body,
      projectId,
    });
    const state = await storage.upsertPipelineState(data);
    res.json(state);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error updating pipeline state:", error);
    res.status(500).json({ message: "Failed to update pipeline state" });
  }
});

// ========== STEP 1: SEO BRIEF ==========

router.get("/projects/:projectId/brief", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const brief = await storage.getSeoBrief(projectId);
    res.json(brief || null);
  } catch (error) {
    console.error("Error fetching SEO brief:", error);
    res.status(500).json({ message: "Failed to fetch SEO brief" });
  }
});

router.post("/projects/:projectId/brief", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const data = insertSeoBriefSchema.parse({
      ...req.body,
      projectId,
    });
    const brief = await storage.createSeoBrief(data);
    res.json(brief);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error creating SEO brief:", error);
    res.status(500).json({ message: "Failed to create SEO brief" });
  }
});

router.put("/projects/:projectId/brief", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const data = insertSeoBriefSchema.partial().parse(req.body);
    const brief = await storage.updateSeoBrief(projectId, data);
    res.json(brief);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error updating SEO brief:", error);
    res.status(500).json({ message: "Failed to update SEO brief" });
  }
});

// ========== STEP 2: KEYWORDS (Collect) ==========

router.get("/projects/:projectId/keywords", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const keywords = await storage.getSeoKeywords(projectId);
    res.json(keywords);
  } catch (error) {
    console.error("Error fetching keywords:", error);
    res.status(500).json({ message: "Failed to fetch keywords" });
  }
});

router.get("/projects/:projectId/keywords/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const keyword = await storage.getSeoKeyword(id);
    if (!keyword) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (keyword.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    res.json(keyword);
  } catch (error) {
    console.error("Error fetching keyword:", error);
    res.status(500).json({ message: "Failed to fetch keyword" });
  }
});

router.post("/projects/:projectId/keywords", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const data = insertSeoKeywordSchema.parse({
      ...req.body,
      projectId,
    });
    const keyword = await storage.createSeoKeyword(data);
    res.json(keyword);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error creating keyword:", error);
    res.status(500).json({ message: "Failed to create keyword" });
  }
});

router.post("/projects/:projectId/keywords/bulk", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { keywords } = req.body;
    
    if (!Array.isArray(keywords)) {
      return res.status(400).json({ message: "Keywords must be an array" });
    }
    
    const validatedKeywords = keywords.map((kw: any) => 
      insertSeoKeywordSchema.parse({ ...kw, projectId })
    );
    
    const created = await storage.createSeoKeywordsBulk(validatedKeywords);
    res.json({ count: created.length, keywords: created });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error bulk creating keywords:", error);
    res.status(500).json({ message: "Failed to bulk create keywords" });
  }
});

// Import Mangools/KWFinder CSV export
router.post("/projects/:projectId/keywords/import-mangools", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { data } = req.body; // Array of parsed CSV rows
    
    if (!Array.isArray(data)) {
      return res.status(400).json({ message: "Data must be an array of keyword objects" });
    }
    
    // Log first row to debug column names
    if (data.length > 0) {
      console.log("[Mangools Import] First row keys:", Object.keys(data[0]));
      console.log("[Mangools Import] First row data:", JSON.stringify(data[0]));
    }
    
    // Process Mangools CSV format - various column name variations
    const keywordsToCreate = data.map((row: any) => {
      // Support various column name variations
      const phrase = row.Keyword || row.keyword || row["Mot-clé"] || row["Mot clé"] || "";
      // Mangools uses "Avg. Search Volume (Last Known Values)" for search volume
      const volume = parseInt(
        row["Avg. Search Volume (Last Known Values)"] || 
        row["Avg. Search Volume (Last 12 months)"] ||
        row.Search || row.search || 
        row["Search volume"] || row["Search Volume"] || 
        row.Volume || row.volume || "0"
      ) || 0;
      const cpc = row["CPC/USD"] || row.CPC || row.cpc || "0";
      const ppc = parseInt(row.PPC || row.ppc || row.Competition || "0") || 0;
      const kd = parseInt(row["Keyword Difficulty"] || row.KD || row.kd || row.Difficulty || "0") || 0;
      
      return {
        phrase: phrase.trim(),
        source: "mangools",
        manualVolume: volume,
        manualDifficulty: kd,
        projectId,
      };
    }).filter((kw: any) => kw.phrase.length > 0);
    
    if (keywordsToCreate.length === 0) {
      return res.status(400).json({ message: "No valid keywords found in import data" });
    }
    
    // Create keywords in bulk
    const validatedKeywords = keywordsToCreate.map((kw: any) => 
      insertSeoKeywordSchema.parse(kw)
    );
    
    const created = await storage.createSeoKeywordsBulk(validatedKeywords);
    
    // Also create metrics for keywords with volume/difficulty data
    const metricsToCreate = data.map((row: any, index: number) => {
      const volume = parseInt(
        row["Avg. Search Volume (Last Known Values)"] || 
        row["Avg. Search Volume (Last 12 months)"] ||
        row.Search || row.search || 
        row["Search volume"] || row["Search Volume"] || 
        row.Volume || row.volume || "0"
      ) || 0;
      const cpc = row["CPC/USD"] || row.CPC || row.cpc || "0";
      const kd = parseInt(row["Keyword Difficulty"] || row.KD || row.kd || row.Difficulty || "0") || 0;
      
      if (volume > 0 || kd > 0) {
        return {
          keywordId: created[index]?.id,
          volume,
          difficulty: kd,
          cpc: cpc.toString(),
          source: "mangools",
        };
      }
      return null;
    }).filter((m: any) => m !== null && m.keywordId);
    
    // Create metrics in bulk if available
    if (metricsToCreate.length > 0) {
      await Promise.all(
        metricsToCreate.map((m: any) => 
          storage.upsertKeywordMetrics(insertKeywordMetricsSchema.parse(m))
        )
      );
    }
    
    res.json({ 
      count: created.length, 
      metricsCount: metricsToCreate.length,
      keywords: created 
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error importing Mangools keywords:", error);
    res.status(500).json({ message: "Failed to import Mangools keywords" });
  }
});

// Batch update keyword selection (must be before /:id route)
router.put("/projects/:projectId/keywords/batch-selection", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { keywordIds, selected, selectedFor } = req.body;
    
    if (!Array.isArray(keywordIds)) {
      return res.status(400).json({ message: "keywordIds must be an array" });
    }
    
    // Filter out invalid IDs (NaN, undefined, null)
    const validIds = keywordIds
      .map(id => typeof id === 'number' ? id : parseInt(id))
      .filter(id => !isNaN(id) && id > 0);
    
    const updated = [];
    for (const id of validIds) {
      const existing = await storage.getSeoKeyword(id);
      if (existing && existing.projectId === projectId) {
        const keyword = await storage.updateSeoKeyword(id, { 
          selected: selected !== undefined ? selected : true,
          selectedFor: selectedFor || 'architecture'
        });
        updated.push(keyword);
      }
    }
    res.json(updated);
  } catch (error) {
    console.error("Error batch updating keyword selection:", error);
    res.status(500).json({ message: "Failed to batch update keyword selection" });
  }
});

// Batch assign pages to keywords (must be before /:id route)
router.put("/projects/:projectId/keywords/batch-assign-pages", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { assignments } = req.body;
    
    if (!assignments || !Array.isArray(assignments)) {
      return res.status(400).json({ message: "Assignments array required" });
    }
    
    // Filter and validate assignments
    const validAssignments = assignments.filter(a => {
      const id = typeof a.keywordId === 'number' ? a.keywordId : parseInt(a.keywordId);
      return !isNaN(id) && id > 0 && a.assignedPage;
    });
    
    let updated = 0;
    for (const assignment of validAssignments) {
      const keywordId = typeof assignment.keywordId === 'number' ? assignment.keywordId : parseInt(assignment.keywordId);
      await db.update(seoKeywords)
        .set({ 
          assignedPage: assignment.assignedPage || null, 
          pageType: assignment.pageType || null,
          updatedAt: new Date()
        })
        .where(and(eq(seoKeywords.id, keywordId), eq(seoKeywords.projectId, projectId)));
      updated++;
    }
    
    res.json({ success: true, count: updated });
  } catch (error) {
    console.error("Error batch assigning pages:", error);
    res.status(500).json({ message: "Failed to batch assign pages" });
  }
});

router.put("/projects/:projectId/keywords/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const existing = await storage.getSeoKeyword(id);
    if (!existing) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (existing.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    const data = insertSeoKeywordSchema.partial().parse(req.body);
    const keyword = await storage.updateSeoKeyword(id, data);
    res.json(keyword);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error updating keyword:", error);
    res.status(500).json({ message: "Failed to update keyword" });
  }
});

router.delete("/projects/:projectId/keywords/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const existing = await storage.getSeoKeyword(id);
    if (!existing) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (existing.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    await storage.deleteSeoKeyword(id);
    res.json({ message: "Keyword deleted successfully" });
  } catch (error) {
    console.error("Error deleting keyword:", error);
    res.status(500).json({ message: "Failed to delete keyword" });
  }
});

// ========== STEP 3: KEYWORD METRICS (Enrich) ==========

router.get("/keywords/:keywordId/metrics", async (req, res) => {
  try {
    const keywordId = parseInt(req.params.keywordId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const keyword = await storage.getSeoKeyword(keywordId);
    if (!keyword) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (keyword.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    const metrics = await storage.getKeywordMetrics(keywordId);
    res.json(metrics || null);
  } catch (error) {
    console.error("Error fetching keyword metrics:", error);
    res.status(500).json({ message: "Failed to fetch keyword metrics" });
  }
});

router.put("/keywords/:keywordId/metrics", async (req, res) => {
  try {
    const keywordId = parseInt(req.params.keywordId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const keyword = await storage.getSeoKeyword(keywordId);
    if (!keyword) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (keyword.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    const data = insertKeywordMetricsSchema.parse({
      ...req.body,
      keywordId,
    });
    const metrics = await storage.upsertKeywordMetrics(data);
    res.json(metrics);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error upserting keyword metrics:", error);
    res.status(500).json({ message: "Failed to update keyword metrics" });
  }
});

router.post("/projects/:projectId/keywords/bulk-metrics", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { metrics } = req.body;
    
    if (!Array.isArray(metrics)) {
      return res.status(400).json({ message: "Metrics must be an array" });
    }
    
    const results = await Promise.all(
      metrics.map(async (m: any) => {
        const keyword = await storage.getSeoKeyword(m.keywordId);
        if (!keyword) {
          throw new Error(`Keyword ${m.keywordId} not found`);
        }
        if (keyword.projectId !== projectId) {
          throw new Error(`Keyword ${m.keywordId} does not belong to this project`);
        }
        const data = insertKeywordMetricsSchema.parse(m);
        return storage.upsertKeywordMetrics(data);
      })
    );
    
    res.json({ count: results.length, metrics: results });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    if (error instanceof Error && error.message.includes("does not belong")) {
      return res.status(403).json({ message: error.message });
    }
    if (error instanceof Error && error.message.includes("not found")) {
      return res.status(404).json({ message: error.message });
    }
    console.error("Error bulk upserting metrics:", error);
    res.status(500).json({ message: "Failed to bulk update metrics" });
  }
});

// ========== STEP 4: KEYWORD INTENT (Classify) ==========

router.get("/keywords/:keywordId/intent", async (req, res) => {
  try {
    const keywordId = parseInt(req.params.keywordId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const keyword = await storage.getSeoKeyword(keywordId);
    if (!keyword) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (keyword.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    const intent = await storage.getKeywordIntent(keywordId);
    res.json(intent || null);
  } catch (error) {
    console.error("Error fetching keyword intent:", error);
    res.status(500).json({ message: "Failed to fetch keyword intent" });
  }
});

router.put("/keywords/:keywordId/intent", async (req, res) => {
  try {
    const keywordId = parseInt(req.params.keywordId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const keyword = await storage.getSeoKeyword(keywordId);
    if (!keyword) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (keyword.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    const data = insertKeywordIntentSchema.parse({
      ...req.body,
      keywordId,
    });
    const intent = await storage.upsertKeywordIntent(data);
    res.json(intent);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error upserting keyword intent:", error);
    res.status(500).json({ message: "Failed to update keyword intent" });
  }
});

router.post("/projects/:projectId/keywords/bulk-intent", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { intents } = req.body;
    
    if (!Array.isArray(intents)) {
      return res.status(400).json({ message: "Intents must be an array" });
    }
    
    const results = await Promise.all(
      intents.map(async (i: any) => {
        const keyword = await storage.getSeoKeyword(i.keywordId);
        if (!keyword) {
          throw new Error(`Keyword ${i.keywordId} not found`);
        }
        if (keyword.projectId !== projectId) {
          throw new Error(`Keyword ${i.keywordId} does not belong to this project`);
        }
        const data = insertKeywordIntentSchema.parse(i);
        return storage.upsertKeywordIntent(data);
      })
    );
    
    res.json({ count: results.length, intents: results });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    if (error instanceof Error && error.message.includes("does not belong")) {
      return res.status(403).json({ message: error.message });
    }
    if (error instanceof Error && error.message.includes("not found")) {
      return res.status(404).json({ message: error.message });
    }
    console.error("Error bulk upserting intents:", error);
    res.status(500).json({ message: "Failed to bulk update intents" });
  }
});

// ========== STEP 5: CLUSTERS (Group) ==========

router.get("/projects/:projectId/clusters", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const clusters = await storage.getKeywordClusters(projectId);
    res.json(clusters);
  } catch (error) {
    console.error("Error fetching clusters:", error);
    res.status(500).json({ message: "Failed to fetch clusters" });
  }
});

router.get("/projects/:projectId/clusters/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const cluster = await storage.getKeywordCluster(id);
    if (!cluster) {
      return res.status(404).json({ message: "Cluster not found" });
    }
    if (cluster.projectId !== projectId) {
      return res.status(403).json({ message: "Cluster does not belong to this project" });
    }
    
    const clusterKeywords = await storage.getClusterKeywords(id);
    const keywordsWithDetails = await Promise.all(
      clusterKeywords.map(async (ck) => {
        const keyword = await storage.getSeoKeyword(ck.keywordId);
        const metrics = await storage.getKeywordMetrics(ck.keywordId);
        const intent = await storage.getKeywordIntent(ck.keywordId);
        return { ...ck, keyword: { ...keyword, metrics, intent } };
      })
    );
    
    const brief = await storage.getContentBrief(id);
    
    res.json({ ...cluster, keywords: keywordsWithDetails, brief });
  } catch (error) {
    console.error("Error fetching cluster:", error);
    res.status(500).json({ message: "Failed to fetch cluster" });
  }
});

router.post("/projects/:projectId/clusters", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const data = insertKeywordClusterSchema.parse({
      ...req.body,
      projectId,
    });
    const cluster = await storage.createKeywordCluster(data);
    res.json(cluster);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error creating cluster:", error);
    res.status(500).json({ message: "Failed to create cluster" });
  }
});

router.put("/projects/:projectId/clusters/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const existing = await storage.getKeywordCluster(id);
    if (!existing) {
      return res.status(404).json({ message: "Cluster not found" });
    }
    if (existing.projectId !== projectId) {
      return res.status(403).json({ message: "Cluster does not belong to this project" });
    }
    const data = insertKeywordClusterSchema.partial().parse(req.body);
    const cluster = await storage.updateKeywordCluster(id, data);
    res.json(cluster);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error updating cluster:", error);
    res.status(500).json({ message: "Failed to update cluster" });
  }
});

router.delete("/projects/:projectId/clusters/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const existing = await storage.getKeywordCluster(id);
    if (!existing) {
      return res.status(404).json({ message: "Cluster not found" });
    }
    if (existing.projectId !== projectId) {
      return res.status(403).json({ message: "Cluster does not belong to this project" });
    }
    await storage.deleteKeywordCluster(id);
    res.json({ message: "Cluster deleted successfully" });
  } catch (error) {
    console.error("Error deleting cluster:", error);
    res.status(500).json({ message: "Failed to delete cluster" });
  }
});

// Cluster-Keyword relationships (require projectId query param for project isolation)
router.get("/clusters/:clusterId/keywords", async (req, res) => {
  try {
    const clusterId = parseInt(req.params.clusterId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const cluster = await storage.getKeywordCluster(clusterId);
    if (!cluster) {
      return res.status(404).json({ message: "Cluster not found" });
    }
    if (cluster.projectId !== projectId) {
      return res.status(403).json({ message: "Cluster does not belong to this project" });
    }
    const clusterKeywords = await storage.getClusterKeywords(clusterId);
    res.json(clusterKeywords);
  } catch (error) {
    console.error("Error fetching cluster keywords:", error);
    res.status(500).json({ message: "Failed to fetch cluster keywords" });
  }
});

router.post("/clusters/:clusterId/keywords", async (req, res) => {
  try {
    const clusterId = parseInt(req.params.clusterId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const cluster = await storage.getKeywordCluster(clusterId);
    if (!cluster) {
      return res.status(404).json({ message: "Cluster not found" });
    }
    if (cluster.projectId !== projectId) {
      return res.status(403).json({ message: "Cluster does not belong to this project" });
    }
    const { keywordId } = req.body;
    if (keywordId) {
      const keyword = await storage.getSeoKeyword(keywordId);
      if (!keyword) {
        return res.status(404).json({ message: "Keyword not found" });
      }
      if (keyword.projectId !== projectId) {
        return res.status(403).json({ message: "Keyword does not belong to this project" });
      }
    }
    const data = insertClusterKeywordSchema.parse({
      ...req.body,
      clusterId,
    });
    const relation = await storage.addKeywordToCluster(data);
    res.json(relation);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error adding keyword to cluster:", error);
    res.status(500).json({ message: "Failed to add keyword to cluster" });
  }
});

router.delete("/clusters/:clusterId/keywords/:keywordId", async (req, res) => {
  try {
    const clusterId = parseInt(req.params.clusterId);
    const keywordId = parseInt(req.params.keywordId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const cluster = await storage.getKeywordCluster(clusterId);
    if (!cluster) {
      return res.status(404).json({ message: "Cluster not found" });
    }
    if (cluster.projectId !== projectId) {
      return res.status(403).json({ message: "Cluster does not belong to this project" });
    }
    const keyword = await storage.getSeoKeyword(keywordId);
    if (!keyword) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (keyword.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    await storage.removeKeywordFromCluster(clusterId, keywordId);
    res.json({ message: "Keyword removed from cluster successfully" });
  } catch (error) {
    console.error("Error removing keyword from cluster:", error);
    res.status(500).json({ message: "Failed to remove keyword from cluster" });
  }
});

// ========== STEP 6: SCORE CONFIGURATION ==========

router.get("/projects/:projectId/score-configs", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const configs = await storage.getScoreConfigs(projectId);
    res.json(configs);
  } catch (error) {
    console.error("Error fetching score configs:", error);
    res.status(500).json({ message: "Failed to fetch score configs" });
  }
});

router.get("/projects/:projectId/score-configs/default", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    let config = await storage.getDefaultScoreConfig(projectId);
    
    if (!config) {
      config = await storage.createScoreConfig({
        projectId,
        name: "Default",
        isDefault: true,
      });
    }
    
    res.json(config);
  } catch (error) {
    console.error("Error fetching default score config:", error);
    res.status(500).json({ message: "Failed to fetch default score config" });
  }
});

router.post("/projects/:projectId/score-configs", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const data = insertScoreConfigSchema.parse({
      ...req.body,
      projectId,
    });
    const config = await storage.createScoreConfig(data);
    res.json(config);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error creating score config:", error);
    res.status(500).json({ message: "Failed to create score config" });
  }
});

router.put("/projects/:projectId/score-configs/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const existing = await storage.getScoreConfig(id);
    if (!existing) {
      return res.status(404).json({ message: "Score config not found" });
    }
    if (existing.projectId !== projectId) {
      return res.status(403).json({ message: "Score config does not belong to this project" });
    }
    const data = insertScoreConfigSchema.partial().parse(req.body);
    const config = await storage.updateScoreConfig(id, data);
    res.json(config);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error updating score config:", error);
    res.status(500).json({ message: "Failed to update score config" });
  }
});

// Keyword Scores (require projectId query param for project isolation)
router.get("/keywords/:keywordId/scores/:configId", async (req, res) => {
  try {
    const keywordId = parseInt(req.params.keywordId);
    const configId = parseInt(req.params.configId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const keyword = await storage.getSeoKeyword(keywordId);
    if (!keyword) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (keyword.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    const config = await storage.getScoreConfig(configId);
    if (!config) {
      return res.status(404).json({ message: "Score config not found" });
    }
    if (config.projectId !== projectId) {
      return res.status(403).json({ message: "Score config does not belong to this project" });
    }
    const score = await storage.getKeywordScore(keywordId, configId);
    res.json(score || null);
  } catch (error) {
    console.error("Error fetching keyword score:", error);
    res.status(500).json({ message: "Failed to fetch keyword score" });
  }
});

router.put("/keywords/:keywordId/scores", async (req, res) => {
  try {
    const keywordId = parseInt(req.params.keywordId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const keyword = await storage.getSeoKeyword(keywordId);
    if (!keyword) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (keyword.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    const { configId } = req.body;
    if (configId) {
      const config = await storage.getScoreConfig(configId);
      if (!config) {
        return res.status(404).json({ message: "Score config not found" });
      }
      if (config.projectId !== projectId) {
        return res.status(403).json({ message: "Score config does not belong to this project" });
      }
    }
    const data = insertKeywordScoreSchema.parse({
      ...req.body,
      keywordId,
    });
    const score = await storage.upsertKeywordScore(data);
    res.json(score);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error upserting keyword score:", error);
    res.status(500).json({ message: "Failed to update keyword score" });
  }
});

router.post("/projects/:projectId/keywords/bulk-scores", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { scores } = req.body;
    
    if (!Array.isArray(scores)) {
      return res.status(400).json({ message: "Scores must be an array" });
    }
    
    const results = await Promise.all(
      scores.map(async (s: any) => {
        const keyword = await storage.getSeoKeyword(s.keywordId);
        if (!keyword) {
          throw new Error(`Keyword ${s.keywordId} not found`);
        }
        if (keyword.projectId !== projectId) {
          throw new Error(`Keyword ${s.keywordId} does not belong to this project`);
        }
        if (s.configId) {
          const config = await storage.getScoreConfig(s.configId);
          if (!config) {
            throw new Error(`Score config ${s.configId} not found`);
          }
          if (config.projectId !== projectId) {
            throw new Error(`Score config ${s.configId} does not belong to this project`);
          }
        }
        const data = insertKeywordScoreSchema.parse(s);
        return storage.upsertKeywordScore(data);
      })
    );
    
    res.json({ count: results.length, scores: results });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    if (error instanceof Error && error.message.includes("does not belong")) {
      return res.status(403).json({ message: error.message });
    }
    if (error instanceof Error && error.message.includes("not found")) {
      return res.status(404).json({ message: error.message });
    }
    console.error("Error bulk upserting scores:", error);
    res.status(500).json({ message: "Failed to bulk update scores" });
  }
});

// ========== STEP 7: CONTENT BRIEFS ==========

router.get("/clusters/:clusterId/brief", async (req, res) => {
  try {
    const clusterId = parseInt(req.params.clusterId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const cluster = await storage.getKeywordCluster(clusterId);
    if (!cluster) {
      return res.status(404).json({ message: "Cluster not found" });
    }
    if (cluster.projectId !== projectId) {
      return res.status(403).json({ message: "Cluster does not belong to this project" });
    }
    const brief = await storage.getContentBrief(clusterId);
    res.json(brief || null);
  } catch (error) {
    console.error("Error fetching content brief:", error);
    res.status(500).json({ message: "Failed to fetch content brief" });
  }
});

router.post("/clusters/:clusterId/brief", async (req, res) => {
  try {
    const clusterId = parseInt(req.params.clusterId);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const cluster = await storage.getKeywordCluster(clusterId);
    if (!cluster) {
      return res.status(404).json({ message: "Cluster not found" });
    }
    if (cluster.projectId !== projectId) {
      return res.status(403).json({ message: "Cluster does not belong to this project" });
    }
    const data = insertContentBriefSchema.parse({
      ...req.body,
      clusterId,
    });
    const brief = await storage.createContentBrief(data);
    res.json(brief);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error creating content brief:", error);
    res.status(500).json({ message: "Failed to create content brief" });
  }
});

router.put("/clusters/:clusterId/brief/:id", async (req, res) => {
  try {
    const clusterId = parseInt(req.params.clusterId);
    const id = parseInt(req.params.id);
    const projectId = req.query.projectId ? parseInt(req.query.projectId as string) : null;
    if (!projectId) {
      return res.status(400).json({ message: "projectId query parameter is required" });
    }
    const cluster = await storage.getKeywordCluster(clusterId);
    if (!cluster) {
      return res.status(404).json({ message: "Cluster not found" });
    }
    if (cluster.projectId !== projectId) {
      return res.status(403).json({ message: "Cluster does not belong to this project" });
    }
    const existingBrief = await storage.getContentBrief(clusterId);
    if (!existingBrief || existingBrief.id !== id) {
      return res.status(404).json({ message: "Content brief not found for this cluster" });
    }
    const data = insertContentBriefSchema.partial().parse(req.body);
    const brief = await storage.updateContentBrief(id, data);
    res.json(brief);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error updating content brief:", error);
    res.status(500).json({ message: "Failed to update content brief" });
  }
});

// ========== STEP 8: ROADMAP ==========

router.get("/projects/:projectId/roadmap", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const items = await storage.getRoadmapItems(projectId);
    
    const itemsWithClusters = await Promise.all(
      items.map(async (item) => {
        if (item.clusterId) {
          const cluster = await storage.getKeywordCluster(item.clusterId);
          return { ...item, cluster };
        }
        return item;
      })
    );
    
    res.json(itemsWithClusters);
  } catch (error) {
    console.error("Error fetching roadmap:", error);
    res.status(500).json({ message: "Failed to fetch roadmap" });
  }
});

router.get("/projects/:projectId/roadmap/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const item = await storage.getRoadmapItem(id);
    if (!item) {
      return res.status(404).json({ message: "Roadmap item not found" });
    }
    if (item.projectId !== projectId) {
      return res.status(403).json({ message: "Roadmap item does not belong to this project" });
    }
    res.json(item);
  } catch (error) {
    console.error("Error fetching roadmap item:", error);
    res.status(500).json({ message: "Failed to fetch roadmap item" });
  }
});

router.post("/projects/:projectId/roadmap", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const data = insertRoadmapItemSchema.parse({
      ...req.body,
      projectId,
    });
    const item = await storage.createRoadmapItem(data);
    res.json(item);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error creating roadmap item:", error);
    res.status(500).json({ message: "Failed to create roadmap item" });
  }
});

router.put("/projects/:projectId/roadmap/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const existing = await storage.getRoadmapItem(id);
    if (!existing) {
      return res.status(404).json({ message: "Roadmap item not found" });
    }
    if (existing.projectId !== projectId) {
      return res.status(403).json({ message: "Roadmap item does not belong to this project" });
    }
    const data = insertRoadmapItemSchema.partial().parse(req.body);
    const item = await storage.updateRoadmapItem(id, data);
    res.json(item);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error updating roadmap item:", error);
    res.status(500).json({ message: "Failed to update roadmap item" });
  }
});

router.delete("/projects/:projectId/roadmap/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const existing = await storage.getRoadmapItem(id);
    if (!existing) {
      return res.status(404).json({ message: "Roadmap item not found" });
    }
    if (existing.projectId !== projectId) {
      return res.status(403).json({ message: "Roadmap item does not belong to this project" });
    }
    await storage.deleteRoadmapItem(id);
    res.json({ message: "Roadmap item deleted successfully" });
  } catch (error) {
    console.error("Error deleting roadmap item:", error);
    res.status(500).json({ message: "Failed to delete roadmap item" });
  }
});

// ========== STEP 9: EXPORTS ==========

router.get("/projects/:projectId/export/keywords", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const format = req.query.format || "json";
    
    const keywords = await storage.getSeoKeywords(projectId);
    
    const keywordsWithDetails = await Promise.all(
      keywords.map(async (kw) => {
        const metrics = await storage.getKeywordMetrics(kw.id);
        const intent = await storage.getKeywordIntent(kw.id);
        return { ...kw, metrics, intent };
      })
    );
    
    if (format === "csv") {
      const csvLines = [
        ["Phrase", "Volume", "Difficulty", "CPC", "Intent", "Source", "Language", "Geo"].join(","),
        ...keywordsWithDetails.map((kw) => [
          `"${kw.phrase}"`,
          kw.metrics?.volume || kw.manualVolume || "",
          kw.metrics?.difficulty || kw.manualDifficulty || "",
          kw.metrics?.cpc || "",
          kw.intent?.intent || "",
          kw.source || "",
          kw.language || "",
          kw.geo || ""
        ].join(","))
      ];
      
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="keywords-${projectId}.csv"`);
      res.send(csvLines.join("\n"));
    } else {
      res.json(keywordsWithDetails);
    }
  } catch (error) {
    console.error("Error exporting keywords:", error);
    res.status(500).json({ message: "Failed to export keywords" });
  }
});

router.get("/projects/:projectId/export/clusters", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const format = req.query.format || "json";
    
    const clusters = await storage.getKeywordClusters(projectId);
    
    const clustersWithDetails = await Promise.all(
      clusters.map(async (cluster) => {
        const clusterKeywords = await storage.getClusterKeywords(cluster.id);
        const brief = await storage.getContentBrief(cluster.id);
        
        const keywords = await Promise.all(
          clusterKeywords.map(async (ck) => {
            const keyword = await storage.getSeoKeyword(ck.keywordId);
            return { ...ck, keyword };
          })
        );
        
        return { ...cluster, keywords, brief };
      })
    );
    
    if (format === "markdown") {
      const mdLines = clustersWithDetails.map((cluster) => {
        const keywordList = cluster.keywords.map((k) => `  - ${k.keyword?.phrase} (${k.role})`).join("\n");
        
        return `## ${cluster.name}

**Page Type:** ${cluster.pageType || "N/A"}
**Primary Intent:** ${cluster.primaryIntent || "N/A"}
**Canonical URL:** ${cluster.canonicalUrl || "TBD"}

### Keywords
${keywordList}

${cluster.brief ? `### Content Brief
- **H1:** ${cluster.brief.h1 || "TBD"}
- **Meta Title:** ${cluster.brief.metaTitle || "TBD"}
- **Meta Description:** ${cluster.brief.metaDescription || "TBD"}
` : ""}
---
`;
      });
      
      res.setHeader("Content-Type", "text/markdown");
      res.setHeader("Content-Disposition", `attachment; filename="clusters-${projectId}.md"`);
      res.send(`# Keyword Clusters\n\n${mdLines.join("\n")}`);
    } else {
      res.json(clustersWithDetails);
    }
  } catch (error) {
    console.error("Error exporting clusters:", error);
    res.status(500).json({ message: "Failed to export clusters" });
  }
});

router.get("/projects/:projectId/export/roadmap", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const format = req.query.format || "json";
    
    const items = await storage.getRoadmapItems(projectId);
    
    const itemsWithClusters = await Promise.all(
      items.map(async (item) => {
        if (item.clusterId) {
          const cluster = await storage.getKeywordCluster(item.clusterId);
          return { ...item, cluster };
        }
        return item;
      })
    );
    
    if (format === "csv") {
      const csvLines = [
        ["Title", "Description", "Status", "Effort", "Impact", "Priority", "Cluster", "Assignee", "Start Date", "Due Date"].join(","),
        ...itemsWithClusters.map((item: any) => [
          `"${item.title}"`,
          `"${(item.description || "").replace(/"/g, '""')}"`,
          item.status || "",
          item.effort || "",
          item.impact || "",
          item.priority || "",
          item.cluster?.name || "",
          item.assigneeId || "",
          item.startDate ? new Date(item.startDate).toISOString().split("T")[0] : "",
          item.dueDate ? new Date(item.dueDate).toISOString().split("T")[0] : ""
        ].join(","))
      ];
      
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="roadmap-${projectId}.csv"`);
      res.send(csvLines.join("\n"));
    } else if (format === "markdown") {
      const grouped = {
        backlog: itemsWithClusters.filter((i) => i.status === "backlog"),
        planned: itemsWithClusters.filter((i) => i.status === "planned"),
        in_progress: itemsWithClusters.filter((i) => i.status === "in_progress"),
        completed: itemsWithClusters.filter((i) => i.status === "completed"),
      };
      
      const formatItems = (items: any[]) =>
        items.map((i) => `- [ ] **${i.title}** (${i.effort} effort, ${i.impact} impact)${i.cluster ? ` — Cluster: ${i.cluster.name}` : ""}`).join("\n") || "_Empty_";
      
      const md = `# Content Roadmap

## Backlog
${formatItems(grouped.backlog)}

## Planned
${formatItems(grouped.planned)}

## In Progress
${formatItems(grouped.in_progress)}

## Completed
${formatItems(grouped.completed)}
`;
      
      res.setHeader("Content-Type", "text/markdown");
      res.setHeader("Content-Disposition", `attachment; filename="roadmap-${projectId}.md"`);
      res.send(md);
    } else {
      res.json(itemsWithClusters);
    }
  } catch (error) {
    console.error("Error exporting roadmap:", error);
    res.status(500).json({ message: "Failed to export roadmap" });
  }
});

// ========== ALGORITHM SERVICES ==========

// Deduplicate keywords before import
router.post("/projects/:projectId/keywords/deduplicate", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { keywords } = req.body;
    
    if (!Array.isArray(keywords)) {
      return res.status(400).json({ message: "Keywords must be an array" });
    }
    
    const result = await keywordStrategyService.deduplicateKeywords(
      projectId,
      keywords.map((kw: any) => ({ ...kw, projectId }))
    );
    
    res.json(result);
  } catch (error) {
    console.error("Error deduplicating keywords:", error);
    res.status(500).json({ message: "Failed to deduplicate keywords" });
  }
});

// Classify intents for all keywords
router.post("/projects/:projectId/classify-intents", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const result = await keywordStrategyService.classifyKeywordIntents(projectId);
    res.json(result);
  } catch (error) {
    console.error("Error classifying intents:", error);
    res.status(500).json({ message: "Failed to classify intents" });
  }
});

// Auto-cluster keywords using LLM
router.post("/projects/:projectId/auto-cluster", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const maxClusters = parseInt(req.query.maxClusters as string) || 10;
    const clusters = await keywordStrategyService.clusterKeywordsWithLLM(projectId, maxClusters);
    res.json({ count: clusters.length, clusters });
  } catch (error) {
    console.error("Error auto-clustering keywords:", error);
    res.status(500).json({ message: "Failed to auto-cluster keywords" });
  }
});

// Score all keywords
router.post("/projects/:projectId/score-keywords", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const configId = req.body.configId ? parseInt(req.body.configId) : undefined;
    const result = await keywordStrategyService.scoreAllKeywords(projectId, configId);
    res.json(result);
  } catch (error) {
    console.error("Error scoring keywords:", error);
    res.status(500).json({ message: "Failed to score keywords" });
  }
});

// Detect cannibalization issues
router.get("/projects/:projectId/cannibalization", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const issues = await keywordStrategyService.detectCannibalization(projectId);
    res.json(issues);
  } catch (error) {
    console.error("Error detecting cannibalization:", error);
    res.status(500).json({ message: "Failed to detect cannibalization" });
  }
});

// Generate content brief for a cluster
router.post("/clusters/:clusterId/generate-brief", async (req, res) => {
  try {
    const clusterId = parseInt(req.params.clusterId);
    const briefData = await keywordStrategyService.generateContentBrief(clusterId);
    
    // Save the generated brief
    const existingBrief = await storage.getContentBrief(clusterId);
    if (existingBrief) {
      const updated = await storage.updateContentBrief(existingBrief.id, {
        h1: briefData.h1,
        metaTitle: briefData.metaTitle,
        metaDescription: briefData.metaDescription,
        outlineJson: briefData.outline,
        faqJson: briefData.faqs,
      });
      res.json(updated);
    } else {
      const created = await storage.createContentBrief({
        clusterId,
        h1: briefData.h1,
        metaTitle: briefData.metaTitle,
        metaDescription: briefData.metaDescription,
        outlineJson: briefData.outline,
        faqJson: briefData.faqs,
      });
      res.json(created);
    }
  } catch (error) {
    console.error("Error generating content brief:", error);
    res.status(500).json({ message: "Failed to generate content brief" });
  }
});

// ========== KEYWORD SELECTION FOR ARCHITECTURE ==========

// Toggle keyword selection
router.put("/projects/:projectId/keywords/:id/toggle-selection", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    const existing = await storage.getSeoKeyword(id);
    if (!existing) {
      return res.status(404).json({ message: "Keyword not found" });
    }
    if (existing.projectId !== projectId) {
      return res.status(403).json({ message: "Keyword does not belong to this project" });
    }
    const keyword = await storage.updateSeoKeyword(id, { 
      selected: !existing.selected,
      selectedFor: req.body.selectedFor || 'architecture'
    });
    res.json(keyword);
  } catch (error) {
    console.error("Error toggling keyword selection:", error);
    res.status(500).json({ message: "Failed to toggle keyword selection" });
  }
});

// AI keyword suggestion based on context
router.post("/projects/:projectId/ai-suggest-keywords", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { context, goal } = req.body;
    
    if (!context) {
      return res.status(400).json({ message: "Context is required" });
    }
    
    // Get all keywords for this project
    const keywords = await storage.getSeoKeywords(projectId);
    
    if (!keywords || keywords.length === 0) {
      return res.status(400).json({ message: "No keywords found for this project" });
    }
    
    // Prepare keyword list for AI
    const keywordList = keywords.map(kw => ({
      id: kw.id,
      phrase: kw.phrase,
      volume: kw.metrics?.volume || kw.manualVolume || 0,
      difficulty: kw.metrics?.difficulty || kw.manualDifficulty || 0,
      intent: kw.intent?.intent || 'unknown'
    }));
    
    // Call OpenAI to suggest keywords
    const { suggestKeywordsForArchitecture } = await import("./openaiService");
    const suggestions = await suggestKeywordsForArchitecture(keywordList, context, goal || 'site_architecture');
    
    res.json(suggestions);
  } catch (error) {
    console.error("Error AI suggesting keywords:", error);
    res.status(500).json({ message: "Failed to get AI keyword suggestions" });
  }
});

// Update page assignment for a single keyword
router.put("/projects/:projectId/keywords/:id/assign-page", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const keywordId = parseInt(req.params.id);
    const { assignedPage, pageType } = req.body;
    
    // Validate keyword belongs to project
    await db.update(seoKeywords)
      .set({ 
        assignedPage: assignedPage || null, 
        pageType: pageType || null,
        updatedAt: new Date()
      })
      .where(and(eq(seoKeywords.id, keywordId), eq(seoKeywords.projectId, projectId)));
    
    res.json({ success: true });
  } catch (error) {
    console.error("Error assigning page:", error);
    res.status(500).json({ message: "Failed to assign page" });
  }
});

// AI suggest page assignments for selected keywords
router.post("/projects/:projectId/ai-assign-pages", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { context } = req.body;
    
    if (!context) {
      return res.status(400).json({ message: "Context is required" });
    }
    
    // Get selected keywords for this project
    const keywords = await storage.getSeoKeywords(projectId);
    const selectedKeywords = keywords.filter(kw => kw.selected);
    
    if (!selectedKeywords || selectedKeywords.length === 0) {
      return res.status(400).json({ message: "No selected keywords found" });
    }
    
    // Prepare keyword list for AI
    const keywordList = selectedKeywords.map(kw => ({
      id: kw.id,
      phrase: kw.phrase,
      volume: kw.metrics?.volume || kw.manualVolume || 0,
      difficulty: kw.metrics?.difficulty || kw.manualDifficulty || 0,
      intent: kw.intent?.intent || 'unknown'
    }));
    
    // Call OpenAI to suggest page assignments
    const { suggestPageAssignments } = await import("./openaiService");
    const suggestions = await suggestPageAssignments(keywordList, context);
    
    res.json(suggestions);
  } catch (error) {
    console.error("Error AI assigning pages:", error);
    res.status(500).json({ message: "Failed to get AI page assignments" });
  }
});

// Get unique pages from assignments
router.get("/projects/:projectId/pages", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    
    const keywords = await storage.getSeoKeywords(projectId);
    const pages = new Map<string, { name: string; type: string | null; keywords: number[] }>();
    
    keywords.forEach(kw => {
      if (kw.assignedPage) {
        if (!pages.has(kw.assignedPage)) {
          pages.set(kw.assignedPage, { name: kw.assignedPage, type: kw.pageType, keywords: [] });
        }
        pages.get(kw.assignedPage)!.keywords.push(kw.id);
      }
    });
    
    res.json(Array.from(pages.values()));
  } catch (error) {
    console.error("Error fetching pages:", error);
    res.status(500).json({ message: "Failed to fetch pages" });
  }
});

// ========== SITE MENU PAGES - Hierarchical Menu Builder ==========

// Get all menu pages for a project (flat list)
router.get("/projects/:projectId/menu-pages", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const pages = await db.select().from(siteMenuPages)
      .where(eq(siteMenuPages.projectId, projectId))
      .orderBy(siteMenuPages.sortOrder);
    res.json(pages);
  } catch (error) {
    console.error("Error fetching menu pages:", error);
    res.status(500).json({ message: "Failed to fetch menu pages" });
  }
});

// Get hierarchical menu structure
router.get("/projects/:projectId/menu-tree", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const allPages = await db.select().from(siteMenuPages)
      .where(eq(siteMenuPages.projectId, projectId))
      .orderBy(siteMenuPages.sortOrder);
    
    // Build tree structure
    const buildTree = (pages: SiteMenuPage[], parentId: number | null = null): SiteMenuPageWithChildren[] => {
      return pages
        .filter(p => p.parentId === parentId)
        .map(page => ({
          ...page,
          children: buildTree(pages, page.id)
        }));
    };
    
    const tree = buildTree(allPages);
    res.json(tree);
  } catch (error) {
    console.error("Error fetching menu tree:", error);
    res.status(500).json({ message: "Failed to fetch menu tree" });
  }
});

// Create menu page
router.post("/projects/:projectId/menu-pages", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const data = insertSiteMenuPageSchema.parse({ ...req.body, projectId });
    
    // Calculate depth based on parent
    let depth = 0;
    if (data.parentId) {
      const parent = await db.select().from(siteMenuPages)
        .where(eq(siteMenuPages.id, data.parentId))
        .limit(1);
      if (parent[0]) {
        depth = (parent[0].depth || 0) + 1;
      }
    }
    
    const [page] = await db.insert(siteMenuPages)
      .values({ ...data, depth })
      .returning();
    res.json(page);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ message: "Validation error", errors: error.errors });
    }
    console.error("Error creating menu page:", error);
    res.status(500).json({ message: "Failed to create menu page" });
  }
});

// Bulk create menu pages from assigned keywords
router.post("/projects/:projectId/menu-pages/import-from-assignments", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    
    // Get all keywords with assigned pages
    const keywords = await storage.getSeoKeywords(projectId);
    const pagesMap = new Map<string, { name: string; type: string | null; keywords: number[] }>();
    
    keywords.forEach(kw => {
      if (kw.assignedPage && kw.selected) {
        if (!pagesMap.has(kw.assignedPage)) {
          pagesMap.set(kw.assignedPage, { name: kw.assignedPage, type: kw.pageType, keywords: [] });
        }
        pagesMap.get(kw.assignedPage)!.keywords.push(kw.id);
      }
    });
    
    // Check existing pages to avoid duplicates
    const existingPages = await db.select().from(siteMenuPages)
      .where(eq(siteMenuPages.projectId, projectId));
    const existingNames = new Set(existingPages.map(p => p.name.toLowerCase()));
    
    const newPages: typeof siteMenuPages.$inferInsert[] = [];
    let sortOrder = existingPages.length;
    
    pagesMap.forEach((pageData, pageName) => {
      if (!existingNames.has(pageName.toLowerCase())) {
        newPages.push({
          projectId,
          name: pageName,
          slug: pageName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
          pageType: pageData.type,
          parentId: null,
          sortOrder: sortOrder++,
          keywords: pageData.keywords,
          depth: 0,
          isActive: true
        });
      }
    });
    
    if (newPages.length > 0) {
      const inserted = await db.insert(siteMenuPages).values(newPages).returning();
      res.json({ imported: inserted.length, pages: inserted });
    } else {
      res.json({ imported: 0, message: "No new pages to import" });
    }
  } catch (error) {
    console.error("Error importing pages:", error);
    res.status(500).json({ message: "Failed to import pages from assignments" });
  }
});

// Update menu page
router.put("/projects/:projectId/menu-pages/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    
    // If setting as home page, handle special logic
    if (req.body.pageType === 'home') {
      // 1. Remove existing home page (reset to category type)
      await db.update(siteMenuPages)
        .set({ pageType: 'category', updatedAt: new Date() })
        .where(and(
          eq(siteMenuPages.projectId, projectId),
          eq(siteMenuPages.pageType, 'home')
        ));
      
      // 2. Set this page as home (depth 0, no parent, first in order)
      const [updated] = await db.update(siteMenuPages)
        .set({ 
          pageType: 'home',
          parentId: null,
          depth: 0,
          sortOrder: -1,
          updatedAt: new Date() 
        })
        .where(and(eq(siteMenuPages.id, id), eq(siteMenuPages.projectId, projectId)))
        .returning();
      
      if (!updated) {
        return res.status(404).json({ message: "Menu page not found" });
      }
      
      // 3. Make all root pages (parentId = null, except home) children of home (level 1)
      await db.update(siteMenuPages)
        .set({ 
          parentId: id,
          depth: 1,
          updatedAt: new Date() 
        })
        .where(and(
          eq(siteMenuPages.projectId, projectId),
          isNull(siteMenuPages.parentId),
          ne(siteMenuPages.id, id)
        ));
      
      // 4. Recursively update depths for all children
      const updateChildDepths = async (parentId: number, parentDepth: number) => {
        const children = await db.select().from(siteMenuPages)
          .where(and(
            eq(siteMenuPages.projectId, projectId),
            eq(siteMenuPages.parentId, parentId)
          ));
        
        for (const child of children) {
          const newDepth = parentDepth + 1;
          await db.update(siteMenuPages)
            .set({ depth: newDepth, updatedAt: new Date() })
            .where(eq(siteMenuPages.id, child.id));
          await updateChildDepths(child.id, newDepth);
        }
      };
      
      // Update all children of the new level 1 pages
      const level1Pages = await db.select().from(siteMenuPages)
        .where(and(
          eq(siteMenuPages.projectId, projectId),
          eq(siteMenuPages.parentId, id)
        ));
      
      for (const page of level1Pages) {
        await updateChildDepths(page.id, 1);
      }
      
      return res.json(updated);
    }
    
    // Calculate new depth if parent changed
    let depth = req.body.depth;
    if (req.body.parentId !== undefined) {
      if (req.body.parentId === null) {
        depth = 0;
      } else {
        const parent = await db.select().from(siteMenuPages)
          .where(eq(siteMenuPages.id, req.body.parentId))
          .limit(1);
        if (parent[0]) {
          depth = (parent[0].depth || 0) + 1;
        }
      }
    }
    
    const [updated] = await db.update(siteMenuPages)
      .set({ ...req.body, depth, updatedAt: new Date() })
      .where(and(eq(siteMenuPages.id, id), eq(siteMenuPages.projectId, projectId)))
      .returning();
    
    if (!updated) {
      return res.status(404).json({ message: "Menu page not found" });
    }
    
    res.json(updated);
  } catch (error) {
    console.error("Error updating menu page:", error);
    res.status(500).json({ message: "Failed to update menu page" });
  }
});

// Bulk update sort order and parent relationships
router.put("/projects/:projectId/menu-pages/reorder", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const { updates } = req.body; // Array of { id, parentId, sortOrder, depth }
    
    if (!updates || !Array.isArray(updates)) {
      return res.status(400).json({ message: "Updates array required" });
    }
    
    for (const update of updates) {
      await db.update(siteMenuPages)
        .set({ 
          parentId: update.parentId ?? null, 
          sortOrder: update.sortOrder, 
          depth: update.depth ?? 0,
          updatedAt: new Date() 
        })
        .where(and(eq(siteMenuPages.id, update.id), eq(siteMenuPages.projectId, projectId)));
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error("Error reordering menu pages:", error);
    res.status(500).json({ message: "Failed to reorder menu pages" });
  }
});

// Delete menu page
router.delete("/projects/:projectId/menu-pages/:id", async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    const id = parseInt(req.params.id);
    
    // Also delete children (or orphan them)
    await db.update(siteMenuPages)
      .set({ parentId: null, depth: 0 })
      .where(and(eq(siteMenuPages.parentId, id), eq(siteMenuPages.projectId, projectId)));
    
    const [deleted] = await db.delete(siteMenuPages)
      .where(and(eq(siteMenuPages.id, id), eq(siteMenuPages.projectId, projectId)))
      .returning();
    
    if (!deleted) {
      return res.status(404).json({ message: "Menu page not found" });
    }
    
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting menu page:", error);
    res.status(500).json({ message: "Failed to delete menu page" });
  }
});

export default router;
