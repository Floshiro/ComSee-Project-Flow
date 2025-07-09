// Service pour l'intégration Google Calendar
// Ce service gère l'authentification et la synchronisation avec Google Calendar

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: {
    dateTime: string;
    timeZone: string;
  };
  end: {
    dateTime: string;
    timeZone: string;
  };
  attendees?: Array<{
    email: string;
    displayName?: string;
  }>;
}

export interface GoogleCalendarConfig {
  apiKey: string;
  clientId: string;
  discoveryDocs: string[];
  scope: string;
}

class GoogleCalendarService {
  private gapi: any = null;
  private isInitialized = false;
  private isSignedIn = false;

  // Configuration par défaut
  private config: GoogleCalendarConfig = {
    apiKey: process.env.VITE_GOOGLE_API_KEY || '',
    clientId: process.env.VITE_GOOGLE_CLIENT_ID || '',
    discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest'],
    scope: 'https://www.googleapis.com/auth/calendar'
  };

  async initialize(): Promise<boolean> {
    try {
      // Charger l'API Google si ce n'est pas déjà fait
      if (!window.gapi) {
        await this.loadGoogleAPI();
      }

      this.gapi = window.gapi;
      
      // Initialiser l'API
      await this.gapi.load('client:auth2', async () => {
        await this.gapi.client.init({
          apiKey: this.config.apiKey,
          clientId: this.config.clientId,
          discoveryDocs: this.config.discoveryDocs,
          scope: this.config.scope
        });

        this.isInitialized = true;
        this.isSignedIn = this.gapi.auth2.getAuthInstance().isSignedIn.get();
      });

      return true;
    } catch (error) {
      console.error('Erreur lors de l\'initialisation de Google Calendar:', error);
      return false;
    }
  }

  private loadGoogleAPI(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (window.gapi) {
        resolve();
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://apis.google.com/js/api.js';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Impossible de charger l\'API Google'));
      document.head.appendChild(script);
    });
  }

  async signIn(): Promise<boolean> {
    if (!this.isInitialized) {
      const initialized = await this.initialize();
      if (!initialized) return false;
    }

    try {
      const authInstance = this.gapi.auth2.getAuthInstance();
      await authInstance.signIn();
      this.isSignedIn = true;
      return true;
    } catch (error) {
      console.error('Erreur lors de la connexion Google:', error);
      return false;
    }
  }

  async signOut(): Promise<void> {
    if (this.isInitialized && this.isSignedIn) {
      const authInstance = this.gapi.auth2.getAuthInstance();
      await authInstance.signOut();
      this.isSignedIn = false;
    }
  }

  async getEvents(timeMin?: string, timeMax?: string): Promise<GoogleCalendarEvent[]> {
    if (!this.isSignedIn) {
      throw new Error('Utilisateur non connecté');
    }

    try {
      const response = await this.gapi.client.calendar.events.list({
        calendarId: 'primary',
        timeMin: timeMin || new Date().toISOString(),
        timeMax: timeMax,
        showDeleted: false,
        singleEvents: true,
        orderBy: 'startTime'
      });

      return response.result.items || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des événements:', error);
      throw error;
    }
  }

  async createEvent(event: Partial<GoogleCalendarEvent>): Promise<GoogleCalendarEvent> {
    if (!this.isSignedIn) {
      throw new Error('Utilisateur non connecté');
    }

    try {
      const response = await this.gapi.client.calendar.events.insert({
        calendarId: 'primary',
        resource: event
      });

      return response.result;
    } catch (error) {
      console.error('Erreur lors de la création de l\'événement:', error);
      throw error;
    }
  }

  async updateEvent(eventId: string, event: Partial<GoogleCalendarEvent>): Promise<GoogleCalendarEvent> {
    if (!this.isSignedIn) {
      throw new Error('Utilisateur non connecté');
    }

    try {
      const response = await this.gapi.client.calendar.events.update({
        calendarId: 'primary',
        eventId: eventId,
        resource: event
      });

      return response.result;
    } catch (error) {
      console.error('Erreur lors de la mise à jour de l\'événement:', error);
      throw error;
    }
  }

  async deleteEvent(eventId: string): Promise<void> {
    if (!this.isSignedIn) {
      throw new Error('Utilisateur non connecté');
    }

    try {
      await this.gapi.client.calendar.events.delete({
        calendarId: 'primary',
        eventId: eventId
      });
    } catch (error) {
      console.error('Erreur lors de la suppression de l\'événement:', error);
      throw error;
    }
  }

  isUserSignedIn(): boolean {
    return this.isSignedIn;
  }

  getCurrentUser(): any {
    if (!this.isSignedIn) return null;
    return this.gapi.auth2.getAuthInstance().currentUser.get();
  }
}

// Instance singleton
export const googleCalendarService = new GoogleCalendarService();

// Déclaration des types pour window.gapi
declare global {
  interface Window {
    gapi: any;
  }
}