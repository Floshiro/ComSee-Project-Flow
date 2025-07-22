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