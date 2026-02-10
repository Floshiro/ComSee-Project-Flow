import { Router } from "express";
import { google } from 'googleapis';
import { db } from "./db";
import { eq, desc } from "drizzle-orm";
import { analyticsConfigs, analyticsSnapshots, users } from "@shared/schema";
import { AnalyticsService } from "./services/analyticsService";
import { decryptToken } from "./encryption";
import OpenAI from "openai";
import { z } from "zod";

function safeParseInt(value: any): number | null {
  if (value === undefined || value === null || value === '' || value === 'undefined' || value === 'null') return null;
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? null : parsed;
}

const router = Router();

const configSchema = z.object({
  clientId: z.number({ required_error: "clientId requis" }),
  ga4PropertyId: z.string().nullable().optional(),
  gscSiteUrl: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

const fetchDataSchema = z.object({
  clientId: z.number({ required_error: "clientId requis" }),
  dateFrom: z.string({ required_error: "dateFrom requis" }),
  dateTo: z.string({ required_error: "dateTo requis" }),
});

const analyzeSchema = z.object({
  snapshotId: z.number({ required_error: "snapshotId requis" }),
  clientName: z.string().optional(),
});

const analyzeCustomSchema = z.object({
  question: z.string({ required_error: "question requise" }).min(1),
  snapshotId: z.number({ required_error: "snapshotId requis" }),
  clientName: z.string().optional(),
});

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const ANALYTICS_SCOPES = [
  'https://www.googleapis.com/auth/analytics.readonly',
  'https://www.googleapis.com/auth/webmasters.readonly',
];

function createOAuth2Client() {
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/google/callback';
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    redirectUri
  );
}

async function getAuthenticatedClient(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user?.googleAccessToken || !user?.googleRefreshToken) {
    return null;
  }

  try {
    const accessToken = decryptToken(user.googleAccessToken);
    const refreshToken = decryptToken(user.googleRefreshToken);

    if (!accessToken || !refreshToken || accessToken.includes(':') || refreshToken.includes(':')) {
      console.log(`[Analytics] Clearing corrupted tokens for user ${userId}`);
      await db.update(users).set({
        googleAccessToken: null,
        googleRefreshToken: null,
        googleTokenExpiry: null,
      }).where(eq(users.id, userId));
      return null;
    }

    const oauth2Client = createOAuth2Client();
    oauth2Client.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    return oauth2Client;
  } catch {
    console.log(`[Analytics] Clearing corrupted tokens for user ${userId}`);
    await db.update(users).set({
      googleAccessToken: null,
      googleRefreshToken: null,
      googleTokenExpiry: null,
    }).where(eq(users.id, userId));
    return null;
  }
}

router.get("/auth/status", async (req: any, res) => {
  try {
    const userId = req.user?.claims?.sub || req.user?.id || "admin-user";
    const client = await getAuthenticatedClient(userId);
    if (client) {
      res.json({ connected: true });
    } else {
      res.json({ connected: false });
    }
  } catch {
    res.json({ connected: false });
  }
});

