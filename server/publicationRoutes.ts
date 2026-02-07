import { Router } from "express";
import { db } from "./db";
import { eq, and, desc, sql, gte, lte, isNull, not, or, ilike, isNotNull } from "drizzle-orm";
import * as schema from "@shared/schema";
import { 
  publications, 
  publicationAlerts,
  publicationNotificationConfigs,
  publicationNotificationLogs,
  emailIntegrationConfigs,
  clients,
  projects,
  users,
  products,
  clientProducts,
  insertPublicationSchema,
  insertPublicationNotificationConfigSchema,
  PUBLICATION_STATUS_TRANSITIONS,
  PUBLICATION_STATUSES,
  PUBLICATION_STATUS_LABELS,
  type Publication,
  type PublicationStatusHistory,
  type PublicationWithDetails
} from "@shared/schema";
import { z } from "zod";
import { sendPublicationNotifications } from "./publicationNotificationService";
import { decryptPassword } from "./encryption";
import { sendPublicationToMakeWebhook } from "./webhookService";

const router = Router();

// Helper: Check if status transition is valid
function isValidTransition(currentStatus: string, newStatus: string): boolean {
  const allowed = PUBLICATION_STATUS_TRANSITIONS[currentStatus] || [];
  return allowed.includes(newStatus);
}

// Helper: Calculate if publication is late (takes into account heureDebut and duree)
function calculateRetard(
  dateEcheance: Date | null, 
  statut: string, 
  heureDebut?: string | null, 
  duree?: number | null
): boolean {
  if (!dateEcheance) return false;
  if (statut === "PUBLIE_INFO") return false;
  
  const echeance = new Date(dateEcheance);
  
  // If heureDebut is provided, set the time on the echeance date
  if (heureDebut) {
    const [hours, minutes] = heureDebut.split(':').map(Number);
    if (!isNaN(hours) && !isNaN(minutes)) {
      echeance.setHours(hours, minutes, 0, 0);
    }
  }
  
  // Add duration in minutes if provided
  if (duree && duree > 0) {
    echeance.setTime(echeance.getTime() + duree * 60 * 1000);
  }
  
  return new Date() > echeance;
}

// Helper: Determine blocker based on status
function determineBlocker(statut: string): "agence" | "client" | "none" {
  const clientBlockedStatuses = ["IDEES_ENVOYEES", "PLANNING_ENVOYE"];
  const agencyBlockedStatuses = ["VERIFICATION_IDEES", "VERIFICATIONS_PUBLICATIONS"];
  
  if (clientBlockedStatuses.includes(statut)) return "client";
  if (agencyBlockedStatuses.includes(statut)) return "agence";
  return "none";
}

// GET /api/publications/clients-with-cm-products - Get clients with CM or advertising products OR Pack Wedoor publications
router.get("/clients-with-cm-products", async (req, res) => {
  try {
    // Set to collect unique client IDs
    const allClientIds = new Set<number>();
    
    // 1. Find products that start with "CM" or "Publicité" or contain "publication" or "Pack Wedoor" (case insensitive)
    const cmProducts = await db.select().from(products).where(
      or(
        ilike(products.name, 'CM%'),
        ilike(products.name, 'Publicité%'),
        ilike(products.name, 'Publicite%'),
        ilike(products.name, '%publication%'),
        ilike(products.name, '%wedoor%')
      )
    );
    
    if (cmProducts.length > 0) {
      // Get client IDs that have these products
      const productIds = cmProducts.map(p => p.id);
      const clientProductLinks = await db.select().from(clientProducts).where(
        sql`${clientProducts.productId} IN (${sql.join(productIds.map(id => sql`${id}`), sql`, `)})`
      );
      
      clientProductLinks.forEach(cp => allClientIds.add(cp.clientId));
    }
    
    // 2. Get client IDs from publications with Pack Wedoor
    const packWedoorPubs = await db.select({ clientId: publications.clientId })
      .from(publications)
      .where(eq(publications.packWedoor, true));
    
    packWedoorPubs.forEach(pub => {
      if (pub.clientId) allClientIds.add(pub.clientId);
    });
    
    if (allClientIds.size === 0) {
      return res.json([]);
    }
    
    // Get the clients (no duplicates thanks to Set)
    const uniqueClientIdsArray = Array.from(allClientIds);
    const eligibleClients = await db.select().from(clients).where(
      sql`${clients.id} IN (${sql.join(uniqueClientIdsArray.map(id => sql`${id}`), sql`, `)})`
    );
    
    res.json(eligibleClients);
  } catch (error) {
    console.error("Error fetching clients with CM products:", error);
    res.status(500).json({ error: "Failed to fetch clients" });
  }
});

