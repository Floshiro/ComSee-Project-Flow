import type { TaskWithDetails } from "@shared/schema";

interface WebhookConfig {
  url: string;
  events: string[];
  active: boolean;
  secret?: string;
}

// Configuration des webhooks - peut être stockée en base plus tard
const WEBHOOK_CONFIGS: WebhookConfig[] = [
  {
    url: process.env.MAKE_WEBHOOK_URL || "",
    events: ["task.created", "task.updated", "task.deleted"],
    active: true,
    secret: process.env.WEBHOOK_SECRET
  }
];

export class WebhookService {
  private static instance: WebhookService;

  public static getInstance(): WebhookService {
    if (!WebhookService.instance) {
      WebhookService.instance = new WebhookService();
    }
    return WebhookService.instance;
  }

  async sendWebhook(event: string, data: any): Promise<void> {
    const activeWebhooks = WEBHOOK_CONFIGS.filter(config => 
      config.active && 
      config.events.includes(event) && 
      config.url
    );

    const promises = activeWebhooks.map(config => this.executeWebhook(config, event, data));
    
    try {
      await Promise.allSettled(promises);
    } catch (error) {
      console.error('Erreur lors de l\'envoi des webhooks:', error);
    }
  }

  private async executeWebhook(config: WebhookConfig, event: string, data: any): Promise<void> {
    try {
      const payload = {
        event,
        timestamp: new Date().toISOString(),
        data
      };
      
      console.log(`📤 WEBHOOK ${event.toUpperCase()} - Payload vers ${config.url}:`, JSON.stringify(payload, null, 2));

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'User-Agent': 'ProjectFlow-Webhook/1.0'
      };

      // Ajouter signature si secret configuré
      if (config.secret) {
        const crypto = await import('crypto');
        const signature = crypto
          .createHmac('sha256', config.secret)
          .update(JSON.stringify(payload))
          .digest('hex');
        headers['X-Webhook-Signature'] = `sha256=${signature}`;
      }

      const response = await fetch(config.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        console.error(`Webhook failed: ${response.status} ${response.statusText}`);
      } else {
        console.log(`✅ Webhook envoyé avec succès: ${event} vers ${config.url}`);
      }
    } catch (error) {
      console.error(`Erreur webhook vers ${config.url}:`, error);
    }
  }

  // Méthodes spécifiques pour les événements de tâches
  async taskCreated(task: TaskWithDetails): Promise<void> {
    console.log('🆕 WEBHOOK TASK.CREATED ENVOYÉ - Task ID:', task.id, 'Title:', task.title);
    console.log('🔍 Client dans la tâche:', task.client ? `${task.client.name} (ID: ${task.clientId})` : 'Aucun client');
    
    await this.sendWebhook('task.created', {
      task: this.formatTaskForWebhook(task),
      eventType: 'new', // Nouvel événement
      isNewEvent: true
    });
  }

  async taskUpdated(task: TaskWithDetails, changes?: Partial<TaskWithDetails>): Promise<void> {
    console.log('✅ WEBHOOK TASK.UPDATED ENVOYÉ - Task ID:', task.id, 'Title:', task.title);
    console.log('🔍 Client dans la tâche:', task.client ? `${task.client.name} (ID: ${task.clientId})` : 'Aucun client');
    
    await this.sendWebhook('task.updated', {
      task: this.formatTaskForWebhook(task),
      changes,
      eventType: 'modification', // Modification d'événement existant
      isNewEvent: false
    });
  }

  async taskDeleted(taskId: number, calendarEventId?: string): Promise<void> {
    console.log('🚨 WEBHOOK TASK.DELETED ENVOYÉ - Task ID:', taskId, 'Calendar ID:', calendarEventId);
    console.trace('📍 Stack trace du webhook task.deleted');
    
    await this.sendWebhook('task.deleted', {
      taskId,
      calendarEventId: calendarEventId || null // ID de l'événement agenda à supprimer
    });
  }

  private formatTaskForWebhook(task: TaskWithDetails) {
    console.log('🔍 DEBUG formatTaskForWebhook - Task complète:', JSON.stringify(task, null, 2));
    console.log('🔍 DEBUG formatTaskForWebhook - Client dans task:', task.client);
    console.log('🔍 DEBUG formatTaskForWebhook - ClientId:', task.clientId);
    
    const formattedTask = {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      projectId: task.projectId,
      assigneeId: task.assigneeId,
      clientId: task.client?.name || null, // Nom du client au lieu de l'ID numérique
      startDate: task.startDate,
      dueDate: task.dueDate,
      duration: task.duration,
      completed: task.completed,
      calendarEventId: (task as any).calendarEventId || null, // ID de l'événement agenda
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
      // Informations additionnelles pour Make
      projectName: null, // À enrichir avec les données du projet si nécessaire
      assigneeName: null, // À enrichir avec les données de l'assigné si nécessaire
      clientName: task.client?.name || null // Nom du client (pour compatibilité)
    };
    
    console.log('🔍 DEBUG formatTaskForWebhook - Tâche formatée:', JSON.stringify(formattedTask, null, 2));
    return formattedTask;
  }
}

