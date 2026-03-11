import { db } from "./db";
import { keywordTrackers, keywordRankingSnapshots, analyticsConfigs, clients } from "@shared/schema";
import { eq, desc, and, inArray } from "drizzle-orm";
import { google } from "googleapis";
import { OAuth2Client } from "google-auth-library";

export interface GscKeywordResult {
  keyword: string;
  position: number | null;
  clicks: number;
  impressions: number;
  ctr: number;
  url?: string;
}

class RankTrackerService {

  // Récupère le gscSiteUrl pour un tracker : soit directement sur le tracker, soit via analytics_configs du client
  async resolveGscSiteUrl(tracker: typeof keywordTrackers.$inferSelect): Promise<string | null> {
    if (tracker.gscSiteUrl) return tracker.gscSiteUrl;
    if (tracker.clientId) {
      const [config] = await db
        .select()
        .from(analyticsConfigs)
        .where(eq(analyticsConfigs.clientId, tracker.clientId));
      return config?.gscSiteUrl || null;
    }
    return null;
  }

  // Requête GSC pour un site entier — retourne toutes les requêtes avec positions
  // 1 seule requête API pour TOUS les mots-clés d'un site
  async fetchAllPositionsForSite(
    oauth2Client: OAuth2Client,
    siteUrl: string,
    dateFrom: string,
    dateTo: string,
    rowLimit: number = 2500
  ): Promise<GscKeywordResult[]> {
    const searchConsole = google.searchconsole({ version: "v1", auth: oauth2Client });

    const response = await searchConsole.searchanalytics.query({
      siteUrl,
      requestBody: {
        startDate: dateFrom,
        endDate: dateTo,
        dimensions: ["query", "page"],
        rowLimit,
        dataState: "all",
      },
    });

    return (response.data.rows || []).map((row: any) => ({
      keyword: row.keys?.[0] || "",
      url: row.keys?.[1] || "",
      position: row.position ? Math.round(row.position) : null,
      clicks: row.clicks || 0,
      impressions: row.impressions || 0,
      ctr: row.ctr || 0,
    }));
  }

  // Vérifie un seul mot-clé via GSC
  async checkPositionForKeyword(
    oauth2Client: OAuth2Client,
    siteUrl: string,
    keyword: string,
    dateFrom: string,
    dateTo: string
  ): Promise<GscKeywordResult> {
    const searchConsole = google.searchconsole({ version: "v1", auth: oauth2Client });

    const response = await searchConsole.searchanalytics.query({
      siteUrl,
      requestBody: {
        startDate: dateFrom,
        endDate: dateTo,
        dimensions: ["query", "page"],
        dimensionFilterGroups: [{
          filters: [{
            dimension: "query",
            operator: "equals",
            expression: keyword,
          }],
        }],
        rowLimit: 1,
        dataState: "all",
      },
    });

    const row = response.data.rows?.[0];
    return {
      keyword,
      url: row?.keys?.[1] || undefined,
      position: row?.position ? Math.round(row.position) : null,
      clicks: row?.clicks || 0,
      impressions: row?.impressions || 0,
      ctr: row?.ctr || 0,
    };
  }

