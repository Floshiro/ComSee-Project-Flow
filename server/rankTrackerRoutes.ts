import { Router } from "express";
import { rankTrackerService } from "./rankTrackerService";

const router = Router();

// Liste tous les trackers (optionnel: ?clientId=X)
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

// Créer un tracker
router.post("/", async (req, res) => {
  try {
    const { keyword, targetDomain, clientId, country, language, notes } = req.body;
    if (!keyword || !targetDomain) {
      return res.status(400).json({ error: "keyword et targetDomain sont requis" });
    }
    const tracker = await rankTrackerService.createTracker({
      keyword,
      targetDomain,
      clientId: clientId ? parseInt(clientId) : undefined,
      country: country || "fr",
      language: language || "fr",
      notes,
    });
    res.status(201).json(tracker);
  } catch (error) {
    console.error("Error creating tracker:", error);
    res.status(500).json({ error: "Erreur lors de la création du tracker" });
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

// Vérifier la position d'un tracker spécifique
router.post("/:id/check", async (req, res) => {
  try {
    const apiKey = process.env.SERPER_API_KEY;
    if (!apiKey) {
      return res.status(400).json({
        error: "SERPER_API_KEY non configurée",
        setup: "Ajoutez votre clé API Serper dans les secrets (serper.dev)"
      });
    }
    const id = parseInt(req.params.id);
    const result = await rankTrackerService.checkPosition(id);
    res.json(result);
  } catch (error: any) {
    console.error("Error checking position:", error);
    res.status(500).json({ error: error.message || "Erreur lors de la vérification" });
  }
});

// Vérifier tous les trackers actifs
router.post("/check-all", async (req, res) => {
  try {
    const apiKey = process.env.SERPER_API_KEY;
    if (!apiKey) {
      return res.status(400).json({
        error: "SERPER_API_KEY non configurée",
        setup: "Ajoutez votre clé API Serper dans les secrets (serper.dev)"
      });
    }
    const result = await rankTrackerService.checkAllTrackers();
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
    const limit = parseInt(req.query.limit as string) || 30;
    const history = await rankTrackerService.getTrackerHistory(id, limit);
    res.json(history);
  } catch (error) {
    console.error("Error fetching history:", error);
    res.status(500).json({ error: "Erreur lors de la récupération de l'historique" });
  }
});

// Vérifier si la clé API est configurée
router.get("/status", async (req, res) => {
  const hasApiKey = !!process.env.SERPER_API_KEY;
  res.json({ configured: hasApiKey });
});

export default router;