export const webhookService = WebhookService.getInstance();

// URL du webhook Make.com pour Google Calendar
const MAKE_CALENDAR_WEBHOOK_URL = "https://hook.eu2.make.com/d2xf1ryrzxpdje39fyub3qf6bnfvm460";

// Fonction utilitaire pour envoyer une tâche au webhook Make.com (remplace l'API Google Calendar directe)
export async function sendTaskToMakeWebhook(taskId: number): Promise<void> {
  try {
    // Importer db et schema
    const { db } = await import('./db');
    const { tasks, users, projects, clients, spaces } = await import('@shared/schema');
    const { eq } = await import('drizzle-orm');
    
    // Récupérer la tâche avec ses relations
    const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId));
    if (!task) {
      console.log(`[MakeWebhook] Task ${taskId} not found`);
      return;
    }
    
    // Récupérer l'assigné
    let assignee = null;
    if (task.assigneeId) {
      const [user] = await db.select().from(users).where(eq(users.id, task.assigneeId));
      assignee = user || null;
    }
    
    // Récupérer le projet
    let project = null;
    if (task.projectId) {
      const [proj] = await db.select().from(projects).where(eq(projects.id, task.projectId));
      project = proj || null;
    }
    
    // Récupérer l'espace
    let space = null;
    if (project?.spaceId) {
      const [sp] = await db.select().from(spaces).where(eq(spaces.id, project.spaceId));
      space = sp || null;
    }
    
    // Récupérer le client
    let client = null;
    if (task.clientId) {
      const [cl] = await db.select().from(clients).where(eq(clients.id, task.clientId));
      client = cl || null;
    }
    
    const payload = {
      event: 'task.calendar_sync',
      timestamp: new Date().toISOString(),
      data: {
        task: {
          id: task.id,
          title: task.title,
          description: task.description,
          status: task.status,
          priority: task.priority,
          startDate: task.startDate,
          dueDate: task.dueDate,
          duration: task.duration,
          completed: task.completed,
          calendarEventId: (task as any).calendarEventId || null,
          // Champs plats pour Make.com
          assigneeName: assignee 
            ? (assignee.firstName 
                ? (assignee.lastName ? `${assignee.firstName} ${assignee.lastName}` : assignee.firstName)
                : (assignee.email || assignee.id))
            : null,
          assigneeEmail: assignee?.email || null,
          projectName: project?.name || null,
          clientName: client?.name || null,
        },
        assignee: assignee ? {
          id: assignee.id,
          email: assignee.email,
          name: assignee.firstName 
            ? (assignee.lastName ? `${assignee.firstName} ${assignee.lastName}` : assignee.firstName)
            : (assignee.email || assignee.id),
        } : null,
        project: project ? {
          id: project.id,
          name: project.name,
          color: project.color,
          status: project.status,
        } : null,
        space: space ? {
          id: space.id,
          name: space.name,
        } : null,
        client: client ? {
          id: client.id,
          name: client.name,
          company: client.company,
          email: client.email,
          phone: client.phone,
        } : null,
      }
    };
    
    console.log(`📤 [MakeWebhook] Sending task ${taskId} to Make.com for calendar sync`);
    
    const response = await fetch(MAKE_CALENDAR_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'ProjectFlow-CalendarSync/1.0'
      },
      body: JSON.stringify(payload)
    });
    
    if (!response.ok) {
      console.error(`[MakeWebhook] Failed: ${response.status} ${response.statusText}`);
    } else {
      console.log(`✅ [MakeWebhook] Task ${taskId} sent successfully to Make.com`);
    }
  } catch (error) {
    console.error(`[MakeWebhook] Error sending task ${taskId}:`, error);
  }
}