// GET /api/publications - List all publications with filters
router.get("/", async (req, res) => {
  try {
    const { clientId, projectId, month, year, statut, responsableAgenceId, retard, bloquePar } = req.query;
    
    let query = db.select().from(publications);
    const conditions: any[] = [];
    
    if (clientId) conditions.push(eq(publications.clientId, parseInt(clientId as string)));
    if (projectId) conditions.push(eq(publications.projectId, parseInt(projectId as string)));
    if (month) conditions.push(eq(publications.periodMonth, parseInt(month as string)));
    if (year) conditions.push(eq(publications.periodYear, parseInt(year as string)));
    if (statut) conditions.push(eq(publications.statut, statut as string));
    if (responsableAgenceId) conditions.push(eq(publications.responsableAgenceId, responsableAgenceId as string));
    if (retard === "true") conditions.push(eq(publications.retard, true));
    if (bloquePar && bloquePar !== "all") conditions.push(eq(publications.bloquePar, bloquePar as string));
    
    const result = conditions.length > 0
      ? await db.select().from(publications).where(and(...conditions)).orderBy(desc(publications.createdAt))
      : await db.select().from(publications).orderBy(desc(publications.createdAt));
    
    // Enrich with client and project info
    const enrichedResults: PublicationWithDetails[] = await Promise.all(
      result.map(async (pub) => {
        const [client] = pub.clientId ? await db.select().from(clients).where(eq(clients.id, pub.clientId)) : [null];
        const [project] = pub.projectId ? await db.select().from(projects).where(eq(projects.id, pub.projectId)) : [null];
        const [respAgence] = pub.responsableAgenceId ? await db.select().from(users).where(eq(users.id, pub.responsableAgenceId)) : [null];
        const [respClient] = pub.responsableClientId ? await db.select().from(users).where(eq(users.id, pub.responsableClientId)) : [null];
        const alerts = await db.select().from(publicationAlerts).where(eq(publicationAlerts.publicationId, pub.id));
        
        return {
          ...pub,
          client: client || undefined,
          project: project || undefined,
          responsableAgence: respAgence || undefined,
          responsableClient: respClient || undefined,
          alerts: alerts || []
        };
      })
    );
    
    res.json(enrichedResults);
  } catch (error: any) {
    console.error("Error fetching publications:", error);
    res.status(500).json({ message: "Erreur lors de la récupération des publications", error: error.message });
  }
});

// GET /api/publications/:id - Get single publication
router.get("/:id", async (req, res, next) => {
  // Skip if id is not a number (let other routes handle it)
  if (isNaN(parseInt(req.params.id))) {
    return next();
  }
  try {
    const { id } = req.params;
    const [pub] = await db.select().from(publications).where(eq(publications.id, parseInt(id)));
    
    if (!pub) {
      return res.status(404).json({ message: "Publication non trouvée" });
    }
    
    const [client] = pub.clientId ? await db.select().from(clients).where(eq(clients.id, pub.clientId)) : [null];
    const [project] = pub.projectId ? await db.select().from(projects).where(eq(projects.id, pub.projectId)) : [null];
    const alerts = await db.select().from(publicationAlerts).where(eq(publicationAlerts.publicationId, pub.id));
    
    res.json({
      ...pub,
      client: client || undefined,
      project: project || undefined,
      alerts
    });
  } catch (error: any) {
    console.error("Error fetching publication:", error);
    res.status(500).json({ message: "Erreur lors de la récupération de la publication", error: error.message });
  }
});