router.get("/auth/url", async (req: any, res) => {
  try {
    const userId = req.session?.userId || req.user?.claims?.sub || req.user?.id || 'admin-user';
    const oauth2Client = createOAuth2Client();
    const stateData = JSON.stringify({ type: 'analytics', userId });
    const url = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: ANALYTICS_SCOPES,
      prompt: 'consent',
      state: Buffer.from(stateData).toString('base64'),
    });
    res.json({ url });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/configs", async (_req, res) => {
  try {
    const configs = await db.select().from(analyticsConfigs).orderBy(desc(analyticsConfigs.updatedAt));
    res.json(configs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/config/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    const [config] = await db.select().from(analyticsConfigs).where(eq(analyticsConfigs.clientId, clientId));
    res.json(config || null);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/config", async (req, res) => {
  try {
    const parsed = configSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }
    const { clientId, ga4PropertyId, gscSiteUrl, notes } = parsed.data;

    const existing = await db.select().from(analyticsConfigs).where(eq(analyticsConfigs.clientId, clientId));
    
    if (existing.length > 0) {
      const [updated] = await db.update(analyticsConfigs)
        .set({ ga4PropertyId, gscSiteUrl, notes, updatedAt: new Date() })
        .where(eq(analyticsConfigs.clientId, clientId))
        .returning();
      return res.json(updated);
    }

    const [config] = await db.insert(analyticsConfigs)
      .values({ clientId, ga4PropertyId, gscSiteUrl, notes })
      .returning();
    res.json(config);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/fetch-data", async (req: any, res) => {
  try {
    const parsed = fetchDataSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }
    const { clientId, dateFrom, dateTo } = parsed.data;

    const userId = req.user?.claims?.sub || req.user?.id || "admin-user";
    const oauth2Client = await getAuthenticatedClient(userId);
    if (!oauth2Client) {
      return res.status(401).json({ error: "Connexion Google requise", needsGoogleAuth: true });
    }

    const [config] = await db.select().from(analyticsConfigs).where(eq(analyticsConfigs.clientId, clientId));
    if (!config) {
      return res.status(404).json({ error: "Configuration analytics non trouvée pour ce client" });
    }

    if (!config.ga4PropertyId && !config.gscSiteUrl) {
      return res.status(400).json({ error: "Aucune source configurée. Veuillez configurer au moins un GA4 Property ID ou une URL Search Console." });
    }

    const service = new AnalyticsService(oauth2Client);
    let ga4Data = null;
    let gscData = null;
    const errors: string[] = [];

    if (config.ga4PropertyId) {
      try {
        ga4Data = await service.fetchGA4Data(config.ga4PropertyId, dateFrom, dateTo);
      } catch (err: any) {
        console.error("GA4 error:", err.message);
        errors.push(`GA4: ${err.message}`);
      }
    }

    if (config.gscSiteUrl) {
      try {
        gscData = await service.fetchSearchConsoleData(config.gscSiteUrl, dateFrom, dateTo);
      } catch (err: any) {
        console.error("GSC error:", err.message);
        errors.push(`Search Console: ${err.message}`);
      }
    }

    if (!ga4Data && !gscData) {
      return res.status(400).json({ 
        error: "Impossible de récupérer les données", 
        details: errors 
      });
    }

    const [snapshot] = await db.insert(analyticsSnapshots).values({
      clientId,
      dateFrom,
      dateTo,
      source: ga4Data && gscData ? 'ga4+gsc' : ga4Data ? 'ga4' : 'gsc',
      sessions: ga4Data?.metrics.sessions || null,
      users: ga4Data?.metrics.users || null,
      newUsers: ga4Data?.metrics.newUsers || null,
      pageviews: ga4Data?.metrics.pageviews || null,
      bounceRate: ga4Data?.metrics.bounceRate?.toFixed(2) || null,
      avgSessionDuration: ga4Data?.metrics.avgSessionDuration?.toFixed(2) || null,
      conversions: ga4Data?.metrics.conversions || null,
      totalClicks: gscData?.metrics.totalClicks || null,
      totalImpressions: gscData?.metrics.totalImpressions || null,
      avgCtr: gscData?.metrics.avgCtr?.toFixed(4) || null,
      avgPosition: gscData?.metrics.avgPosition?.toFixed(2) || null,
      topPages: ga4Data?.topPages || gscData?.topPages || null,
      topQueries: gscData?.topQueries || null,
      deviceBreakdown: ga4Data?.deviceBreakdown || null,
      countryBreakdown: ga4Data?.countryBreakdown || null,
      rawData: { ga4: ga4Data, gsc: gscData },
    }).returning();

    res.json({ snapshot, errors: errors.length > 0 ? errors : undefined });
  } catch (error: any) {
    console.error("Fetch data error:", error);
    if (error.message?.includes('invalid_grant') || error.message?.includes('Token has been expired')) {
      return res.status(401).json({ error: "Session Google expirée", needsGoogleAuth: true });
    }
    res.status(500).json({ error: error.message });
  }
});

