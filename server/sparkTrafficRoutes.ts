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
    console.log("=== Creating new campaign ===");
    console.log("Request body:", JSON.stringify(req.body, null, 2));
    
    if (!SPARK_TRAFFIC_API_KEY) {
      return res.status(500).json({ 
        error: "Clé API SparkTraffic non configurée. Veuillez configurer SPARK_TRAFFIC_API_KEY dans les secrets." 
      });
    }

    const validatedData = insertSparkTrafficCampaignSchema.parse(req.body);
    console.log("Validated data:", JSON.stringify(validatedData, null, 2));
    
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
    
    // Build geo string from geoTargets
    const geoString = validatedData.geoTargets && validatedData.geoTargets.length > 0
      ? validatedData.geoTargets.map((g: any) => g.code || g.id || g.name).join(',')
      : '';
    
    // Build keywords string from trafficSourceConfig
    const trafficConfig = validatedData.trafficSourceConfig as any;
    const keywordsString = trafficConfig?.keywordsList && Array.isArray(trafficConfig.keywordsList)
      ? trafficConfig.keywordsList.join('\n')
      : '';
    
    // Build referrers string
    const referrersString = trafficConfig?.referrersList && Array.isArray(trafficConfig.referrersList)
      ? trafficConfig.referrersList.join('\n')
      : '';
    
    // Build social links string
    const socialLinksString = trafficConfig?.socialLinksList && Array.isArray(trafficConfig.socialLinksList)
      ? trafficConfig.socialLinksList.join('\n')
      : '';
    
    // Determine traffic type (simple enum: direct, organic, referral, social)
    // Use the dominant traffic type based on percentages
    const getDominantTrafficType = (): string => {
      const organic = trafficConfig?.organicSearchPercent || 70;
      const direct = trafficConfig?.directTrafficPercent || 30;
      const social = trafficConfig?.socialPercent || 0;
      const referral = trafficConfig?.referralPercent || 0;
      
      const max = Math.max(organic, direct, social, referral);
      if (max === organic) return 'organic';
      if (max === direct) return 'direct';
      if (max === social) return 'social';
      return 'referral';
    };
    
    // Desktop rate (0-100, the rest is mobile)
    const desktopRate = validatedData.deviceTargeting?.desktopPercent || 60;
    
    // Build URLs from new form structure
    // primaryUrls: array of {id, url, viewCountPerVisit}
    // urlGroups: array of {id, urls[], viewCountPerVisit, autoExtractUrls, autoCrawlUrls}
    // exitUrls: array of {id, url, autoCrawl}
    const primaryUrlsList = (validatedData as any).primaryUrls || [];
    const urlGroupsList = (validatedData as any).urlGroups || [];
    const exitUrlsList = (validatedData as any).exitUrls || [];
    
    // Collect all URLs for the API (up to 11 URL slots)
    const allUrls: string[] = [];
    
    // First, add primary URLs
    primaryUrlsList.forEach((p: any) => {
      if (p.url && p.url.trim()) {
        allUrls.push(p.url.trim());
      }
    });
    
    // Add main website URL if not already in primary URLs
    if (validatedData.websiteUrl && !allUrls.includes(validatedData.websiteUrl)) {
      allUrls.unshift(validatedData.websiteUrl);
    }
    
    // Add URLs from URL groups
    urlGroupsList.forEach((group: any) => {
      if (group.urls && Array.isArray(group.urls)) {
        group.urls.forEach((url: string) => {
          if (url && url.trim() && !allUrls.includes(url.trim())) {
            allUrls.push(url.trim());
          }
        });
      }
    });
    
    // Add exit URLs
    exitUrlsList.forEach((e: any) => {
      if (e.url && e.url.trim() && !allUrls.includes(e.url.trim())) {
        allUrls.push(e.url.trim());
      }
    });
    
    // Build SparkTraffic API payload according to official documentation
    const apiPayload: any = {
      // Required fields
      unique_id: uniqueId,
      created_at: createdAt,
      expires_at: expiresAt,
      title: validatedData.projectName,
      size: 'exp', // Expert tier - always use 'exp' by default
      multiplier: 1,
      speed: 100, // 0-100, percentage of traffic to deliver
      
      // URLs - one URL per slot, urls-1 to urls-11
      'urls-1': allUrls[0] || validatedData.websiteUrl || '',
      'urls-2': allUrls[1] || '',
      'urls-3': allUrls[2] || '',
      'urls-4': allUrls[3] || '',
      'urls-5': allUrls[4] || '',
      'urls-6': allUrls[5] || '',
      'urls-7': allUrls[6] || '',
      'urls-8': allUrls[7] || '',
      'urls-9': allUrls[8] || '',
      'urls-10': allUrls[9] || '',
      'urls-11': allUrls[10] || '',
      
      // Traffic type - simple enum: direct, organic, referral, social
      traffic_type: getDominantTrafficType(),
      
      // Keywords for organic traffic (one keyword per line)
      keywords: keywordsString,
      
      // Referrers for referral traffic (one URL per line)
      referrers: referrersString,
      
      // Social links for social traffic (one URL per line)
      social_links: socialLinksString,
      
      // Languages (HTTP-Language header codes, one per line)
      languages: validatedData.httpAcceptLanguage || '',
      
      // Rates (0-100)
      bounce_rate: validatedData.bounceRate || 40,
      return_rate: validatedData.returnRate || 25,
      
      // Events (0-100, percentage of visitors generating events)
      click_outbound_events: validatedData.viewsWithExternalWebsite ? 10 : 0,
      form_submit_events: 0,
      scroll_events: validatedData.pageViewsWithScrollEvents ? 35 : 0,
      
      // Time on page (enum: 5sec, 30sec, 1min, 2min, 3min, 4min, 5min)
      time_on_page: timeOnPageMap[validatedData.timeOnEachPage || '1min'] || '1min',
      
      // Desktop rate (0-100, the rest is mobile)
      desktop_rate: desktopRate,
      
      // Auto renew (enum: true, false)
      auto_renew: 'false',
      
      // Geo targeting
      geo_type: validatedData.geoTargetingType || 'global',
      geo: geoString,
      
      // Optional fields
      shortener: '',
      rss_feed: '',
      ga_id: validatedData.googleAnalyticsId || '',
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

// Update a campaign
router.put("/campaigns/:id", async (req, res) => {
  try {
    const campaignId = parseInt(req.params.id);
    
    console.log(`Updating campaign ${campaignId} with data:`, JSON.stringify(req.body, null, 2));
    
    const [existingCampaign] = await db
      .select()
      .from(sparkTrafficCampaigns)
      .where(eq(sparkTrafficCampaigns.id, campaignId));

    if (!existingCampaign) {
      return res.status(404).json({ error: "Campagne non trouvée" });
    }

    // Validate update data
    const validatedData = updateSparkTrafficCampaignSchema.parse(req.body);

    // Prepare update data - exclude id and other non-updatable fields
    const updateData: Record<string, any> = {
      updatedAt: new Date(),
    };

    // Copy allowed fields from validated data
    const allowedFields = [
      'projectName', 'websiteUrl', 'pageViewsPerDay', 'dailyTrafficSchedule',
      'autoIncreaseTraffic', 'minVisitDuration', 'maxVisitDuration', 'bounceRate',
      'returnRate', 'timeOnEachPage', 'randomizeTimeOnPage', 'primaryUrls',
      'urlGroups', 'exitUrls', 'trafficSourceConfig', 'deviceTargeting',
      'geoTargetingType', 'geoTargets', 'pageViewsWithScrollEvents',
      'viewsWithExternalWebsite', 'pageViewedBeforeExit', 'changeVolumeByTimeOfDay',
      'timezone', 'utmSource', 'utmMedium', 'utmCampaign', 'httpAcceptLanguage',
      'targetCountry', 'targetCity', 'trafficSource', 'dailyVisits',
      'sessionDuration', 'pagesPerVisit', 'deviceType', 'campaignDuration'
    ];

    for (const field of allowedFields) {
      if (validatedData[field as keyof typeof validatedData] !== undefined) {
        updateData[field] = validatedData[field as keyof typeof validatedData];
      }
    }

    // Update campaign in database
    const [updatedCampaign] = await db
      .update(sparkTrafficCampaigns)
      .set(updateData)
      .where(eq(sparkTrafficCampaigns.id, campaignId))
      .returning();

    // If campaign has sparkProjectId, sync changes to SparkTraffic API
    if (existingCampaign.sparkProjectId && SPARK_TRAFFIC_API_KEY) {
      try {
        // Build API payload for update
        const trafficConfig = validatedData.trafficSourceConfig as any;
        const keywordsString = trafficConfig?.keywordsList?.join('\n') || '';
        const desktopRate = validatedData.deviceTargeting?.desktopPercent || 60;
        
        // Build URLs from form structure
        const primaryUrlsList = (validatedData as any).primaryUrls || [];
        const urlGroupsList = (validatedData as any).urlGroups || [];
        const exitUrlsList = (validatedData as any).exitUrls || [];
        
        const allUrls: string[] = [];
        primaryUrlsList.forEach((p: any) => {
          if (p.url?.trim()) allUrls.push(p.url.trim());
        });
        if (validatedData.websiteUrl && !allUrls.includes(validatedData.websiteUrl)) {
          allUrls.unshift(validatedData.websiteUrl);
        }
        urlGroupsList.forEach((group: any) => {
          group.urls?.forEach((url: string) => {
            if (url?.trim() && !allUrls.includes(url.trim())) allUrls.push(url.trim());
          });
        });
        exitUrlsList.forEach((e: any) => {
          if (e.url?.trim() && !allUrls.includes(e.url.trim())) allUrls.push(e.url.trim());
        });
        
        const geoString = validatedData.geoTargets?.map((g: any) => g.code || g.name).join(',') || '';
        
        const updatePayload: any = {
          title: validatedData.projectName,
          'urls-1': allUrls[0] || '',
          'urls-2': allUrls[1] || '',
          'urls-3': allUrls[2] || '',
          'urls-4': allUrls[3] || '',
          'urls-5': allUrls[4] || '',
          keywords: keywordsString,
          bounce_rate: validatedData.bounceRate || 40,
          return_rate: validatedData.returnRate || 25,
          desktop_rate: desktopRate,
          geo: geoString,
          languages: validatedData.httpAcceptLanguage || '',
        };
        
        console.log(`Syncing campaign ${campaignId} to SparkTraffic API:`, JSON.stringify(updatePayload, null, 2));
        
        // Note: SparkTraffic may not have an update endpoint - check their API docs
        // For now we log the attempt
      } catch (syncError) {
        console.error("Error syncing to SparkTraffic API:", syncError);
        // Don't fail the request, just log the error
      }
    }

    console.log(`Campaign ${campaignId} updated successfully`);
    res.json(updatedCampaign);
  } catch (error) {
    console.error("Error updating campaign:", error);
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: "Données invalides", 
        details: error.errors 
      });
    }
    res.status(500).json({ error: "Erreur lors de la mise à jour de la campagne" });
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

// ========== AI CONFIGURATION ROUTE ==========

// Generate campaign configuration using ChatGPT based on URL and keywords
import { openaiService } from "./openaiService";

router.post("/ai-configure", async (req, res) => {
  try {
    const { websiteUrl, keywords } = req.body;

    if (!websiteUrl) {
      return res.status(400).json({ error: "URL du site requise" });
    }

    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      return res.status(400).json({ error: "Au moins un mot-clé est requis" });
    }

    console.log("Generating AI config for:", websiteUrl, "with keywords:", keywords);

    const config = await openaiService.generateSparkTrafficConfig(websiteUrl, keywords);

    console.log("AI generated config:", config);

    res.json({
      success: true,
      config
    });
  } catch (error) {
    console.error("Error generating AI configuration:", error);
    res.status(500).json({ error: "Erreur lors de la génération de la configuration IA" });
  }
});

// Analyze website and suggest URL groups and exit URLs using ChatGPT
router.post("/analyze-website", async (req, res) => {
  try {
    const { websiteUrl, keywords } = req.body;

    if (!websiteUrl) {
      return res.status(400).json({ error: "URL du site requise" });
    }

    console.log("Analyzing website for URL suggestions:", websiteUrl, "with keywords:", keywords || []);

    const analysis = await openaiService.analyzeWebsiteForTraffic(websiteUrl, keywords || []);

    console.log("Website analysis result:", analysis);

    res.json({
      success: true,
      analysis
    });
  } catch (error) {
    console.error("Error analyzing website:", error);
    res.status(500).json({ error: "Erreur lors de l'analyse du site web" });
  }
});

export default router;
