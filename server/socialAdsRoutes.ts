import { Router } from "express";
import { db } from "./db";
import { socialAdsTracking, clients, clientProducts, products, users, tasks, projects, spaces } from "@shared/schema";
import { eq, desc, ilike, and } from "drizzle-orm";
import { insertSocialAdsTrackingSchema } from "@shared/schema";
import { sendTaskToMakeWebhook } from "./webhookService";

const router = Router();

const LEVEL_LABELS: Record<string, string> = {
  campagne: "Campagne",
  ensemble_publicite: "Ensemble de publicité",
  publicites: "Publicités",
};

const OBJECTIVE_LABELS: Record<string, string> = {
  lancement: "Lancement",
  cpm: "CPM",
  baisse_cpm: "Baisse du CPM",
  nb_conversion: "Nb suffisant de conversion",
  baisse_cpa: "Baisse du CPA",
};

async function getOrCreateSocialAdsProject(): Promise<number> {
  const existingProjects = await db
    .select()
    .from(projects)
    .where(eq(projects.name, "Social Ads Actions"));
  
  if (existingProjects.length > 0) {
    return existingProjects[0].id;
  }

  let spaceId: number;
  const existingSpaces = await db.select().from(spaces).limit(1);
  
  if (existingSpaces.length > 0) {
    spaceId = existingSpaces[0].id;
  } else {
    const [newSpace] = await db
      .insert(spaces)
      .values({
        name: "Marketing",
        description: "Espace marketing",
        color: "#F97316",
        ownerId: "system",
      })
      .returning();
    spaceId = newSpace.id;
  }

  const [newProject] = await db
    .insert(projects)
    .values({
      name: "Social Ads Actions",
      description: "Tâches générées automatiquement depuis le suivi Social Ads",
      color: "#E91E63",
      status: "active",
      ownerId: "system",
      spaceId,
    })
    .returning();

  return newProject.id;
}

async function createTaskFromTracking(
  trackingId: number,
  trackingData: any,
  clientName: string,
  assigneeId: string
): Promise<number> {
  const projectId = await getOrCreateSocialAdsProject();
  
  const levelLabel = LEVEL_LABELS[trackingData.level] || trackingData.level || "";
  const objectiveLabel = OBJECTIVE_LABELS[trackingData.objective] || trackingData.objective || "";
  
  const title = `[Social Ads] ${clientName} - ${trackingData.campaign || "Campagne"}`;
  const description = `
**Client:** ${clientName}
**Campagne:** ${trackingData.campaign || "-"}
**Ensemble de publicité:** ${trackingData.adSet || "-"}
**Niveau:** ${levelLabel || "-"}
**Objectif:** ${objectiveLabel || "-"}
**Métriques de référence:** ${trackingData.referenceMetrics || "-"}

**Action à mettre en place:**
${trackingData.actionToPut || "-"}

---
_Tâche générée automatiquement depuis le suivi Social Ads #${trackingId}_
  `.trim();

  const [task] = await db
    .insert(tasks)
    .values({
      title,
      description,
      status: "todo",
      priority: "medium",
      assigneeId,
      projectId,
      clientId: trackingData.clientId,
      deadline: trackingData.deadline,
      dueDate: trackingData.deadline,
      position: 0,
    })
    .returning();

  // Synchroniser avec Google Calendar de l'assigné
  if (task.id && trackingData.deadline) {
    void sendTaskToMakeWebhook(task.id);
  }

  return task.id;
}

router.get("/clients", async (req, res) => {
  try {
    const socialAdsProducts = await db
      .select()
      .from(products)
      .where(ilike(products.name, '%social ads%'));
    
    if (socialAdsProducts.length === 0) {
      return res.json([]);
    }

    const socialAdsProductIds = socialAdsProducts.map(p => p.id);

    const allAssignments = [];
    for (const productId of socialAdsProductIds) {
      const assignments = await db
        .select({
          clientId: clientProducts.clientId,
          assignedAt: clientProducts.assignedAt,
        })
        .from(clientProducts)
        .where(eq(clientProducts.productId, productId));
      allAssignments.push(...assignments);
    }

    if (allAssignments.length === 0) {
      return res.json([]);
    }

    const clientIds = Array.from(new Set(allAssignments.map(a => a.clientId)));
    const clientsData = await db
      .select()
      .from(clients)
      .where(eq(clients.status, "active"));

    const filteredClients = clientsData
      .filter(c => clientIds.includes(c.id))
      .sort((a, b) => (a.company || a.name).localeCompare((b.company || b.name), 'fr'));

    res.json(filteredClients);
  } catch (error) {
    console.error("Error fetching Social Ads clients:", error);
    res.status(500).json({ error: "Failed to fetch clients" });
  }
});

