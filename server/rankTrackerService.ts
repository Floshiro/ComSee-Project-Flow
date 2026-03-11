import { db } from "./db";
import { keywordTrackers, keywordRankingSnapshots, clients } from "@shared/schema";
import { eq, desc, and } from "drizzle-orm";

interface SerperSearchResult {
  title: string;
  link: string;
  snippet: string;
  position: number;
}

class RankTrackerService {
  private getApiKey(): string | undefined {
    return process.env.SERPER_API_KEY;
  }

  // Normalise un domaine pour la comparaison (retire http/https/www)
  private normalizeDomain(domain: string): string {
    return domain
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/$/, "");
  }

  // Vérifie si une URL appartient au domaine cible
  private domainMatches(url: string, targetDomain: string): boolean {
    const normalizedUrl = this.normalizeDomain(url);
    const normalizedTarget = this.normalizeDomain(targetDomain);
    return normalizedUrl.startsWith(normalizedTarget) || normalizedUrl === normalizedTarget;
  }

  async searchGoogle(
    keyword: string,
    country: string = "fr",
    language: string = "fr",
    numResults: number = 100
  ): Promise<SerperSearchResult[]> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error("SERPER_API_KEY non configurée");
    }

    const response = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: keyword,
        gl: country,
        hl: language,
        num: numResults,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Erreur API Serper: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const organic = data.organic || [];

    return organic.map((result: any, index: number) => ({
      title: result.title || "",
      link: result.link || "",
      snippet: result.snippet || "",
      position: result.position || index + 1,
    }));
  }

  // Cherche la position d'un domaine cible pour un mot-clé donné
  async checkPosition(trackerId: number): Promise<{
    position: number | null;
    url: string | null;
    title: string | null;
    topResults: SerperSearchResult[];
  }> {
    const [tracker] = await db
      .select()
      .from(keywordTrackers)
      .where(eq(keywordTrackers.id, trackerId));

    if (!tracker) throw new Error("Tracker introuvable");

    const results = await this.searchGoogle(
      tracker.keyword,
      tracker.country || "fr",
      tracker.language || "fr",
      100
    );

    // Cherche le domaine cible dans les résultats
    let foundPosition: number | null = null;
    let foundUrl: string | null = null;
    let foundTitle: string | null = null;

    for (const result of results) {
      if (this.domainMatches(result.link, tracker.targetDomain)) {
        foundPosition = result.position;
        foundUrl = result.link;
        foundTitle = result.title;
        break;
      }
    }

    // Sauvegarde le snapshot
    await db.insert(keywordRankingSnapshots).values({
      trackerId,
      position: foundPosition,
      url: foundUrl,
      title: foundTitle,
    });

    // Met à jour le tracker avec la nouvelle position
    await db
      .update(keywordTrackers)
      .set({
        previousPosition: tracker.currentPosition,
        currentPosition: foundPosition,
        lastCheckedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(keywordTrackers.id, trackerId));

    return {
      position: foundPosition,
      url: foundUrl,
      title: foundTitle,
      topResults: results.slice(0, 10),
    };
  }

  // Vérifie tous les trackers actifs
  async checkAllTrackers(): Promise<{ checked: number; errors: number }> {
    const trackers = await db
      .select()
      .from(keywordTrackers)
      .where(eq(keywordTrackers.isActive, true));

    let checked = 0;
    let errors = 0;

    for (const tracker of trackers) {
      try {
        await this.checkPosition(tracker.id);
        checked++;
        // Pause de 500ms entre les requêtes pour ne pas surcharger l'API
        await new Promise(r => setTimeout(r, 500));
      } catch (error) {
        console.error(`[RankTracker] Error checking ${tracker.keyword}:`, error);
        errors++;
      }
    }

    return { checked, errors };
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

  async getTrackerHistory(trackerId: number, limit: number = 30) {
    return db
      .select()
      .from(keywordRankingSnapshots)
      .where(eq(keywordRankingSnapshots.trackerId, trackerId))
      .orderBy(desc(keywordRankingSnapshots.checkedAt))
      .limit(limit);
  }

  async createTracker(data: {
    keyword: string;
    targetDomain: string;
    clientId?: number;
    country?: string;
    language?: string;
    notes?: string;
  }) {
    const [tracker] = await db
      .insert(keywordTrackers)
      .values({
        keyword: data.keyword,
        targetDomain: data.targetDomain,
        clientId: data.clientId || null,
        country: data.country || "fr",
        language: data.language || "fr",
        notes: data.notes || null,
        isActive: true,
      })
      .returning();
    return tracker;
  }

  async deleteTracker(id: number) {
    await db.delete(keywordRankingSnapshots).where(eq(keywordRankingSnapshots.trackerId, id));
    await db.delete(keywordTrackers).where(eq(keywordTrackers.id, id));
  }

  async updateTracker(id: number, data: Partial<typeof keywordTrackers.$inferSelect>) {
    const [updated] = await db
      .update(keywordTrackers)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(keywordTrackers.id, id))
      .returning();
    return updated;
  }
}

export const rankTrackerService = new RankTrackerService();
