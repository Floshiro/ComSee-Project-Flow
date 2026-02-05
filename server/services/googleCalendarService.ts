import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { db } from '../db';
import { tasks, users, projects, clients } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { encryptToken, decryptToken } from '../encryption';

const SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/drive.file' // Pour upload d'images sur Drive
];

interface GoogleCalendarConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export class GoogleCalendarService {
  private oauth2Client: OAuth2Client;
  private config: GoogleCalendarConfig;
  
  constructor(config: GoogleCalendarConfig) {
    this.config = config;
    this.oauth2Client = new google.auth.OAuth2(
      config.clientId,
      config.clientSecret,
      config.redirectUri
    );
  }

  /**
   * Génère l'URL d'authentification OAuth2 pour l'utilisateur
   * @param userId - State token pour retrouver l'utilisateur après le callback
   * @param dynamicRedirectUri - URI de redirection dynamique (pour production)
   */
  getAuthUrl(userId: string, dynamicRedirectUri?: string): string {
    // Si un redirect URI dynamique est fourni, créer un client temporaire avec ce redirect
    if (dynamicRedirectUri) {
      const tempClient = new google.auth.OAuth2(
        this.config.clientId,
        this.config.clientSecret,
        dynamicRedirectUri
      );
      return tempClient.generateAuthUrl({
        access_type: 'offline',
        scope: SCOPES,
        state: userId,
        prompt: 'consent',
      });
    }
    
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      state: userId, // Pour retrouver l'utilisateur après le callback
      prompt: 'consent', // Force le consentement pour obtenir un refresh token
    });
  }

  /**
   * Échange le code d'autorisation contre des tokens
   * @param code - Code d'autorisation OAuth
   * @param dynamicRedirectUri - URI de redirection dynamique (doit correspondre à celle utilisée pour l'auth)
   */
  async getTokensFromCode(code: string, dynamicRedirectUri?: string) {
    // Si un redirect URI dynamique est fourni, créer un client temporaire avec ce redirect
    if (dynamicRedirectUri) {
      const tempClient = new google.auth.OAuth2(
        this.config.clientId,
        this.config.clientSecret,
        dynamicRedirectUri
      );
      const { tokens } = await tempClient.getToken(code);
      return tokens;
    }
    
    const { tokens } = await this.oauth2Client.getToken(code);
    return tokens;
  }

  /**
   * Définit les credentials pour un utilisateur
   */
  setCredentials(accessToken: string, refreshToken?: string) {
    this.oauth2Client.setCredentials({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
  }

  /**
   * Synchronise une tâche vers Google Calendar
   */
  async syncTaskToGoogleCalendar(
    taskId: number,
    accessToken: string,
    refreshToken?: string
  ): Promise<string> {
    this.setCredentials(accessToken, refreshToken);
    
    const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

    // Récupérer la tâche
    const [task] = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .limit(1);

    if (!task) {
      throw new Error('Task not found');
    }

    if (!task.dueDate) {
      throw new Error('Task must have a due date to sync to Google Calendar');
    }

    // Calculer la date de fin
    const startDate = new Date(task.dueDate);
    const endDate = new Date(startDate);
    const durationInHours = task.duration || 1;
    endDate.setHours(endDate.getHours() + durationInHours);

    // Créer ou mettre à jour l'événement
    const event = {
      summary: task.title,
      description: task.description || undefined,
      start: {
        dateTime: startDate.toISOString(),
        timeZone: 'Europe/Paris',
      },
      end: {
        dateTime: endDate.toISOString(),
        timeZone: 'Europe/Paris',
      },
      colorId: this.getPriorityColor(task.priority),
    };

    let googleEventId: string;

    if (task.calendarEventId) {
      // Mettre à jour l'événement existant
      const response = await calendar.events.update({
        calendarId: 'primary',
        eventId: task.calendarEventId,
        requestBody: event,
      });
      googleEventId = response.data.id!;
    } else {
      // Créer un nouvel événement
      const response = await calendar.events.insert({
        calendarId: 'primary',
        requestBody: event,
      });
      googleEventId = response.data.id!;

      // Mettre à jour la tâche avec l'ID de l'événement Google
      await db
        .update(tasks)
        .set({ calendarEventId: googleEventId })
        .where(eq(tasks.id, taskId));
    }

    return googleEventId;
  }

  /**
   * Supprime un événement de Google Calendar
   */
  async deleteEventFromGoogleCalendar(
    eventId: string,
    accessToken: string,
    refreshToken?: string
  ): Promise<void> {
    this.setCredentials(accessToken, refreshToken);
    
    const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

    await calendar.events.delete({
      calendarId: 'primary',
      eventId: eventId,
    });
  }

  /**
   * Synchronise toutes les tâches d'un utilisateur vers Google Calendar
   */
  async syncAllTasksToGoogleCalendar(
    userId: string,
    accessToken: string,
    refreshToken?: string
  ): Promise<number> {
    // Récupérer toutes les tâches avec dueDate de l'utilisateur
    const userTasks = await db
      .select()
      .from(tasks)
      .where(eq(tasks.assigneeId, userId));

    const tasksWithDueDate = userTasks.filter(t => t.dueDate);

    let syncedCount = 0;

    for (const task of tasksWithDueDate) {
      try {
        await this.syncTaskToGoogleCalendar(task.id, accessToken, refreshToken);
        syncedCount++;
      } catch (error) {
        console.error(`Error syncing task ${task.id}:`, error);
        // Continue même si une tâche échoue
      }
    }

    return syncedCount;
  }

  /**
   * Récupère la couleur Google Calendar selon la priorité de la tâche
   */
  private getPriorityColor(priority?: string | null): string {
    switch (priority) {
      case 'urgent':
        return '11'; // Rouge
      case 'high':
        return '6'; // Orange
      case 'medium':
        return '9'; // Bleu
      case 'low':
        return '2'; // Vert
      default:
        return '1'; // Lavande (par défaut)
    }
  }

  /**
   * Rafraîchit le token d'accès si nécessaire
   */
  async refreshAccessToken(refreshToken: string) {
    this.oauth2Client.setCredentials({
      refresh_token: refreshToken,
    });

    const { credentials } = await this.oauth2Client.refreshAccessToken();
    return credentials;
  }

  /**
   * Récupère les événements depuis Google Calendar
   */
  async fetchEventsFromGoogle(
    accessToken: string,
    refreshToken?: string,
    timeMin?: Date,
    timeMax?: Date
  ): Promise<Array<{
    id: string;
    title: string;
    description?: string;
    start: Date;
    end: Date;
    colorId?: string;
    isGoogleEvent: boolean;
    htmlLink?: string;
  }>> {
    this.setCredentials(accessToken, refreshToken);
    
    const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });
    
    // Par défaut, récupérer les événements du mois en cours
    const now = new Date();
    const defaultTimeMin = timeMin || new Date(now.getFullYear(), now.getMonth(), 1);
    const defaultTimeMax = timeMax || new Date(now.getFullYear(), now.getMonth() + 2, 0);

    try {
      const response = await calendar.events.list({
        calendarId: 'primary',
        timeMin: defaultTimeMin.toISOString(),
        timeMax: defaultTimeMax.toISOString(),
        singleEvents: true,
        orderBy: 'startTime',
        maxResults: 250,
      });

      const events = response.data.items || [];
      
      return events.map(event => ({
        id: event.id!,
        title: event.summary || 'Sans titre',
        description: event.description || undefined,
        start: new Date(event.start?.dateTime || event.start?.date || now),
        end: new Date(event.end?.dateTime || event.end?.date || now),
        colorId: event.colorId || undefined,
        isGoogleEvent: true,
        htmlLink: event.htmlLink || undefined,
      }));
    } catch (error: any) {
      console.error('[Google Calendar] Error fetching events:', error.message);
      throw error;
    }
  }

  /**
   * Synchronise une tâche vers le calendrier Google de l'assigné
   * Cette fonction récupère automatiquement les tokens de l'assigné
   */
  async syncTaskToAssigneeCalendar(taskId: number): Promise<{ success: boolean; message: string }> {
    try {
      const [task] = await db
        .select()
        .from(tasks)
        .where(eq(tasks.id, taskId))
        .limit(1);

      if (!task) {
        return { success: false, message: 'Task not found' };
      }

      if (!task.assigneeId) {
        return { success: false, message: 'Task has no assignee' };
      }

      if (!task.startDate && !task.dueDate) {
        return { success: false, message: 'Task has no start date or due date' };
      }

      const [assignee] = await db
        .select()
        .from(users)
        .where(eq(users.id, task.assigneeId))
        .limit(1);

      if (!assignee) {
        return { success: false, message: 'Assignee not found' };
      }

      // Déchiffrer les tokens
      const decryptedAccessToken = decryptToken(assignee.googleAccessToken);
      const decryptedRefreshToken = decryptToken(assignee.googleRefreshToken);

      if (!decryptedAccessToken) {
        return { success: false, message: 'Assignee has not connected Google Calendar' };
      }

      let accessToken = decryptedAccessToken;

      if (assignee.googleTokenExpiry && new Date() > assignee.googleTokenExpiry) {
        if (!decryptedRefreshToken) {
          return { success: false, message: 'Token expired and no refresh token available' };
        }

        try {
          const newTokens = await this.refreshAccessToken(decryptedRefreshToken);
          accessToken = newTokens.access_token!;

          const newExpiry = newTokens.expiry_date 
            ? new Date(newTokens.expiry_date) 
            : new Date(Date.now() + 3600000);

          await db
            .update(users)
            .set({
              googleAccessToken: encryptToken(accessToken),
              googleTokenExpiry: newExpiry,
            })
            .where(eq(users.id, assignee.id));
        } catch (refreshError) {
          console.error('[Google Calendar] Token refresh failed:', refreshError);
          return { success: false, message: 'Failed to refresh Google token' };
        }
      }

      this.setCredentials(accessToken, decryptedRefreshToken || undefined);
      const calendar = google.calendar({ version: 'v3', auth: this.oauth2Client });

      const taskDate = task.startDate || task.dueDate;
      const startDate = new Date(taskDate!);
      const endDate = new Date(startDate);
      const durationInHours = task.duration || 1;
      endDate.setHours(endDate.getHours() + durationInHours);

      const event = {
        summary: task.title,
        description: task.description || undefined,
        start: {
          dateTime: startDate.toISOString(),
          timeZone: 'Europe/Paris',
        },
        end: {
          dateTime: endDate.toISOString(),
          timeZone: 'Europe/Paris',
        },
        colorId: this.getPriorityColor(task.priority),
      };

      let googleEventId: string;

      if (task.calendarEventId) {
        try {
          const response = await calendar.events.update({
            calendarId: 'primary',
            eventId: task.calendarEventId,
            requestBody: event,
          });
          googleEventId = response.data.id!;
        } catch (updateError: any) {
          if (updateError.code === 404) {
            const response = await calendar.events.insert({
              calendarId: 'primary',
              requestBody: event,
            });
            googleEventId = response.data.id!;
          } else {
            throw updateError;
          }
        }
      } else {
        const response = await calendar.events.insert({
          calendarId: 'primary',
          requestBody: event,
        });
        googleEventId = response.data.id!;
      }

      await db
        .update(tasks)
        .set({ calendarEventId: googleEventId })
        .where(eq(tasks.id, taskId));

      console.log(`[Google Calendar] Task ${taskId} synced to ${assignee.email}'s calendar`);
      return { success: true, message: `Synced to ${assignee.email}'s calendar` };

    } catch (error: any) {
      console.error('[Google Calendar] Sync error:', error);
      return { success: false, message: error.message };
    }
  }
}

