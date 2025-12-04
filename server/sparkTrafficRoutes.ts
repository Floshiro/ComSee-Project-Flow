import { Router } from "express";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";
import {
  sparkTrafficCampaigns,
  clients,
  insertSparkTrafficCampaignSchema,
  type InsertSparkTrafficCampaign,
  type SparkTrafficCampaign,
} from "@shared/schema";
import { z } from "zod";

// Schema for updating campaigns - partial version of insert schema
const updateSparkTrafficCampaignSchema = insertSparkTrafficCampaignSchema.partial();

const router = Router();

// SparkTraffic API configuration
const SPARK_TRAFFIC_API_KEY = process.env.SPARK_TRAFFIC_API_KEY;
const SPARK_TRAFFIC_API_BASE = "https://v2.sparktraffic.com";

// Helper function to call SparkTraffic API
async function callSparkTrafficAPI(
  endpoint: string,
  method: string = "GET",
  data?: any
): Promise<{ success: boolean; data?: any; status: number; message?: string; text?: string }> {
  const url = `${SPARK_TRAFFIC_API_BASE}${endpoint}`;
  
  const options: RequestInit = {
    method,
    headers: {
      "Content-Type": "application/json",
      "API_KEY": SPARK_TRAFFIC_API_KEY || "",
    },
  };

  if (data && (method === "POST" || method === "PUT" || method === "PATCH")) {
    options.body = JSON.stringify(data);
  }

  const response = await fetch(url, options);
  
  const contentLength = response.headers.get('content-length');
  const contentType = response.headers.get('content-type');
  
  if (!response.ok) {
    const errorText = await response.text();
    return {
      success: false,
      status: response.status,
      message: errorText || `HTTP ${response.status}`,
      text: errorText
    };
  }

  if (response.status === 204 || contentLength === '0') {
    return { 
      success: true, 
      status: response.status,
      message: "OK"
    };
  }

  const textBody = await response.text();
  
  if (!textBody) {
    return {
      success: true,
      status: response.status,
      message: "Empty response"
    };
  }

  if (contentType?.includes('application/json')) {
    try {
      const jsonData = JSON.parse(textBody);
      
      const hasJsonError = 
        jsonData.error || 
        jsonData.errors || 
        jsonData.success === false || 
        jsonData.status === 'error' || 
        jsonData.status === 'failed';
      
      if (hasJsonError) {
        return {
          success: false,
          status: response.status,
          data: jsonData,
          message: jsonData.error || jsonData.message || "API returned error in JSON",
          text: textBody
        };
      }
      
      return { 
        success: true, 
        status: response.status,
        data: jsonData,
        message: "OK"
      };
    } catch (parseError) {
      return {
        success: false,
        status: response.status,
        text: textBody,
        message: "Failed to parse JSON response: " + textBody
      };
    }
  }

  const lowerBody = textBody.toLowerCase();
  const hasError = lowerBody.includes('error') || lowerBody.includes('fail') || lowerBody.includes('invalid') || lowerBody.includes('not found');
  
  return { 
    success: !hasError, 
    status: response.status,
    text: textBody,
    message: textBody || (hasError ? "API returned error" : "OK")
  };
}

// ========== CAMPAIGN ROUTES ==========

// Get all campaigns for a client
router.get("/campaigns/client/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    const campaigns = await db
      .select()
      .from(sparkTrafficCampaigns)
      .where(eq(sparkTrafficCampaigns.clientId, clientId))
      .orderBy(desc(sparkTrafficCampaigns.createdAt));

    res.json(campaigns);
  } catch (error) {
    console.error("Error fetching campaigns:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des campagnes" });
  }
});

// Get a single campaign
router.get("/campaigns/:id", async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const [campaign] = await db
      .select()
      .from(sparkTrafficCampaigns)
      .where(eq(sparkTrafficCampaigns.id, campaignId));

    if (!campaign) {
      return res.status(404).json({ error: "Campagne non trouvée" });
    }

    res.json(campaign);
  } catch (error) {
    console.error("Error fetching campaign:", error);
    res.status(500).json({ error: "Erreur lors de la récupération de la campagne" });
  }
});

