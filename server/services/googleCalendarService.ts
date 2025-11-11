import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { db } from '../db';
import { tasks, users } from '@shared/schema';
import { eq } from 'drizzle-orm';

const SCOPES = ['https://www.googleapis.com/auth/calendar'];

interface GoogleCalendarConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

export class GoogleCalendarService {
  private oauth2Client: OAuth2Client;
  
  constructor(config: GoogleCalendarConfig) {
    this.oauth2Client = new google.auth.OAuth2(
      config.clientId,
      config.clientSecret,
      config.redirectUri
    );
  }

  /**
   * Génère l'URL d'authentification OAuth2 pour l'utilisateur
   */
  getAuthUrl(userId: string): string {
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      state: userId, // Pour retrouver l'utilisateur après le callback
      prompt: 'consent', // Force le consentement pour obtenir un refresh token
    });
  }

  /**
   * Échange le code d'autorisation contre des tokens
   */
  async getTokensFromCode(code: string) {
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
}

// Instance singleton du service
let googleCalendarServiceInstance: GoogleCalendarService | null = null;

export function getGoogleCalendarService(): GoogleCalendarService {
  if (!googleCalendarServiceInstance) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/google/callback';

    if (!clientId || !clientSecret) {
      throw new Error('Google Calendar credentials not configured');
    }

    googleCalendarServiceInstance = new GoogleCalendarService({
      clientId,
      clientSecret,
      redirectUri,
    });
  }

  return googleCalendarServiceInstance;
}