// POST /api/publications - Create new publication
router.post("/", async (req, res) => {
  try {
    const validatedData = insertPublicationSchema.parse(req.body);
    const userId = (req as any).session?.userId || "system";
    
    const initialStatus = "IDEES_A_FAIRE";
    
    const initialHistory: PublicationStatusHistory[] = [{
      status: initialStatus,
      changedBy: userId,
      changedAt: new Date().toISOString(),
      note: "Création de la publication"
    }];
    
    const bloquePar = determineBlocker(initialStatus);
    const retard = calculateRetard(
      validatedData.dateEcheance || null, 
      initialStatus,
      validatedData.heureDebut,
      validatedData.duree
    );
    
    const [newPub] = await db.insert(publications).values({
      ...validatedData,
      statut: "IDEES_A_FAIRE",
      historiqueStatuts: initialHistory,
      bloquePar,
      retard,
      dateDerniereAction: new Date()
    }).returning();
    
    void sendPublicationToMakeWebhook(newPub.id, 'created');
    
    res.status(201).json(newPub);
  } catch (error: any) {
    console.error("Error creating publication:", error);
    if (error.name === "ZodError") {
      return res.status(400).json({ message: "Données invalides", errors: error.errors });
    }
    res.status(500).json({ message: "Erreur lors de la création de la publication", error: error.message });
  }
});

// PATCH /api/publications/:id - Update publication
router.patch("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [existing] = await db.select().from(publications).where(eq(publications.id, parseInt(id)));
    
    if (!existing) {
      return res.status(404).json({ message: "Publication non trouvée" });
    }
    
    const updateData = { ...req.body, updatedAt: new Date() };
    
    // Convert dateEcheance string to Date object if present
    if (updateData.dateEcheance && typeof updateData.dateEcheance === 'string') {
      updateData.dateEcheance = new Date(updateData.dateEcheance);
    }
    
    // Recalculate retard if dateEcheance, heureDebut, duree or statut changed
    if (updateData.dateEcheance || updateData.statut || updateData.heureDebut !== undefined || updateData.duree !== undefined) {
      updateData.retard = calculateRetard(
        updateData.dateEcheance || existing.dateEcheance,
        updateData.statut || existing.statut,
        updateData.heureDebut !== undefined ? updateData.heureDebut : existing.heureDebut,
        updateData.duree !== undefined ? updateData.duree : existing.duree
      );
    }
    
    // Track if status is changing
    const statusChanged = updateData.statut && updateData.statut !== existing.statut;
    const newStatut = updateData.statut;
    
    const [updated] = await db.update(publications)
      .set(updateData)
      .where(eq(publications.id, parseInt(id)))
      .returning();
    
    // Send notifications if status changed (async, completely detached from response)
    if (statusChanged && newStatut) {
      void (async () => {
        try {
          await sendPublicationNotifications(parseInt(id), newStatut);
        } catch (err) {
          console.error("[Publication Notification] Error sending notifications:", err);
        }
      })();
    }
    
    void sendPublicationToMakeWebhook(parseInt(id), 'updated');
    
    res.json(updated);
  } catch (error: any) {
    console.error("Error updating publication:", error);
    res.status(500).json({ message: "Erreur lors de la mise à jour de la publication", error: error.message });
  }
});