// Instance singleton du service - recréé si config change
let googleCalendarServiceInstance: GoogleCalendarService | null = null;
let lastClientId: string | undefined = undefined;

export function getGoogleCalendarService(): GoogleCalendarService {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/google/callback';

  // Reset instance if client ID changed
  if (lastClientId && lastClientId !== clientId) {
    console.log('[Google Calendar] Client ID changed, recreating service instance');
    googleCalendarServiceInstance = null;
  }

  if (!googleCalendarServiceInstance) {
    console.log('[Google Calendar] Config:', {
      hasClientId: !!clientId,
      hasClientSecret: !!clientSecret,
      clientIdPrefix: clientId?.substring(0, 12),
      redirectUri: redirectUri
    });

    if (!clientId || !clientSecret) {
      throw new Error('Google Calendar credentials not configured');
    }

    googleCalendarServiceInstance = new GoogleCalendarService({
      clientId,
      clientSecret,
      redirectUri,
    });
    lastClientId = clientId;
  }

  return googleCalendarServiceInstance;
}

/**
 * Fonction helper pour synchroniser une tâche vers le calendrier de l'assigné
 * Utilise un webhook Make.com au lieu de l'API Google directe
 */
export async function syncTaskToAssigneeCalendarAsync(taskId: number): Promise<void> {
  const webhookUrl = process.env.MAKE_CALENDAR_WEBHOOK_URL;
  
  // Si le webhook n'est pas configuré, essayer l'API Google directe (ancien comportement)
  if (!webhookUrl) {
    try {
      const service = getGoogleCalendarService();
      const result = await service.syncTaskToAssigneeCalendar(taskId);
      if (result.success) {
        console.log(`[Google Calendar Auto-Sync] ${result.message}`);
      } else {
        console.log(`[Google Calendar Auto-Sync] Skipped task ${taskId}: ${result.message}`);
      }
    } catch (error: any) {
      if (error.message?.includes('credentials not configured')) {
        return;
      }
      console.error(`[Google Calendar Auto-Sync] Error for task ${taskId}:`, error.message);
    }
    return;
  }

  // Utiliser le webhook Make.com
  try {
    // Récupérer la tâche avec les infos de l'assigné
    const [task] = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .limit(1);

    if (!task) {
      console.log(`[Make Calendar Webhook] Task ${taskId} not found`);
      return;
    }

    // Vérifier que la tâche a une date et un assigné
    if (!task.dueDate && !task.startDate) {
      console.log(`[Make Calendar Webhook] Task ${taskId} has no date, skipping`);
      return;
    }

    if (!task.assigneeId) {
      console.log(`[Make Calendar Webhook] Task ${taskId} has no assignee, skipping`);
      return;
    }

    // Récupérer l'email de l'assigné
    const [assignee] = await db
      .select()
      .from(users)
      .where(eq(users.id, task.assigneeId))
      .limit(1);

    if (!assignee || !assignee.email) {
      console.log(`[Make Calendar Webhook] Assignee ${task.assigneeId} not found or has no email`);
      return;
    }

    // Récupérer le projet
    let project = null;
    if (task.projectId) {
      const [projectData] = await db
        .select()
        .from(projects)
        .where(eq(projects.id, task.projectId))
        .limit(1);
      project = projectData;
    }

    // Récupérer le client
    let client = null;
    if (task.clientId) {
      const [clientData] = await db
        .select()
        .from(clients)
        .where(eq(clients.id, task.clientId))
        .limit(1);
      client = clientData;
    }

    // Préparer les données pour le webhook
    const startDate = task.startDate || task.dueDate;
    const endDate = task.dueDate || task.startDate;
    
    const payload = {
      event: 'calendar.sync',
      taskId: task.id,
      title: task.title,
      description: task.description || '',
      startDate: startDate?.toISOString(),
      endDate: endDate?.toISOString(),
      duration: task.duration || 1,
      deadline: task.deadline?.toISOString() || null,
      priority: task.priority,
      status: task.status,
      completed: task.completed,
      calendarEventId: task.calendarEventId,
      createdAt: task.createdAt?.toISOString(),
      updatedAt: task.updatedAt?.toISOString(),
      // Assigné
      assigneeId: task.assigneeId,
      assigneeEmail: assignee.email,
      assigneeName: `${assignee.firstName || ''} ${assignee.lastName || ''}`.trim() || assignee.username,
      // Projet
      projectId: task.projectId,
      projectName: project?.name || null,
      projectColor: project?.color || null,
      projectStatus: project?.status || null,
      // Client
      clientId: task.clientId,
      clientName: client?.name || null,
      clientCompany: client?.company || null,
      clientEmail: client?.email || null,
      clientPhone: client?.phone || null,
    };

    console.log(`[Make Calendar Webhook] Sending task ${taskId} to Make:`, payload);

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (response.ok) {
      console.log(`[Make Calendar Webhook] Successfully sent task ${taskId} to Make`);
    } else {
      console.error(`[Make Calendar Webhook] Failed: ${response.status} ${response.statusText}`);
    }
  } catch (error: any) {
    console.error(`[Make Calendar Webhook] Error for task ${taskId}:`, error.message);
  }
}