router.get("/snapshots/:clientId", async (req, res) => {
  try {
    const clientId = parseInt(req.params.clientId);
    const snapshots = await db.select()
      .from(analyticsSnapshots)
      .where(eq(analyticsSnapshots.clientId, clientId))
      .orderBy(desc(analyticsSnapshots.createdAt))
      .limit(50);
    res.json(snapshots);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.get("/snapshot/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [snapshot] = await db.select().from(analyticsSnapshots).where(eq(analyticsSnapshots.id, id));
    if (!snapshot) return res.status(404).json({ error: "Snapshot introuvable" });
    res.json(snapshot);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete("/snapshot/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(analyticsSnapshots).where(eq(analyticsSnapshots.id, id));
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/analyze", async (req, res) => {
  try {
    const parsed = analyzeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }
    const { snapshotId, clientName } = parsed.data;

    const [snapshot] = await db.select().from(analyticsSnapshots).where(eq(analyticsSnapshots.id, snapshotId));
    if (!snapshot) return res.status(404).json({ error: "Snapshot introuvable" });

    const rawData = snapshot.rawData as any;
    const dataContext = {
      period: `${snapshot.dateFrom} à ${snapshot.dateTo}`,
      ga4: {
        sessions: snapshot.sessions,
        users: snapshot.users,
        newUsers: snapshot.newUsers,
        pageviews: snapshot.pageviews,
        bounceRate: snapshot.bounceRate,
        avgSessionDuration: snapshot.avgSessionDuration,
        conversions: snapshot.conversions,
        topPages: rawData?.ga4?.topPages || snapshot.topPages,
        deviceBreakdown: snapshot.deviceBreakdown,
        countryBreakdown: snapshot.countryBreakdown,
      },
      searchConsole: {
        totalClicks: snapshot.totalClicks,
        totalImpressions: snapshot.totalImpressions,
        avgCtr: snapshot.avgCtr,
        avgPosition: snapshot.avgPosition,
        topQueries: rawData?.gsc?.topQueries || snapshot.topQueries,
        topPages: rawData?.gsc?.topPages || null,
      },
    };

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `Tu es un expert SEO, UX/UI et analytics web. Tu analyses les données Google Analytics et Search Console pour fournir des préconisations actionnables, notamment des recommandations UI/UX basées sur le comportement utilisateur. Réponds en français. Structure ta réponse en JSON avec les champs suivants:
{
  "summary": "Résumé global de la situation (2-3 phrases)",
  "kpiAnalysis": [{ "kpi": "nom", "value": "valeur", "interpretation": "explication", "status": "good|warning|critical" }],
  "recommendations": [{ "priority": "haute|moyenne|basse", "category": "SEO|UX|Contenu|Technique|Conversion", "title": "titre court", "description": "description détaillée", "expectedImpact": "impact attendu" }],
  "uiUxRecommendations": [{ "priority": "haute|moyenne|basse", "area": "Navigation|Layout|Performance|Mobile|Accessibilité|Formulaires|CTA|Contenu visuel|Temps de chargement|Parcours utilisateur", "title": "titre court", "problem": "description du problème identifié via les données analytics", "solution": "solution UI/UX concrète et détaillée", "justification": "données analytics qui justifient cette recommandation (ex: taux de rebond élevé sur mobile)", "expectedImpact": "impact attendu sur les métriques" }],
  "opportunities": ["opportunité 1", "opportunité 2"],
  "risks": ["risque 1", "risque 2"]
}
IMPORTANT pour uiUxRecommendations: Croise OBLIGATOIREMENT les données Google Analytics (GA4) ET Google Search Console (GSC) pour tes recommandations UI/UX. Utilise les deux sources:

Données GA4 à exploiter:
- Taux de rebond élevé → problème de design, lisibilité, ou contenu inadapté à l'intention de recherche
- Faible durée de session → navigation confuse, contenu peu engageant, mauvaise hiérarchie visuelle
- Répartition par appareil (mobile/desktop/tablette) → priorité responsive, adaptation tactile, taille des boutons
- Pages les plus visitées → prioriser l'optimisation UX de ces pages spécifiques
- Nouveaux vs anciens utilisateurs → adapter l'onboarding et la découvrabilité

Données Search Console à exploiter:
- Faible CTR sur certaines requêtes → titres et meta descriptions peu attractifs, snippets mal optimisés, besoin de rich snippets ou données structurées
- Position moyenne élevée (>10) sur requêtes à fort volume → pages à restructurer pour améliorer la lisibilité et le maillage interne
- Top requêtes vs top pages → écart entre intention utilisateur et contenu affiché, adapter le layout et les CTA en conséquence
- Impressions fortes mais clics faibles → le titre/description ne donne pas envie de cliquer, revoir la proposition de valeur visible dans les SERP
- Requêtes à bonne position mais faible CTR → optimiser les balises title, meta description, et ajouter des éléments visuels (FAQ, tableaux, images)

Fournis au moins 4-6 recommandations UI/UX concrètes et actionnables, en citant les données précises (valeurs, requêtes, pages) qui justifient chaque recommandation.`
        },
        {
          role: "user",
          content: `Analyse les données analytics du site ${clientName || 'client'} pour la période ${dataContext.period}:\n\n${JSON.stringify(dataContext, null, 2)}\n\nFournis une analyse complète avec préconisations.`
        }
      ],
      temperature: 0.7,
      response_format: { type: "json_object" },
    });

    const analysis = JSON.parse(completion.choices[0].message.content || "{}");

    await db.update(analyticsSnapshots)
      .set({
        aiAnalysis: analysis.summary,
        aiRecommendations: analysis,
      })
      .where(eq(analyticsSnapshots.id, snapshotId));

    res.json(analysis);
  } catch (error: any) {
    console.error("AI analysis error:", error);
    res.status(500).json({ error: error.message });
  }
});

router.post("/analyze-custom", async (req, res) => {
  try {
    const parsed = analyzeCustomSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }
    const { question, snapshotId, clientName } = parsed.data;

    const [snapshot] = await db.select().from(analyticsSnapshots).where(eq(analyticsSnapshots.id, snapshotId));
    if (!snapshot) return res.status(404).json({ error: "Snapshot introuvable" });

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "system",
          content: `Tu es un expert SEO et analytics web. Tu réponds aux questions sur les données analytics de manière précise et actionnable. Réponds en français.`
        },
        {
          role: "user",
          content: `Voici les données analytics du site ${clientName || 'client'} (${snapshot.dateFrom} à ${snapshot.dateTo}):\n\n${JSON.stringify(snapshot.rawData, null, 2)}\n\nQuestion: ${question}`
        }
      ],
      temperature: 0.7,
    });

    res.json({ answer: completion.choices[0].message.content });
  } catch (error: any) {
    console.error("Custom analysis error:", error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