  // Mise à jour des positions pour tous les trackers d'un site donné (1 requête API pour N mots-clés)
  async checkAllTrackersForSite(
    oauth2Client: OAuth2Client,
    siteUrl: string,
    trackers: (typeof keywordTrackers.$inferSelect)[],
    dateFrom: string,
    dateTo: string
  ): Promise<{ checked: number; notFound: number }> {
    const allResults = await this.fetchAllPositionsForSite(oauth2Client, siteUrl, dateFrom, dateTo);

    // Index par mot-clé pour lookup rapide
    const resultMap = new Map<string, GscKeywordResult>();
    for (const result of allResults) {
      if (!resultMap.has(result.keyword.toLowerCase())) {
        resultMap.set(result.keyword.toLowerCase(), result);
      }
    }

    let checked = 0;
    let notFound = 0;
    const dateRange = `${dateFrom}/${dateTo}`;

    for (const tracker of trackers) {
      const result = resultMap.get(tracker.keyword.toLowerCase());

      await db.insert(keywordRankingSnapshots).values({
        trackerId: tracker.id,
        position: result?.position ?? null,
        url: result?.url ?? null,
        clicks: result?.clicks ?? 0,
        impressions: result?.impressions ?? 0,
        ctr: result?.ctr ? String(result.ctr) : null,
        dateRange,
      } as any);

      await db
        .update(keywordTrackers)
        .set({
          previousPosition: tracker.currentPosition,
          currentPosition: result?.position ?? null,
          lastCheckedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(keywordTrackers.id, tracker.id));

      if (result?.position) {
        checked++;
      } else {
        notFound++;
      }
    }

    return { checked, notFound };
  }

  // Fonction principale : vérifie tous les trackers actifs en groupant par site
  async checkAllTrackers(oauth2Client: OAuth2Client): Promise<{
    sitesChecked: number;
    keywordsChecked: number;
    keywordsNotFound: number;
    errors: string[];
  }> {
    const allTrackers = await db
      .select()
      .from(keywordTrackers)
      .where(eq(keywordTrackers.isActive, true));

    // Calcule les dates (données GSC disponibles avec 3j de délai)
    const dateTo = new Date();
    dateTo.setDate(dateTo.getDate() - 3);
    const dateFrom = new Date(dateTo);
    dateFrom.setDate(dateFrom.getDate() - 6); // fenêtre de 7 jours pour plus de données

    const dateFromStr = dateFrom.toISOString().split("T")[0];
    const dateToStr = dateTo.toISOString().split("T")[0];

    // Groupe les trackers par site GSC
    const siteMap = new Map<string, (typeof keywordTrackers.$inferSelect)[]>();
    const errors: string[] = [];

    for (const tracker of allTrackers) {
      const siteUrl = await this.resolveGscSiteUrl(tracker);
      if (!siteUrl) {
        errors.push(`Tracker #${tracker.id} "${tracker.keyword}": aucun site GSC configuré`);
        continue;
      }
      if (!siteMap.has(siteUrl)) siteMap.set(siteUrl, []);
      siteMap.get(siteUrl)!.push(tracker);
    }

    let sitesChecked = 0;
    let keywordsChecked = 0;
    let keywordsNotFound = 0;

    for (const [siteUrl, siteTrackers] of siteMap) {
      try {
        console.log(`[RankTracker] Checking ${siteTrackers.length} keywords for ${siteUrl}`);
        const result = await this.checkAllTrackersForSite(oauth2Client, siteUrl, siteTrackers, dateFromStr, dateToStr);
        keywordsChecked += result.checked;
        keywordsNotFound += result.notFound;
        sitesChecked++;
      } catch (error: any) {
        console.error(`[RankTracker] Error checking ${siteUrl}:`, error.message);
        errors.push(`Site ${siteUrl}: ${error.message}`);
      }
    }

    return { sitesChecked, keywordsChecked, keywordsNotFound, errors };
  }

  // Vérification d'un seul tracker
  async checkOneTracker(oauth2Client: OAuth2Client, trackerId: number): Promise<GscKeywordResult & { dateRange: string }> {
    const [tracker] = await db
      .select()
      .from(keywordTrackers)
      .where(eq(keywordTrackers.id, trackerId));

    if (!tracker) throw new Error("Tracker introuvable");

    const siteUrl = await this.resolveGscSiteUrl(tracker);
    if (!siteUrl) throw new Error("Aucun site GSC configuré pour ce tracker. Associez un client avec Search Console.");

    const dateTo = new Date();
    dateTo.setDate(dateTo.getDate() - 3);
    const dateFrom = new Date(dateTo);
    dateFrom.setDate(dateFrom.getDate() - 6);

    const dateFromStr = dateFrom.toISOString().split("T")[0];
    const dateToStr = dateTo.toISOString().split("T")[0];
    const dateRange = `${dateFromStr}/${dateToStr}`;

    const result = await this.checkPositionForKeyword(oauth2Client, siteUrl, tracker.keyword, dateFromStr, dateToStr);

    await db.insert(keywordRankingSnapshots).values({
      trackerId,
      position: result.position,
      url: result.url || null,
      clicks: result.clicks,
      impressions: result.impressions,
      ctr: result.ctr ? String(result.ctr) : null,
      dateRange,
    } as any);

    await db
      .update(keywordTrackers)
      .set({
        previousPosition: tracker.currentPosition,
        currentPosition: result.position,
        lastCheckedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(keywordTrackers.id, trackerId));

    return { ...result, dateRange };
  }

  async getAllTrackers(clientId?: number) {
    const query = db
      .select({
        tracker: keywordTrackers,
        clientName: clients.name,
      })
      .from(keywordTrackers)
      .leftJoin(clients, eq(keywordTrackers.clientId, clients.id));

    const results = clientId
      ? await query.where(eq(keywordTrackers.clientId, clientId))
      : await query;

    return results.map(r => ({
      ...r.tracker,
      clientName: r.clientName,
    }));
  }

  async getTrackerHistory(trackerId: number, limit: number = 60) {
    return db
      .select()
      .from(keywordRankingSnapshots)
      .where(eq(keywordRankingSnapshots.trackerId, trackerId))
      .orderBy(desc(keywordRankingSnapshots.checkedAt))
      .limit(limit);
  }

  async createTracker(data: {
    keyword: string;
    clientId?: number;
    gscSiteUrl?: string;
    notes?: string;
    tags?: string;
  }) {
    const [tracker] = await db
      .insert(keywordTrackers)
      .values({
        keyword: data.keyword,
        targetDomain: data.gscSiteUrl || "",
        gscSiteUrl: data.gscSiteUrl || null,
        clientId: data.clientId || null,
        isActive: true,
        notes: data.notes || null,
      })
      .returning();
    return tracker;
  }

  async createBulkTrackers(keywords: string[], clientId?: number, gscSiteUrl?: string, notes?: string) {
    const values = keywords.map(kw => ({
      keyword: kw.trim(),
      targetDomain: gscSiteUrl || "",
      gscSiteUrl: gscSiteUrl || null,
      clientId: clientId || null,
      isActive: true,
      notes: notes || null,
    }));

    const inserted = await db.insert(keywordTrackers).values(values).returning();
    return inserted;
  }

  async deleteTracker(id: number) {
    await db.delete(keywordRankingSnapshots).where(eq(keywordRankingSnapshots.trackerId, id));
    await db.delete(keywordTrackers).where(eq(keywordTrackers.id, id));
  }

  async deleteMultipleTrackers(ids: number[]) {
    await db.delete(keywordRankingSnapshots).where(inArray(keywordRankingSnapshots.trackerId, ids));
    await db.delete(keywordTrackers).where(inArray(keywordTrackers.id, ids));
  }

  async updateTracker(id: number, data: Partial<typeof keywordTrackers.$inferSelect>) {
    const [updated] = await db
      .update(keywordTrackers)
      .set({ ...data, updatedAt: new Date() } as any)
      .where(eq(keywordTrackers.id, id))
      .returning();
    return updated;
  }

  // Récupère la liste des sites GSC disponibles pour les clients configurés
  async getAvailableSites() {
    const configs = await db
      .select({
        clientId: analyticsConfigs.clientId,
        gscSiteUrl: analyticsConfigs.gscSiteUrl,
        clientName: clients.name,
      })
      .from(analyticsConfigs)
      .leftJoin(clients, eq(analyticsConfigs.clientId, clients.id))
      .where(eq(analyticsConfigs.gscSiteUrl, analyticsConfigs.gscSiteUrl));

    return configs.filter(c => c.gscSiteUrl);
  }
}

export const rankTrackerService = new RankTrackerService();