router.get("/team-members", async (req, res) => {
  try {
    const allUsers = await db.select().from(users);
    const members = allUsers.map(u => ({
      id: u.id,
      username: u.username,
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      role: u.role,
    }));
    res.json(members);
  } catch (error) {
    console.error("Error fetching team members:", error);
    res.status(500).json({ error: "Failed to fetch team members" });
  }
});

router.get("/tracking", async (req, res) => {
  try {
    const { clientId } = req.query;

    const results = await db
      .select({
        tracking: socialAdsTracking,
        client: clients,
      })
      .from(socialAdsTracking)
      .innerJoin(clients, eq(socialAdsTracking.clientId, clients.id))
      .orderBy(desc(socialAdsTracking.date), desc(socialAdsTracking.createdAt));

    let filteredResults = results;

    if (clientId) {
      filteredResults = filteredResults.filter(r => r.tracking.clientId === parseInt(clientId as string));
    }

    const allUsers = await db.select().from(users);
    const userMap = new Map(allUsers.map(u => [u.id, u]));

    res.json(filteredResults.map(r => {
      const assignee = r.tracking.assigneeId ? userMap.get(r.tracking.assigneeId) : null;
      return {
        ...r.tracking,
        clientName: r.client.company || r.client.name,
        assigneeName: assignee ? 
          (assignee.firstName && assignee.lastName ? `${assignee.firstName} ${assignee.lastName}` : assignee.username) : 
          null,
      };
    }));
  } catch (error) {
    console.error("Error fetching tracking data:", error);
    res.status(500).json({ error: "Failed to fetch tracking data" });
  }
});

router.post("/tracking", async (req, res) => {
  try {
    const data = insertSocialAdsTrackingSchema.parse(req.body);

    const inserted = await db
      .insert(socialAdsTracking)
      .values(data)
      .returning();

    const entry = inserted[0];

    if (data.assigneeId) {
      const clientData = await db.select().from(clients).where(eq(clients.id, data.clientId));
      const clientName = clientData[0]?.company || clientData[0]?.name || "Client";
      
      const taskId = await createTaskFromTracking(entry.id, { ...data, clientId: data.clientId }, clientName, data.assigneeId);
      
      const [updated] = await db
        .update(socialAdsTracking)
        .set({ generatedTaskId: taskId })
        .where(eq(socialAdsTracking.id, entry.id))
        .returning();
      
      return res.status(201).json(updated);
    }

    res.status(201).json(entry);
  } catch (error) {
    console.error("Error saving tracking data:", error);
    res.status(500).json({ error: "Failed to save tracking data" });
  }
});

router.patch("/tracking/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = { ...req.body };

    if (data.date && typeof data.date === 'string') {
      data.date = new Date(data.date);
    }
    if (data.deadline && typeof data.deadline === 'string') {
      data.deadline = new Date(data.deadline);
    }

    const existingEntries = await db
      .select()
      .from(socialAdsTracking)
      .where(eq(socialAdsTracking.id, id));
    
    const existing = existingEntries[0];
    if (!existing) {
      return res.status(404).json({ error: "Entry not found" });
    }

    if (data.assigneeId && data.assigneeId !== existing.assigneeId && !existing.generatedTaskId) {
      const clientData = await db.select().from(clients).where(eq(clients.id, existing.clientId));
      const clientName = clientData[0]?.company || clientData[0]?.name || "Client";
      
      const trackingData = { ...existing, ...data };
      const taskId = await createTaskFromTracking(id, trackingData, clientName, data.assigneeId);
      data.generatedTaskId = taskId;
    }

    const updated = await db
      .update(socialAdsTracking)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(socialAdsTracking.id, id))
      .returning();
    
    res.json(updated[0]);
  } catch (error) {
    console.error("Error updating tracking data:", error);
    res.status(500).json({ error: "Failed to update tracking data" });
  }
});

router.delete("/tracking/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(socialAdsTracking).where(eq(socialAdsTracking.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting tracking data:", error);
    res.status(500).json({ error: "Failed to delete tracking data" });
  }
});

export default router;