// PATCH /api/publications/:id/status - Update publication status (with workflow validation)
router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { newStatus, note } = req.body;
    const userId = (req as any).session?.userId || "system";
    
    if (!newStatus || !PUBLICATION_STATUSES.includes(newStatus)) {
      return res.status(400).json({ message: "Statut invalide" });
    }
    
    const [existing] = await db.select().from(publications).where(eq(publications.id, parseInt(id)));
    
    if (!existing) {
      return res.status(404).json({ message: "Publication non trouvée" });
    }
    
    // Build new history entry
    const currentHistory = (existing.historiqueStatuts as PublicationStatusHistory[]) || [];
    const newHistoryEntry: PublicationStatusHistory = {
      status: newStatus,
      changedBy: userId,
      changedAt: new Date().toISOString(),
      note: note || undefined
    };
    
    const bloquePar = determineBlocker(newStatus);
    const retard = calculateRetard(existing.dateEcheance, newStatus, existing.heureDebut, existing.duree);
    
    const [updated] = await db.update(publications)
      .set({
        statut: newStatus,
        historiqueStatuts: [...currentHistory, newHistoryEntry],
        bloquePar,
        retard,
        dateDerniereAction: new Date(),
        updatedAt: new Date()
      })
      .where(eq(publications.id, parseInt(id)))
      .returning();
    
    // Si le statut passe à VALIDER, dupliquer pour le mois suivant
    // Inclut les publications Pack Wedoor
    let duplicated = null;
    if (newStatus === "VALIDER") {
      // Calculer le mois suivant
      let nextMonth = existing.periodMonth + 1;
      let nextYear = existing.periodYear;
      if (nextMonth > 12) {
        nextMonth = 1;
        nextYear += 1;
      }
      
      // Créer la copie pour le mois suivant avec statut initial
      const [newPub] = await db.insert(publications).values({
        clientId: existing.clientId,
        projectId: existing.projectId,
        periodMonth: nextMonth,
        periodYear: nextYear,
        canal: existing.canal,
        volumePrevu: existing.volumePrevu,
        volumeValide: 0,
        volumePublie: 0,
        responsableAgenceId: existing.responsableAgenceId,
        responsableClientId: existing.responsableClientId,
        statut: "IDEES_A_FAIRE",
        dateEcheance: null,
        bloquePar: "none",
        retard: false,
        historiqueStatuts: [],
        notes: existing.notes,
        nb: existing.nb,
        boost: existing.boost,
        checkI: existing.checkI,
        checkF: existing.checkF,
        checkG: existing.checkG,
        checkL: existing.checkL,
        packWedoor: existing.packWedoor // Conserver le flag Pack Wedoor
      }).returning();
      
      duplicated = newPub;
    }
    
    // Send notifications for the new status (async, completely detached from response)
    void (async () => {
      try {
        await sendPublicationNotifications(parseInt(id), newStatus);
      } catch (err) {
        console.error("[Publication Notification] Error sending notifications:", err);
      }
    })();
    
    void sendPublicationToMakeWebhook(parseInt(id), 'updated');
    if (duplicated) {
      void sendPublicationToMakeWebhook(duplicated.id, 'created');
    }
    
    res.json({ updated, duplicated });
  } catch (error: any) {
    console.error("Error updating publication status:", error);
    res.status(500).json({ message: "Erreur lors du changement de statut", error: error.message });
  }
});

// DELETE /api/publications/:id - Delete publication
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    // Delete related alerts first
    await db.delete(publicationAlerts).where(eq(publicationAlerts.publicationId, parseInt(id)));
    
    const [deleted] = await db.delete(publications)
      .where(eq(publications.id, parseInt(id)))
      .returning();
    
    if (!deleted) {
      return res.status(404).json({ message: "Publication non trouvée" });
    }
    
    void sendPublicationToMakeWebhook(deleted.id, 'deleted');
    
    res.json({ message: "Publication supprimée", id: deleted.id });
  } catch (error: any) {
    console.error("Error deleting publication:", error);
    res.status(500).json({ message: "Erreur lors de la suppression", error: error.message });
  }
});

// GET /api/publications/alerts/all - Get all unread alerts
router.get("/alerts/all", async (req, res) => {
  try {
    const alerts = await db.select().from(publicationAlerts)
      .where(eq(publicationAlerts.isRead, false))
      .orderBy(desc(publicationAlerts.createdAt));
    
    res.json(alerts);
  } catch (error: any) {
    console.error("Error fetching alerts:", error);
    res.status(500).json({ message: "Erreur lors de la récupération des alertes", error: error.message });
  }
});

