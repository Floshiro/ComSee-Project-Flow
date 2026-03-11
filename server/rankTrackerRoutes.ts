import { Router } from "express";
import { rankTrackerService } from "./rankTrackerService";
import { db } from "./db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import { google } from "googleapis";
import { decryptToken } from "./encryption";

const router = Router();

function createOAuth2Client() {
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || "http://localhost:5000/api/google/callback";
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    redirectUri
  );
}

async function getAuthenticatedClient(userId: string) {
  const [user] = await db.select().from(users).where(eq(users.id, userId));
  if (!user?.googleAccessToken || !user?.googleRefreshToken) return null;

  try {
    const accessToken = decryptToken(user.googleAccessToken);
    const refreshToken = decryptToken(user.googleRefreshToken);
    if (!accessToken || !refreshToken) return null;

    const oauth2Client = createOAuth2Client();
    oauth2Client.setCredentials({ access_token: accessToken, refresh_token: refreshToken });
    return oauth2Client;
  } catch {
    return null;
  }
}

// Statut de l'intégration GSC
router.get("/status", async (req: any, res) => {
  try {
    const userId = req.user?.claims?.sub || req.user?.id || "admin-user";
    const client = await getAuthenticatedClient(userId);
    const sites = await rankTrackerService.getAvailableSites();
    res.json({ connected: !!client, sites });
  } catch {
    res.json({ connected: false, sites: [] });
  }
});

// Liste tous les trackers
router.get("/", async (req, res) => {
  try {
    const clientId = req.query.clientId ? parseInt(req.query.clientId as string) : undefined;
    const trackers = await rankTrackerService.getAllTrackers(clientId);
    res.json(trackers);
  } catch (error) {
    console.error("Error fetching trackers:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des trackers" });
  }
});

// Créer un tracker (1 mot-clé)
router.post("/", async (req, res) => {
  try {
    const { keyword, clientId, gscSiteUrl, notes } = req.body;
    if (!keyword) return res.status(400).json({ error: "keyword est requis" });
    const tracker = await rankTrackerService.createTracker({
      keyword,
      clientId: clientId ? parseInt(clientId) : undefined,
      gscSiteUrl,
      notes,
    });
    res.status(201).json(tracker);
  } catch (error) {
    console.error("Error creating tracker:", error);
    res.status(500).json({ error: "Erreur lors de la création" });
  }
});

// Import en masse (liste de mots-clés séparés par retour à la ligne)
router.post("/bulk", async (req, res) => {
  try {
    const { keywords, clientId, gscSiteUrl, notes } = req.body;
    if (!keywords || !Array.isArray(keywords) || keywords.length === 0) {
      return res.status(400).json({ error: "keywords (array) est requis" });
    }

    const uniqueKeywords = [...new Set(keywords.map((k: string) => k.trim()).filter(Boolean))];
    const inserted = await rankTrackerService.createBulkTrackers(
      uniqueKeywords,
      clientId ? parseInt(clientId) : undefined,
      gscSiteUrl,
      notes
    );
    res.status(201).json({ count: inserted.length, trackers: inserted });
  } catch (error) {
    console.error("Error bulk creating trackers:", error);
    res.status(500).json({ error: "Erreur lors de l'import" });
  }
});

// Mettre à jour un tracker
router.patch("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const updated = await rankTrackerService.updateTracker(id, req.body);
    res.json(updated);
  } catch (error) {
    console.error("Error updating tracker:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour" });
  }
});

// Supprimer un tracker
router.delete("/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await rankTrackerService.deleteTracker(id);
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting tracker:", error);
    res.status(500).json({ error: "Erreur lors de la suppression" });
  }
});

// Supprimer plusieurs trackers
router.post("/delete-bulk", async (req, res) => {
  try {
    const { ids } = req.body;
    if (!Array.isArray(ids)) return res.status(400).json({ error: "ids (array) requis" });
    await rankTrackerService.deleteMultipleTrackers(ids);
    res.json({ success: true, deleted: ids.length });
  } catch (error) {
    console.error("Error bulk deleting trackers:", error);
    res.status(500).json({ error: "Erreur lors de la suppression" });
  }
});

// Vérifier la position d'un tracker spécifique via GSC
router.post("/:id/check", async (req: any, res) => {
  try {
    const userId = req.user?.claims?.sub || req.user?.id || "admin-user";
    const oauth2Client = await getAuthenticatedClient(userId);
    if (!oauth2Client) {
      return res.status(401).json({
        error: "Google Search Console non connecté",
        setup: "Connectez votre compte Google dans Analytics Intelligence"
      });
    }
    const id = parseInt(req.params.id);
    const result = await rankTrackerService.checkOneTracker(oauth2Client, id);
    res.json(result);
  } catch (error: any) {
    console.error("Error checking position:", error);
    res.status(500).json({ error: error.message || "Erreur lors de la vérification" });
  }
});

// Vérifier TOUS les trackers actifs (groupé par site = très efficace)
router.post("/check-all", async (req: any, res) => {
  try {
    const userId = req.user?.claims?.sub || req.user?.id || "admin-user";
    const oauth2Client = await getAuthenticatedClient(userId);
    if (!oauth2Client) {
      return res.status(401).json({
        error: "Google Search Console non connecté",
        setup: "Connectez votre compte Google dans Analytics Intelligence"
      });
    }
    const result = await rankTrackerService.checkAllTrackers(oauth2Client);
    res.json({ success: true, ...result });
  } catch (error: any) {
    console.error("Error checking all trackers:", error);
    res.status(500).json({ error: error.message || "Erreur lors de la vérification" });
  }
});

// Historique d'un tracker
router.get("/:id/history", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const limit = parseInt(req.query.limit as string) || 60;
    const history = await rankTrackerService.getTrackerHistory(id, limit);
    res.json(history);
  } catch (error) {
    console.error("Error fetching history:", error);
    res.status(500).json({ error: "Erreur lors de la récupération de l'historique" });
  }
});

export default router;