// Create a new campaign
router.post("/campaigns", async (req, res) => {
  try {
    if (!SPARK_TRAFFIC_API_KEY) {
      return res.status(500).json({ 
        error: "Clé API SparkTraffic non configurée. Veuillez configurer SPARK_TRAFFIC_API_KEY dans les secrets." 
      });
    }

    const validatedData = insertSparkTrafficCampaignSchema.parse(req.body);
    
    // Generate unique ID for SparkTraffic
    const uniqueId = `proj_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    
    // Calculate timestamps
    const createdAt = Math.floor(Date.now() / 1000);
    const durationDays = validatedData.campaignDuration || 30;
    const expiresAt = createdAt + (durationDays * 24 * 60 * 60);
    
    // Map time_on_each_page to SparkTraffic format
    const timeOnPageMap: Record<string, string> = {
      'random': '30sec',
      '5sec': '5sec',
      '30sec': '30sec',
      '1min': '1min',
      '2min': '2min',
      '3min': '3min',
      '4min': '4min',
      '5min': '5min',
    };
    
    // Map traffic source to SparkTraffic format
    const trafficTypeMap: Record<string, string> = {
      'organic': 'organic',
      'direct': 'direct',
      'referral': 'referral',
      'social': 'social',
    };
    
    // Determine project size based on daily visits and tier
    const getSizeFromVisits = (visits: number, tier: string = 'expert'): string => {
      // Tier suffixes: demo (no suffix), standard (no suffix), pro (_pro), expert (_expert)
      const tierSuffix = tier === 'pro' ? '_pro' : tier === 'expert' ? '_expert' : '';
      
      if (tier === 'demo') {
        return 'demo'; // Demo tier only has one size
      }
      
      if (visits <= 1000) return `mini${tierSuffix}`;
      if (visits <= 5000) return `medium${tierSuffix}`;
      if (visits <= 10000) return `large${tierSuffix}`;
      if (visits <= 25000) return `ultimate${tierSuffix}`;
      return `max${tierSuffix}`;
    };
    
    // Build geo string from geoTargets
    const geoString = validatedData.geoTargets && validatedData.geoTargets.length > 0
      ? validatedData.geoTargets.map((g: any) => g.code || g.name).join(',')
      : '';
    
    // Build keywords string from trafficSourceConfig
    const keywordsString = validatedData.trafficSourceConfig?.keywordsList
      ? validatedData.trafficSourceConfig.keywordsList.join('\n')
      : '';
    
    // Build SparkTraffic API payload according to their documentation
    const apiPayload: any = {
      unique_id: uniqueId,
      created_at: createdAt,
      expires_at: expiresAt,
      title: validatedData.projectName,
      size: getSizeFromVisits(validatedData.pageViewsPerDay || 100, validatedData.projectTier || 'expert'),
      multiplier: 1,
      speed: 100,
      
      // URLs - primary URL in urls-1
      'urls-1': validatedData.websiteUrl,
      'urls-2': validatedData.urlGroup1 || '',
      'urls-3': validatedData.urlGroup2 || '',
      'urls-4': validatedData.urlGroup3ExitUrl || '',
      
      // Traffic type
      traffic_type: trafficTypeMap[validatedData.trafficSource || 'organic'] || 'organic',
      
      // Keywords for organic traffic
      keywords: keywordsString,
      
      // Referrers for referral traffic
      referrers: '',
      
      // Social links for social traffic
      social_links: '',
      
      // Languages
      languages: validatedData.httpAcceptLanguage || 'fr-FR',
      
      // Rates
      bounce_rate: validatedData.bounceRate || 50,
      return_rate: validatedData.returnRate || 20,
      
      // Events (percentage of visitors generating events)
      click_outbound_events: validatedData.viewsWithExternalWebsite ? 50 : 0,
      form_submit_events: 0,
      scroll_events: validatedData.pageViewsWithScrollEvents ? 80 : 0,
      
      // Time on page
      time_on_page: timeOnPageMap[validatedData.timeOnEachPage || 'random'] || '30sec',
      
      // Desktop rate
      desktop_rate: validatedData.deviceTargeting?.desktopPercent || 60,
      
      // Auto renew
      auto_renew: 'false',
      
      // Geo targeting
      geo_type: validatedData.geoTargetingType || 'global',
      geo: geoString,
    };
    
    // Remove empty string values but keep 0 values
    Object.keys(apiPayload).forEach(key => {
      if (apiPayload[key] === undefined || apiPayload[key] === null) {
        delete apiPayload[key];
      }
    });
    
    // First, save campaign to database locally
    const insertData: any = {
      ...validatedData,
      status: "pending",
      startDate: new Date(),
      endDate: validatedData.campaignDuration 
        ? new Date(Date.now() + validatedData.campaignDuration * 24 * 60 * 60 * 1000)
        : null,
    };
    const [newCampaign] = await db
      .insert(sparkTrafficCampaigns)
      .values(insertData)
      .returning();

    // Then, try to sync with SparkTraffic API (non-blocking)
    try {
      console.log("Sending to SparkTraffic API:", JSON.stringify(apiPayload, null, 2));
      const sparkResponse = await callSparkTrafficAPI("/add-website-traffic-project", "POST", apiPayload);
      console.log("SparkTraffic API response:", JSON.stringify(sparkResponse, null, 2));

      if (sparkResponse.success) {
        // Parse response data - could be in data or text field
        let responseData = sparkResponse.data;
        if (!responseData && sparkResponse.text) {
          try {
            responseData = JSON.parse(sparkResponse.text);
          } catch (e) {
            console.warn("Could not parse SparkTraffic response text as JSON");
          }
        }
        
        if (responseData && responseData['new-id']) {
          // Response contains "new-id" field according to API documentation
          const sparkProjectId = responseData['new-id'];
          
          // Update campaign with SparkTraffic project ID
          const [updatedCampaign] = await db
            .update(sparkTrafficCampaigns)
            .set({
              sparkProjectId: sparkProjectId,
              status: "active",
              updatedAt: new Date(),
            })
            .where(eq(sparkTrafficCampaigns.id, newCampaign.id))
            .returning();
          
          console.log("Campaign synced with SparkTraffic, ID:", sparkProjectId);
          return res.json(updatedCampaign);
        }
      } else {
        // API failed but campaign was created locally - log but don't block
        console.warn("SparkTraffic API sync failed:", sparkResponse.message);
        await db
          .update(sparkTrafficCampaigns)
          .set({
            errorMessage: `Sync pending: ${sparkResponse.message || 'API unavailable'}`,
            updatedAt: new Date(),
          })
          .where(eq(sparkTrafficCampaigns.id, newCampaign.id));
      }
    } catch (syncError: any) {
      console.warn("SparkTraffic API sync error:", syncError.message);
      await db
        .update(sparkTrafficCampaigns)
        .set({
          errorMessage: `Sync pending: ${syncError.message}`,
          updatedAt: new Date(),
        })
        .where(eq(sparkTrafficCampaigns.id, newCampaign.id));
    }

    // Return the created campaign (even if API sync failed)
    res.json(newCampaign);
  } catch (error: any) {
    console.error("Error creating campaign:", error);
    res.status(400).json({ error: error.message || "Erreur lors de la création de la campagne" });
  }
});

// Update a campaign
router.patch("/campaigns/:id", async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    
    // Validate request body
    const validatedData = updateSparkTrafficCampaignSchema.parse(req.body);
    
    // Get existing campaign
    const [existingCampaign] = await db
      .select()
      .from(sparkTrafficCampaigns)
      .where(eq(sparkTrafficCampaigns.id, campaignId));

    if (!existingCampaign) {
      return res.status(404).json({ error: "Campagne non trouvée" });
    }

    // If campaign has a SparkTraffic project ID, update it via API
    if (existingCampaign.sparkProjectId && validatedData) {
      const apiUpdateData: any = {};
      
      if (validatedData.projectName) apiUpdateData.name = validatedData.projectName;
      if (validatedData.websiteUrl) apiUpdateData.website_url = validatedData.websiteUrl;
      if (validatedData.dailyVisits !== undefined) apiUpdateData.daily_visits = validatedData.dailyVisits;
      if (validatedData.bounceRate !== undefined) apiUpdateData.bounce_rate = validatedData.bounceRate;
      if (validatedData.sessionDuration !== undefined) apiUpdateData.session_duration = validatedData.sessionDuration;
      if (validatedData.pagesPerVisit !== undefined) apiUpdateData.pages_per_visit = validatedData.pagesPerVisit;

      if (Object.keys(apiUpdateData).length > 0) {
        const sparkResponse = await callSparkTrafficAPI(
          `/projects/${existingCampaign.sparkProjectId}`,
          "PATCH",
          apiUpdateData
        );
        
        if (!sparkResponse.success) {
          console.error("Error updating campaign in SparkTraffic:", sparkResponse.message);
          return res.status(500).json({ 
            error: "Erreur lors de la mise à jour de la campagne dans SparkTraffic",
            details: sparkResponse.message
          });
        }
      }
    }

    // Update campaign in database with validated data only
    const updateData: any = {
      ...validatedData,
      updatedAt: new Date(),
    };
    const [updatedCampaign] = await db
      .update(sparkTrafficCampaigns)
      .set(updateData)
      .where(eq(sparkTrafficCampaigns.id, campaignId))
      .returning();

    res.json(updatedCampaign);
  } catch (error: any) {
    console.error("Error updating campaign:", error);
    if (error.name === 'ZodError') {
      return res.status(400).json({ error: "Données invalides", details: error.errors });
    }
    res.status(500).json({ error: "Erreur lors de la mise à jour de la campagne" });
  }
});

// Pause/Resume a campaign
router.post("/campaigns/:id/:action", async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    const action = req.params.action; // 'pause' or 'resume'

    if (!["pause", "resume"].includes(action)) {
      return res.status(400).json({ error: "Action invalide. Utilisez 'pause' ou 'resume'." });
    }

    const [campaign] = await db
      .select()
      .from(sparkTrafficCampaigns)
      .where(eq(sparkTrafficCampaigns.id, campaignId));

    if (!campaign) {
      return res.status(404).json({ error: "Campagne non trouvée" });
    }

    if (campaign.sparkProjectId) {
      const sparkResponse = await callSparkTrafficAPI(
        `/projects/${campaign.sparkProjectId}/${action}`,
        "POST"
      );
      
      if (!sparkResponse.success) {
        console.error(`Error ${action}ing campaign in SparkTraffic:`, sparkResponse.message);
        return res.status(500).json({ 
          error: `Erreur lors de la mise en ${action === 'pause' ? 'pause' : 'reprise'} de la campagne`,
          details: sparkResponse.message
        });
      }
    }

    const [updatedCampaign] = await db
      .update(sparkTrafficCampaigns)
      .set({
        status: action === "pause" ? "paused" : "active",
        updatedAt: new Date(),
      })
      .where(eq(sparkTrafficCampaigns.id, campaignId))
      .returning();

    res.json(updatedCampaign);
  } catch (error) {
    console.error("Error toggling campaign:", error);
    res.status(500).json({ error: "Erreur lors du changement d'état de la campagne" });
  }
});

// Delete a campaign
router.delete("/campaigns/:id", async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    
    const [campaign] = await db
      .select()
      .from(sparkTrafficCampaigns)
      .where(eq(sparkTrafficCampaigns.id, campaignId));

    if (!campaign) {
      return res.status(404).json({ error: "Campagne non trouvée" });
    }

    // Delete from SparkTraffic if it has a project ID
    if (campaign.sparkProjectId) {
      const sparkResponse = await callSparkTrafficAPI(
        `/projects/${campaign.sparkProjectId}`,
        "DELETE"
      );
      
      if (!sparkResponse.success) {
        console.error("Error deleting campaign from SparkTraffic:", sparkResponse.message);
        return res.status(500).json({ 
          error: "Erreur lors de la suppression de la campagne dans SparkTraffic",
          details: sparkResponse.message
        });
      }
    }

    await db
      .delete(sparkTrafficCampaigns)
      .where(eq(sparkTrafficCampaigns.id, campaignId));

    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting campaign:", error);
    res.status(500).json({ error: "Erreur lors de la suppression de la campagne" });
  }
});

// Sync campaign statistics from SparkTraffic
router.post("/campaigns/:id/sync-stats", async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    
    const [campaign] = await db
      .select()
      .from(sparkTrafficCampaigns)
      .where(eq(sparkTrafficCampaigns.id, campaignId));

    if (!campaign) {
      return res.status(404).json({ error: "Campagne non trouvée" });
    }

    if (!campaign.sparkProjectId) {
      return res.status(400).json({ error: "Cette campagne n'est pas liée à un projet SparkTraffic" });
    }

    const sparkResponse = await callSparkTrafficAPI(
      `/projects/${campaign.sparkProjectId}/stats`,
      "GET"
    );

    if (!sparkResponse.success) {
      console.error("Error syncing campaign stats:", sparkResponse.message);
      return res.status(500).json({ 
        error: "Erreur lors de la synchronisation des statistiques",
        details: sparkResponse.message
      });
    }

    // Update campaign with latest stats
    const [updatedCampaign] = await db
      .update(sparkTrafficCampaigns)
      .set({
        lastSyncAt: new Date(),
        status: sparkResponse.data?.status || campaign.status,
        updatedAt: new Date(),
      })
      .where(eq(sparkTrafficCampaigns.id, campaignId))
      .returning();

    res.json({
      campaign: updatedCampaign,
      stats: sparkResponse.data,
    });
  } catch (error) {
    console.error("Error syncing campaign:", error);
    res.status(500).json({ error: "Erreur lors de la synchronisation de la campagne" });
  }
});

// Get available countries and cities from SparkTraffic
router.get("/locations", async (req, res) => {
  try {
    if (!SPARK_TRAFFIC_API_KEY) {
      return res.status(500).json({ error: "Clé API non configurée" });
    }

    const result = await callSparkTrafficAPI("/locations", "GET");
    
    if (!result.success) {
      // Return default locations if API call fails
      return res.json({
        countries: [
          { code: "US", name: "United States" },
          { code: "FR", name: "France" },
          { code: "GB", name: "United Kingdom" },
          { code: "DE", name: "Germany" },
          { code: "ES", name: "Spain" },
          { code: "IT", name: "Italy" },
          { code: "CA", name: "Canada" },
        ],
        cities: []
      });
    }

    res.json(result.data || { countries: [], cities: [] });
  } catch (error) {
    console.error("Error fetching locations:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des emplacements" });
  }
});

// Get available traffic sources from SparkTraffic
router.get("/traffic-sources", async (req, res) => {
  try {
    if (!SPARK_TRAFFIC_API_KEY) {
      return res.status(500).json({ error: "Clé API non configurée" });
    }

    const result = await callSparkTrafficAPI("/traffic-sources", "GET");
    
    if (!result.success) {
      // Return default traffic sources if API call fails
      return res.json([
        { id: "google", name: "Google Search" },
        { id: "facebook", name: "Facebook" },
        { id: "twitter", name: "Twitter (X)" },
        { id: "linkedin", name: "LinkedIn" },
        { id: "reddit", name: "Reddit" },
        { id: "direct", name: "Direct Traffic" },
      ]);
    }

    res.json(result.data || []);
  } catch (error) {
    console.error("Error fetching traffic sources:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des sources de trafic" });
  }
});

export default router;