// POST /api/publications/alerts/generate - Generate/refresh alerts
router.post("/alerts/generate", async (req, res) => {
  try {
    const now = new Date();
    const allPubs = await db.select().from(publications)
      .where(not(eq(publications.statut, "PUBLIE_INFO")));
    
    const generatedAlerts: any[] = [];
    
    for (const pub of allPubs) {
      // Check for late publications using the same logic as calculateRetard
      const isLate = calculateRetard(pub.dateEcheance, pub.statut, pub.heureDebut, pub.duree);
      if (isLate && !pub.retard) {
        // Update retard flag
        await db.update(publications).set({ retard: true }).where(eq(publications.id, pub.id));
        
        // Create alert
        const [alert] = await db.insert(publicationAlerts).values({
          publicationId: pub.id,
          type: "en_retard",
          message: `Publication #${pub.id} en retard (échéance: ${new Date(pub.dateEcheance!).toLocaleDateString("fr-FR")}${pub.heureDebut ? ` à ${pub.heureDebut}` : ''})`
        }).returning();
        generatedAlerts.push(alert);
      }
      
      // Check for ideas not received (J-10)
      if (pub.statut === "IDEES_A_FOURNIR_CLIENT" && pub.dateEcheance) {
        const daysUntilDue = Math.ceil((new Date(pub.dateEcheance).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        if (daysUntilDue <= 10 && daysUntilDue > 0) {
          const existingAlert = await db.select().from(publicationAlerts)
            .where(and(
              eq(publicationAlerts.publicationId, pub.id),
              eq(publicationAlerts.type, "idees_non_recues")
            ));
          
          if (existingAlert.length === 0) {
            const [alert] = await db.insert(publicationAlerts).values({
              publicationId: pub.id,
              type: "idees_non_recues",
              message: `Idées non reçues pour publication #${pub.id} - échéance dans ${daysUntilDue} jours`
            }).returning();
            generatedAlerts.push(alert);
          }
        }
      }
      
      // Check for client validation > 48h
      if (pub.statut === "PLANIFICATION_A_VALIDER_CLIENT") {
        const lastAction = pub.dateDerniereAction ? new Date(pub.dateDerniereAction) : null;
        if (lastAction) {
          const hoursSinceLastAction = (now.getTime() - lastAction.getTime()) / (1000 * 60 * 60);
          if (hoursSinceLastAction > 48) {
            const existingAlert = await db.select().from(publicationAlerts)
              .where(and(
                eq(publicationAlerts.publicationId, pub.id),
                eq(publicationAlerts.type, "validation_client_48h")
              ));
            
            if (existingAlert.length === 0) {
              const [alert] = await db.insert(publicationAlerts).values({
                publicationId: pub.id,
                type: "validation_client_48h",
                message: `Validation client en attente depuis plus de 48h pour publication #${pub.id}`
              }).returning();
              generatedAlerts.push(alert);
            }
          }
        }
      }
      
      // Check for not planned (J-3)
      if (pub.statut === "IDEES_RECUES" && pub.dateEcheance) {
        const daysUntilDue = Math.ceil((new Date(pub.dateEcheance).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        if (daysUntilDue <= 3 && daysUntilDue > 0) {
          const existingAlert = await db.select().from(publicationAlerts)
            .where(and(
              eq(publicationAlerts.publicationId, pub.id),
              eq(publicationAlerts.type, "non_planifie_j3")
            ));
          
          if (existingAlert.length === 0) {
            const [alert] = await db.insert(publicationAlerts).values({
              publicationId: pub.id,
              type: "non_planifie_j3",
              message: `Publication #${pub.id} non planifiée à J-3 de l'échéance`
            }).returning();
            generatedAlerts.push(alert);
          }
        }
      }
    }
    
    res.json({ message: "Alertes générées", count: generatedAlerts.length, alerts: generatedAlerts });
  } catch (error: any) {
    console.error("Error generating alerts:", error);
    res.status(500).json({ message: "Erreur lors de la génération des alertes", error: error.message });
  }
});

// PATCH /api/publications/alerts/:id/read - Mark alert as read
router.patch("/alerts/:id/read", async (req, res) => {
  try {
    const { id } = req.params;
    const [updated] = await db.update(publicationAlerts)
      .set({ isRead: true })
      .where(eq(publicationAlerts.id, parseInt(id)))
      .returning();
    
    if (!updated) {
      return res.status(404).json({ message: "Alerte non trouvée" });
    }
    
    res.json(updated);
  } catch (error: any) {
    console.error("Error marking alert as read:", error);
    res.status(500).json({ message: "Erreur", error: error.message });
  }
});

// GET /api/publications/kpis - Get KPIs
router.get("/kpis/stats", async (req, res) => {
  try {
    const { year, month } = req.query;
    
    let conditions: any[] = [];
    if (year) conditions.push(eq(publications.periodYear, parseInt(year as string)));
    if (month) conditions.push(eq(publications.periodMonth, parseInt(month as string)));
    
    const allPubs = conditions.length > 0
      ? await db.select().from(publications).where(and(...conditions))
      : await db.select().from(publications);
    
    // Calculate KPIs
    const totalPublications = allPubs.length;
    const publishedOnTime = allPubs.filter(p => p.statut === "PUBLIE_INFO" && !p.retard).length;
    const blockedByClient = allPubs.filter(p => p.bloquePar === "client").length;
    const blockedByAgency = allPubs.filter(p => p.bloquePar === "agence").length;
    const inRetard = allPubs.filter(p => p.retard).length;
    
    // Average validation time (from PLANIFICATION_A_VALIDER_CLIENT to VALIDE_PRET_PRODUCTION)
    let totalValidationTime = 0;
    let validationCount = 0;
    
    for (const pub of allPubs) {
      const history = (pub.historiqueStatuts as PublicationStatusHistory[]) || [];
      const pendingValidation = history.find(h => h.status === "PLANIFICATION_A_VALIDER_CLIENT");
      const validated = history.find(h => h.status === "VALIDE_PRET_PRODUCTION");
      
      if (pendingValidation && validated) {
        const timeDiff = new Date(validated.changedAt).getTime() - new Date(pendingValidation.changedAt).getTime();
        totalValidationTime += timeDiff / (1000 * 60 * 60); // hours
        validationCount++;
      }
    }
    
    const avgValidationTimeHours = validationCount > 0 ? Math.round(totalValidationTime / validationCount) : 0;
    
    // Per-client stats
    const clientStats: Record<number, { count: number; retard: number; blockedBy: string }> = {};
    for (const pub of allPubs) {
      if (!clientStats[pub.clientId]) {
        clientStats[pub.clientId] = { count: 0, retard: 0, blockedBy: "none" };
      }
      clientStats[pub.clientId].count++;
      if (pub.retard) clientStats[pub.clientId].retard++;
    }
    
    res.json({
      totalPublications,
      publishedOnTime,
      onTimePercentage: totalPublications > 0 ? Math.round((publishedOnTime / totalPublications) * 100) : 0,
      blockedByClient,
      blockedByAgency,
      inRetard,
      avgValidationTimeHours,
      clientStats
    });
  } catch (error: any) {
    console.error("Error fetching KPIs:", error);
    res.status(500).json({ message: "Erreur lors du calcul des KPIs", error: error.message });
  }
});

// ============================================
// Publication Notification Config Routes
// ============================================

// GET /api/publications/notification-configs - Get all notification configs
router.get("/notification-configs", async (req, res) => {
  try {
    const configs = await db
      .select()
      .from(publicationNotificationConfigs)
      .orderBy(desc(publicationNotificationConfigs.createdAt));
    
    res.json(configs);
  } catch (error: any) {
    console.error("Error fetching notification configs:", error);
    res.status(500).json({ message: "Erreur lors de la récupération des configurations", error: error.message });
  }
});

// GET /api/publications/notification-configs/:id - Get single config
router.get("/notification-configs/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const [config] = await db
      .select()
      .from(publicationNotificationConfigs)
      .where(eq(publicationNotificationConfigs.id, parseInt(id)));
    
    if (!config) {
      return res.status(404).json({ message: "Configuration non trouvée" });
    }
    
    res.json(config);
  } catch (error: any) {
    console.error("Error fetching notification config:", error);
    res.status(500).json({ message: "Erreur", error: error.message });
  }
});

// POST /api/publications/notification-configs - Create new config
router.post("/notification-configs", async (req, res) => {
  try {
    const validatedData = insertPublicationNotificationConfigSchema.parse(req.body);
    
    const [newConfig] = await db
      .insert(publicationNotificationConfigs)
      .values(validatedData)
      .returning();
    
    res.status(201).json(newConfig);
  } catch (error: any) {
    console.error("Error creating notification config:", error);
    if (error.name === "ZodError") {
      return res.status(400).json({ message: "Données invalides", errors: error.errors });
    }
    res.status(500).json({ message: "Erreur lors de la création", error: error.message });
  }
});

// PATCH /api/publications/notification-configs/:id - Update config
router.patch("/notification-configs/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    const [existing] = await db
      .select()
      .from(publicationNotificationConfigs)
      .where(eq(publicationNotificationConfigs.id, parseInt(id)));
    
    if (!existing) {
      return res.status(404).json({ message: "Configuration non trouvée" });
    }
    
    const [updated] = await db
      .update(publicationNotificationConfigs)
      .set({ ...req.body, updatedAt: new Date() })
      .where(eq(publicationNotificationConfigs.id, parseInt(id)))
      .returning();
    
    res.json(updated);
  } catch (error: any) {
    console.error("Error updating notification config:", error);
    res.status(500).json({ message: "Erreur lors de la mise à jour", error: error.message });
  }
});

