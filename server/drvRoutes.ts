import { Router } from "express";
import { drvService } from "./services/drvService";

const router = Router();

// === SETTINGS (legacy, kept for backward compat) ===

router.get("/settings", async (req, res) => {
  try {
    const settings = await drvService.getSettings();
    res.json(settings || {});
  } catch (error) {
    console.error("Error fetching DRV settings:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des paramètres" });
  }
});

router.put("/settings", async (req, res) => {
  try {
    const updated = await drvService.updateSettings(req.body);
    res.json(updated);
  } catch (error) {
    console.error("Error updating DRV settings:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour des paramètres" });
  }
});

// === RDV CONFIGS (per subscription level) ===

router.get("/configs", async (req, res) => {
  try {
    const configs = await drvService.getRdvConfigs();
    res.json(configs);
  } catch (error) {
    console.error("Error fetching RDV configs:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des configurations" });
  }
});

router.put("/configs/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "ID invalide" });
    const updated = await drvService.updateRdvConfig(id, req.body);
    res.json(updated);
  } catch (error) {
    console.error("Error updating RDV config:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour de la configuration" });
  }
});

// === CLIENTS BY LEVEL ===

router.get("/clients/:level", async (req, res) => {
  try {
    const clients = await drvService.getClientsByLevel(req.params.level);
    res.json(clients);
  } catch (error) {
    console.error("Error fetching clients by level:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des clients" });
  }
});

router.get("/platinum-clients", async (req, res) => {
  try {
    const clients = await drvService.getPlatinumClients();
    res.json(clients);
  } catch (error) {
    console.error("Error fetching Platinum clients:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des clients Platinum" });
  }
});

// === SCHEDULES ===

router.get("/schedules", async (req, res) => {
  try {
    const year = parseInt(req.query.year as string) || new Date().getFullYear();
    const schedules = await drvService.getAllSchedules(year);
    res.json(schedules);
  } catch (error) {
    console.error("Error fetching RDV schedules:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des plannings" });
  }
});

router.get("/schedules/:year", async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    if (isNaN(year)) return res.status(400).json({ error: "Année invalide" });
    const schedules = await drvService.getAllSchedules(year);
    res.json(schedules);
  } catch (error) {
    console.error("Error fetching RDV schedules:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des plannings" });
  }
});

router.get("/schedules/:year/:month", async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    const month = parseInt(req.params.month);
    if (isNaN(year) || isNaN(month)) return res.status(400).json({ error: "Paramètres invalides" });
    const schedules = await drvService.getScheduleForMonth(year, month);
    res.json(schedules);
  } catch (error) {
    console.error("Error fetching RDV schedules for month:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des plannings" });
  }
});

// === ACTIONS ===

router.post("/run-now", async (req, res) => {
  try {
    const result = await drvService.generateAllRdvTasks();
    res.json({
      success: true,
      message: `${result.created} tâche(s) créée(s), ${result.skipped} ignorée(s)`,
      ...result
    });
  } catch (error) {
    console.error("Error running RDV generation:", error);
    res.status(500).json({ error: "Erreur lors de la génération des tâches" });
  }
});

router.post("/generate-tasks", async (req, res) => {
  try {
    const result = await drvService.generateAllRdvTasks();
    res.json({
      success: true,
      message: `${result.created} tâche(s) créée(s), ${result.skipped} ignorée(s)`,
      ...result
    });
  } catch (error) {
    console.error("Error generating RDV tasks:", error);
    res.status(500).json({ error: "Erreur lors de la génération des tâches" });
  }
});

router.post("/check-reminders", async (req, res) => {
  try {
    const result = await drvService.checkAndSendReminders();
    res.json({
      success: true,
      message: `${result.sent} rappel(s) envoyé(s)`,
      ...result
    });
  } catch (error) {
    console.error("Error checking RDV reminders:", error);
    res.status(500).json({ error: "Erreur lors de la vérification des rappels" });
  }
});

router.post("/schedules/:id/complete", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "ID invalide" });
    const updated = await drvService.markScheduleCompleted(id);
    res.json(updated);
  } catch (error) {
    console.error("Error completing RDV schedule:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour du statut" });
  }
});

router.post("/schedules/:id/cancel", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "ID invalide" });
    const updated = await drvService.cancelSchedule(id);
    res.json(updated);
  } catch (error) {
    console.error("Error cancelling RDV schedule:", error);
    res.status(500).json({ error: "Erreur lors de l'annulation" });
  }
});

export default router;
