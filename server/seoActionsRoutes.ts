import { Router } from "express";
import { db } from "./db";
import { seoActions, clients, clientProducts, products, users, tasks, projects, spaces } from "@shared/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import { insertSeoActionSchema } from "@shared/schema";
import { sendTaskToMakeWebhook } from "./webhookService";

const router = Router();

const ACTION_TYPE_LABELS: Record<string, string> = {
  trafic_cible: "Trafic ciblé",
  back_link: "Back link",
  optimisation_contenu: "Optimisation du contenu",
  creation_page: "Création de page",
  page_speed: "Page speed",
  article: "Article",
};

const MONTH_NAMES = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

async function getOrCreateSeoProject(): Promise<number> {
  const existingProjects = await db
    .select()
    .from(projects)
    .where(eq(projects.name, "Actions SEO"));
  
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
        color: "#10B981",
        ownerId: "system",
      })
      .returning();
    spaceId = newSpace.id;
  }

  const [newProject] = await db
    .insert(projects)
    .values({
      name: "Actions SEO",
      description: "Tâches générées automatiquement depuis le suivi SEO",
      color: "#10B981",
      status: "active",
      ownerId: "system",
      spaceId,
    })
    .returning();

  return newProject.id;
}

async function createTaskFromSeoAction(
  actionId: number,
  actionData: any,
  clientName: string,
  assigneeId: string
): Promise<number> {
  const projectId = await getOrCreateSeoProject();
  
  const actionLabel = ACTION_TYPE_LABELS[actionData.actionType] || actionData.actionType || "";
  const monthName = MONTH_NAMES[(actionData.month || 1) - 1] || "";
  
  const title = `[SEO] ${clientName} - ${actionLabel} (${monthName} ${actionData.year || new Date().getFullYear()})`;
  const description = `
**Client:** ${clientName}
**Type d'action:** ${actionLabel}
**Période:** ${monthName} ${actionData.year || new Date().getFullYear()}
**Mots-clés:** ${actionData.keywords || "-"}

**Description:**
${actionData.description || "-"}

---
_Tâche générée automatiquement depuis le suivi SEO #${actionId}_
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
      clientId: actionData.clientId,
      startDate: actionData.startDate || null,
      deadline: actionData.deadline || null,
      dueDate: actionData.deadline || actionData.startDate || null,
      position: 0,
    })
    .returning();

  // Synchroniser avec Google Calendar de l'assigné
  if (task.id && (actionData.deadline || actionData.startDate)) {
    void sendTaskToMakeWebhook(task.id);
  }

  return task.id;
}

router.get("/clients", async (req, res) => {
  try {
    const clientsWithProducts = await db
      .select({
        id: clients.id,
        name: clients.name,
        company: clients.company,
        email: clients.email,
        phone: clients.phone,
      })
      .from(clients)
      .innerJoin(
        clientProducts,
        eq(clients.id, clientProducts.clientId)
      )
      .innerJoin(
        products,
        eq(clientProducts.productId, products.id)
      )
      .where(
        sql`(LOWER(${products.name}) LIKE '%gold%' OR LOWER(${products.name}) LIKE '%platinum%' OR LOWER(${products.name}) LIKE '%platinium%') AND ${clients.status} = 'active'`
      );

    const uniqueClients = Array.from(
      new Map(clientsWithProducts.map(c => [c.id, c])).values()
    ).sort((a, b) => (a.company || a.name).localeCompare((b.company || b.name), 'fr'));

    res.json(uniqueClients);
  } catch (error) {
    console.error("Error fetching SEO clients:", error);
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

router.get("/actions", async (req, res) => {
  try {
    const { clientId, month, year } = req.query;

    const results = await db
      .select({
        action: seoActions,
        client: clients,
      })
      .from(seoActions)
      .innerJoin(clients, eq(seoActions.clientId, clients.id))
      .orderBy(desc(seoActions.year), desc(seoActions.month), desc(seoActions.createdAt));

    let filteredResults = results;

    if (clientId && clientId !== "all") {
      filteredResults = filteredResults.filter(r => r.action.clientId === parseInt(clientId as string));
    }
    if (month && month !== "all") {
      filteredResults = filteredResults.filter(r => r.action.month === parseInt(month as string));
    }
    if (year && year !== "all") {
      filteredResults = filteredResults.filter(r => r.action.year === parseInt(year as string));
    }

    const allUsers = await db.select().from(users);
    const userMap = new Map(allUsers.map(u => [u.id, u]));

    res.json(filteredResults.map(r => {
      const assignee = r.action.assigneeId ? userMap.get(r.action.assigneeId) : null;
      return {
        ...r.action,
        clientName: r.client.company || r.client.name,
        assigneeName: assignee ? 
          (assignee.firstName && assignee.lastName ? `${assignee.firstName} ${assignee.lastName}` : assignee.username) : 
          null,
      };
    }));
  } catch (error) {
    console.error("Error fetching SEO actions:", error);
    res.status(500).json({ error: "Failed to fetch SEO actions" });
  }
});

router.post("/actions", async (req, res) => {
  try {
    const data = insertSeoActionSchema.parse(req.body);

    const inserted = await db
      .insert(seoActions)
      .values(data)
      .returning();

    const entry = inserted[0];

    if (data.assigneeId) {
      const clientData = await db.select().from(clients).where(eq(clients.id, data.clientId));
      const clientName = clientData[0]?.company || clientData[0]?.name || "Client";
      
      const taskId = await createTaskFromSeoAction(entry.id, { ...data, clientId: data.clientId }, clientName, data.assigneeId);
      
      const [updated] = await db
        .update(seoActions)
        .set({ generatedTaskId: taskId })
        .where(eq(seoActions.id, entry.id))
        .returning();
      
      return res.status(201).json(updated);
    }

    res.status(201).json(entry);
  } catch (error) {
    console.error("Error saving SEO action:", error);
    res.status(500).json({ error: "Failed to save SEO action" });
  }
});

router.patch("/actions/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const data = { ...req.body };

    if (data.startDate && typeof data.startDate === 'string') {
      data.startDate = new Date(data.startDate);
    }
    if (data.deadline && typeof data.deadline === 'string') {
      data.deadline = new Date(data.deadline);
    }

    const existingEntries = await db
      .select()
      .from(seoActions)
      .where(eq(seoActions.id, id));
    
    const existing = existingEntries[0];
    if (!existing) {
      return res.status(404).json({ error: "Entry not found" });
    }

    if (data.assigneeId && data.assigneeId !== existing.assigneeId && !existing.generatedTaskId) {
      const clientData = await db.select().from(clients).where(eq(clients.id, existing.clientId));
      const clientName = clientData[0]?.company || clientData[0]?.name || "Client";
      
      const actionData = { ...existing, ...data };
      const taskId = await createTaskFromSeoAction(id, actionData, clientName, data.assigneeId);
      data.generatedTaskId = taskId;
    }

    const updated = await db
      .update(seoActions)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(seoActions.id, id))
      .returning();
    
    // Sync changes back to linked task
    const linkedTaskId = updated[0]?.generatedTaskId || existing.generatedTaskId;
    if (linkedTaskId) {
      try {
        const seoStatusToTaskStatus: Record<string, string> = {
          'pending': 'todo',
          'awaiting_validation': 'review',
          'validated': 'todo',
          'in_progress': 'in_progress',
          'done': 'done',
        };
        const taskUpdate: any = {};
        if (data.status) {
          taskUpdate.status = seoStatusToTaskStatus[data.status] || data.status;
          if (data.status === 'done') taskUpdate.completed = true;
          else taskUpdate.completed = false;
        }
        if (data.assigneeId !== undefined) taskUpdate.assigneeId = data.assigneeId;
        if (data.startDate !== undefined) taskUpdate.startDate = data.startDate;
        if (data.deadline !== undefined) {
          taskUpdate.deadline = data.deadline;
          taskUpdate.dueDate = data.deadline;
        }
        if (Object.keys(taskUpdate).length > 0) {
          await db.update(tasks).set(taskUpdate).where(eq(tasks.id, linkedTaskId));
          console.log(`[SeoActionSync] Synced SEO action ${id} changes to task ${linkedTaskId}`);
          void sendTaskToMakeWebhook(linkedTaskId);
        }
      } catch (syncErr) {
        console.error('[SeoActionSync] Error syncing to task:', syncErr);
      }
    }

    res.json(updated[0]);
  } catch (error) {
    console.error("Error updating SEO action:", error);
    res.status(500).json({ error: "Failed to update SEO action" });
  }
});

router.delete("/actions/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(seoActions).where(eq(seoActions.id, id));
    res.json({ success: true });
  } catch (error) {
    console.error("Error deleting SEO action:", error);
    res.status(500).json({ error: "Failed to delete SEO action" });
  }
});

export default router;