// DELETE /api/publications/notification-configs/:id - Delete config
router.delete("/notification-configs/:id", async (req, res) => {
  try {
    const { id } = req.params;
    
    const [deleted] = await db
      .delete(publicationNotificationConfigs)
      .where(eq(publicationNotificationConfigs.id, parseInt(id)))
      .returning();
    
    if (!deleted) {
      return res.status(404).json({ message: "Configuration non trouvée" });
    }
    
    res.json({ message: "Configuration supprimée", deleted });
  } catch (error: any) {
    console.error("Error deleting notification config:", error);
    res.status(500).json({ message: "Erreur lors de la suppression", error: error.message });
  }
});

// GET /api/publications/notification-logs - Get notification logs
router.get("/notification-logs", async (req, res) => {
  try {
    const { publicationId, configId, limit = "50" } = req.query;
    
    let query = db.select().from(publicationNotificationLogs);
    
    const conditions = [];
    if (publicationId) {
      conditions.push(eq(publicationNotificationLogs.publicationId, parseInt(publicationId as string)));
    }
    if (configId) {
      conditions.push(eq(publicationNotificationLogs.configId, parseInt(configId as string)));
    }
    
    const logs = conditions.length > 0
      ? await db
          .select()
          .from(publicationNotificationLogs)
          .where(and(...conditions))
          .orderBy(desc(publicationNotificationLogs.sentAt))
          .limit(parseInt(limit as string))
      : await db
          .select()
          .from(publicationNotificationLogs)
          .orderBy(desc(publicationNotificationLogs.sentAt))
          .limit(parseInt(limit as string));
    
    res.json(logs);
  } catch (error: any) {
    console.error("Error fetching notification logs:", error);
    res.status(500).json({ message: "Erreur", error: error.message });
  }
});