export async function sendPublicationToMakeWebhook(publicationId: number, eventType: 'created' | 'updated' | 'deleted' = 'created'): Promise<void> {
  try {
    const { db } = await import('./db');
    const { publications, clients, projects, users } = await import('@shared/schema');
    const { eq } = await import('drizzle-orm');

    if (eventType === 'deleted') {
      const payload = {
        event: 'task.calendar_sync',
        timestamp: new Date().toISOString(),
        data: {
          eventType: 'deleted',
          task: {
            id: `pub-${publicationId}`,
            title: null,
            description: null,
            status: 'deleted',
            priority: 'medium',
            startDate: null,
            dueDate: null,
            duration: null,
            completed: false,
            calendarEventId: null,
            assigneeName: null,
            assigneeEmail: null,
            projectName: null,
            clientName: null,
            type: 'publication',
          }
        }
      };
      console.log(`📤 [MakeWebhook] Sending publication delete ${publicationId} to Make.com`);
      const response = await fetch(MAKE_CALENDAR_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'ProjectFlow-CalendarSync/1.0' },
        body: JSON.stringify(payload)
      });
      if (!response.ok) {
        console.error(`[MakeWebhook] Publication delete failed: ${response.status} ${response.statusText}`);
      } else {
        console.log(`✅ [MakeWebhook] Publication delete ${publicationId} sent successfully`);
      }
      return;
    }

    const [pub] = await db.select().from(publications).where(eq(publications.id, publicationId));
    if (!pub) {
      console.log(`[MakeWebhook] Publication ${publicationId} not found`);
      return;
    }

    let client = null;
    if (pub.clientId) {
      const [cl] = await db.select().from(clients).where(eq(clients.id, pub.clientId));
      client = cl || null;
    }

    let project = null;
    if (pub.projectId) {
      const [proj] = await db.select().from(projects).where(eq(projects.id, pub.projectId));
      project = proj || null;
    }

    let responsable = null;
    if (pub.responsableAgenceId) {
      const [user] = await db.select().from(users).where(eq(users.id, pub.responsableAgenceId));
      responsable = user || null;
    }

    const startDate = pub.dateEcheance ? new Date(pub.dateEcheance) : null;
    if (startDate && pub.heureDebut) {
      const [hours, minutes] = pub.heureDebut.split(':').map(Number);
      if (!isNaN(hours) && !isNaN(minutes)) {
        startDate.setHours(hours, minutes, 0, 0);
      }
    }

    let endDate = null;
    if (startDate) {
      endDate = new Date(startDate.getTime());
      if (pub.duree && pub.duree > 0) {
        endDate.setTime(endDate.getTime() + pub.duree * 60 * 1000);
      } else {
        endDate.setTime(endDate.getTime() + 60 * 60 * 1000);
      }
    }

    const title = `[Publication] ${client?.name || 'Client'} - ${pub.canal}`;
    const description = [
      `Canal: ${pub.canal}`,
      `Statut: ${pub.statut}`,
      `Volume prévu: ${pub.volumePrevu}`,
      pub.notes ? `Notes: ${pub.notes}` : null,
      pub.idees ? `Idées: ${pub.idees}` : null,
    ].filter(Boolean).join('\n');

    const payload = {
      event: 'task.calendar_sync',
      timestamp: new Date().toISOString(),
      data: {
        task: {
          id: `pub-${pub.id}`,
          title,
          description,
          status: pub.statut,
          priority: 'medium',
          startDate: startDate?.toISOString() || null,
          dueDate: endDate?.toISOString() || null,
          duration: pub.duree || 60,
          completed: pub.statut === 'PUBLIE_INFO',
          calendarEventId: null,
          assigneeName: responsable
            ? (responsable.firstName
                ? (responsable.lastName ? `${responsable.firstName} ${responsable.lastName}` : responsable.firstName)
                : (responsable.email || responsable.id))
            : null,
          assigneeEmail: responsable?.email || null,
          projectName: project?.name || null,
          clientName: client?.name || null,
          type: 'publication',
          canal: pub.canal,
          periodMonth: pub.periodMonth,
          periodYear: pub.periodYear,
        },
        assignee: responsable ? {
          id: responsable.id,
          email: responsable.email,
          name: responsable.firstName
            ? (responsable.lastName ? `${responsable.firstName} ${responsable.lastName}` : responsable.firstName)
            : (responsable.email || responsable.id),
        } : null,
        project: project ? {
          id: project.id,
          name: project.name,
          color: project.color,
          status: project.status,
        } : null,
        client: client ? {
          id: client.id,
          name: client.name,
          company: client.company,
          email: client.email,
          phone: client.phone,
        } : null,
      }
    };

    console.log(`📤 [MakeWebhook] Sending publication ${publicationId} to Make.com for calendar sync`);

    const response = await fetch(MAKE_CALENDAR_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'ProjectFlow-CalendarSync/1.0'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      console.error(`[MakeWebhook] Publication failed: ${response.status} ${response.statusText}`);
    } else {
      console.log(`✅ [MakeWebhook] Publication ${publicationId} sent successfully to Make.com`);
    }
  } catch (error) {
    console.error(`[MakeWebhook] Error sending publication ${publicationId}:`, error);
  }
}