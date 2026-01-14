import { Router } from "express";
import { drvService } from "./services/drvService";

const router = Router();

router.get("/settings", async (req, res) => {
  try {
    const settings = await drvService.getSettings();
    res.json(settings || {});
  } catch (error) {
    console.error("Error fetching DRV settings:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des paramètres DRV" });
  }
});

router.put("/settings", async (req, res) => {
  try {
    const updated = await drvService.updateSettings(req.body);
    res.json(updated);
  } catch (error) {
    console.error("Error updating DRV settings:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour des paramètres DRV" });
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

router.get("/schedules", async (req, res) => {
  try {
    const year = new Date().getFullYear();
    const schedules = await drvService.getAllSchedules(year);
    res.json(schedules);
  } catch (error) {
    console.error("Error fetching DRV schedules:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des plannings DRV" });
  }
});

router.get("/schedules/:year", async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    if (isNaN(year)) {
      return res.status(400).json({ error: "Année invalide" });
    }
    const schedules = await drvService.getAllSchedules(year);
    res.json(schedules);
  } catch (error) {
    console.error("Error fetching DRV schedules:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des plannings DRV" });
  }
});

router.get("/schedules/:year/:month", async (req, res) => {
  try {
    const year = parseInt(req.params.year);
    const month = parseInt(req.params.month);
    if (isNaN(year) || isNaN(month)) {
      return res.status(400).json({ error: "Paramètres invalides" });
    }
    const schedules = await drvService.getScheduleForMonth(year, month);
    res.json(schedules);
  } catch (error) {
    console.error("Error fetching DRV schedules for month:", error);
    res.status(500).json({ error: "Erreur lors de la récupération des plannings DRV" });
  }
});

router.post("/run-now", async (req, res) => {
  try {
    const result = await drvService.generateMonthlyDrvTasks();
    res.json({ 
      success: true, 
      message: `${result.created} tâche(s) créée(s), ${result.skipped} ignorée(s)`,
      ...result 
    });
  } catch (error) {
    console.error("Error running DRV generation:", error);
    res.status(500).json({ error: "Erreur lors de la génération des tâches DRV" });
  }
});

router.post("/generate-tasks", async (req, res) => {
  try {
    const result = await drvService.generateMonthlyDrvTasks();
    res.json({ 
      success: true, 
      message: `${result.created} tâche(s) créée(s), ${result.skipped} ignorée(s)`,
      ...result 
    });
  } catch (error) {
    console.error("Error generating DRV tasks:", error);
    res.status(500).json({ error: "Erreur lors de la génération des tâches DRV" });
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
    console.error("Error checking DRV reminders:", error);
    res.status(500).json({ error: "Erreur lors de la vérification des rappels" });
  }
});

router.post("/schedules/:id/complete", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: "ID invalide" });
    }
    const updated = await drvService.markScheduleCompleted(id);
    res.json(updated);
  } catch (error) {
    console.error("Error completing DRV schedule:", error);
    res.status(500).json({ error: "Erreur lors de la mise à jour du statut" });
  }
});

router.post("/schedules/:id/cancel", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ error: "ID invalide" });
    }
    const updated = await drvService.cancelSchedule(id);
    res.json(updated);
  } catch (error) {
    console.error("Error cancelling DRV schedule:", error);
    res.status(500).json({ error: "Erreur lors de l'annulation" });
  }
});

export default router;