// GET /api/publications/available-statuses - Get available statuses for notification triggers
router.get("/available-statuses", async (req, res) => {
  try {
    const statuses = PUBLICATION_STATUSES.map(status => ({
      value: status,
      label: PUBLICATION_STATUS_LABELS[status] || status
    }));
    
    res.json(statuses);
  } catch (error: any) {
    console.error("Error fetching statuses:", error);
    res.status(500).json({ message: "Erreur", error: error.message });
  }
});

// POST /api/publications/notification-configs/:id/test - Test notification config
router.post("/notification-configs/:id/test", async (req, res) => {
  try {
    const { id } = req.params;
    
    const [config] = await db
      .select()
      .from(publicationNotificationConfigs)
      .where(eq(publicationNotificationConfigs.id, parseInt(id)));
    
    if (!config) {
      return res.status(404).json({ message: "Configuration non trouvée" });
    }
    
    const testData = {
      client_name: "Client Test",
      canal: "Meta",
      period: "Janvier 2026",
      status: PUBLICATION_STATUS_LABELS[config.triggerStatus] || config.triggerStatus,
      responsable: "Responsable Test",
      date: new Date().toLocaleDateString("fr-FR"),
      notes: "Notes de test"
    };
    
    const results: { email?: string; googleChat?: string } = {};
    
    // Import nodemailer for email sending
    const nodemailer = await import("nodemailer");
    
    if (config.emailEnabled && config.emailRecipients) {
      try {
        // Get SMTP config from SAV email settings
        const [emailConfig] = await db
          .select()
          .from(emailIntegrationConfigs)
          .where(
            and(
              eq(emailIntegrationConfigs.isActive, true),
              eq(emailIntegrationConfigs.imapEnabled, true),
              isNotNull(emailIntegrationConfigs.imapHost),
              isNotNull(emailIntegrationConfigs.imapUser),
              isNotNull(emailIntegrationConfigs.imapPassword)
            )
          )
          .limit(1);
        
        if (!emailConfig || !emailConfig.imapHost || !emailConfig.imapUser || !emailConfig.imapPassword) {
          results.email = "Échec: Configuration SMTP non trouvée. Configurez d'abord la réception email dans le SAV.";
        } else {
          // Decrypt password if encrypted
          let password = emailConfig.imapPassword;
          try {
            const parts = password.split(':');
            if (parts.length === 4 && parts[0].length > 20) {
              password = decryptPassword(password);
            }
          } catch (e) {
            console.warn(`[SMTP Test] Could not decrypt password, using raw value`);
          }
          
          // Convert IMAP host to SMTP host
          const smtpHost = emailConfig.imapHost.replace('imap.', 'smtp.');
          
          // Replace variables in subject and body
          let subject = config.emailSubject || "[Test] Notification Publication";
          let body = config.emailBody || "Ceci est un test de notification.";
          
          for (const [key, value] of Object.entries(testData)) {
            const regex = new RegExp(`{{${key}}}`, 'g');
            subject = subject.replace(regex, String(value));
            body = body.replace(regex, String(value));
          }
          
          const transporter = nodemailer.default.createTransport({
            host: smtpHost,
            port: 587,
            secure: false,
            auth: {
              user: emailConfig.imapUser,
              pass: password,
            },
          });
          
          await transporter.sendMail({
            from: emailConfig.imapUser,
            to: config.emailRecipients,
            subject: `[TEST] ${subject}`,
            html: body,
          });
          
          results.email = "Email envoyé avec succès";
        }
      } catch (emailError: any) {
        console.error("Error sending test email:", emailError);
        results.email = `Échec: ${emailError.message}`;
      }
    } else {
      results.email = "Non activé";
    }
    
    if (config.googleChatEnabled && config.googleChatWebhookUrl) {
      try {
        let message = config.googleChatMessage || "🔔 [TEST] Notification Publication";
        
        for (const [key, value] of Object.entries(testData)) {
          const regex = new RegExp(`{{${key}}}`, 'g');
          message = message.replace(regex, String(value));
        }
        
        message = `🧪 [TEST] ${message}`;
        
        const fetchImpl = globalThis.fetch || (async (...args: Parameters<typeof fetch>) => {
          const nodeFetch = await import("node-fetch");
          return (nodeFetch.default as unknown as typeof fetch)(...args);
        });
        
        const response = await fetchImpl(config.googleChatWebhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json; charset=UTF-8" },
          body: JSON.stringify({ text: message }),
        });
        
        if (response.ok) {
          results.googleChat = "Message envoyé avec succès";
        } else {
          results.googleChat = `Échec: HTTP ${response.status}`;
        }
      } catch (chatError: any) {
        console.error("Error sending test Google Chat:", chatError);
        results.googleChat = `Échec: ${chatError.message}`;
      }
    } else {
      results.googleChat = "Non activé";
    }
    
    res.json({ 
      message: "Test exécuté", 
      results,
      testData
    });
  } catch (error: any) {
    console.error("Error testing notification config:", error);
    res.status(500).json({ message: "Erreur lors du test", error: error.message });
  }
});

export default router;
