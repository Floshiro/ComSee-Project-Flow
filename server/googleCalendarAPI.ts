// Service backend pour l'intégration Google Calendar
import { google } from 'googleapis';
import type { Express } from 'express';
import { isAuthenticated } from './replitAuth';

// Configuration OAuth2
const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI || 'http://localhost:5000/api/google/callback'
);

// Scopes requis pour Google Calendar et Google Drive
const SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/drive.file' // Pour upload d'images sur Drive
];

export function setupGoogleCalendarRoutes(app: Express) {
  // Route pour initier l'authentification Google
  app.get('/api/google/auth', isAuthenticated, (req, res) => {
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      state: req.user?.claims?.sub // ID utilisateur pour sécurité
    });
    
    res.json({ authUrl });
  });

  // Route de callback OAuth2
  app.get('/api/google/callback', async (req, res) => {
    const { code, state } = req.query;
    
    try {
      // Échanger le code contre des tokens
      const { tokens } = await oauth2Client.getAccessToken(code as string);
      oauth2Client.setCredentials(tokens);
      
      // Ici, vous devriez stocker les tokens de manière sécurisée
      // associés à l'utilisateur (state contient l'ID utilisateur)
      
      res.redirect('/calendar?connected=true');
    } catch (error) {
      console.error('Erreur lors de l\'authentification Google:', error);
      res.redirect('/calendar?error=auth_failed');
    }
  });

  // Route pour récupérer les événements
  app.get('/api/google/events', isAuthenticated, async (req, res) => {
    try {
      // Récupérer les tokens stockés pour cet utilisateur
      const tokens = await getUserTokens(req.user?.claims?.sub);
      
      if (!tokens) {
        return res.status(401).json({ error: 'Non autorisé - connexion Google requise' });
      }
      
      oauth2Client.setCredentials(tokens);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
      
      const { timeMin, timeMax } = req.query;
      
      const response = await calendar.events.list({
        calendarId: 'primary',
        timeMin: timeMin as string || new Date().toISOString(),
        timeMax: timeMax as string,
        maxResults: 250,
        singleEvents: true,
        orderBy: 'startTime',
      });
      
      res.json(response.data.items || []);
    } catch (error) {
      console.error('Erreur lors de la récupération des événements:', error);
      res.status(500).json({ error: 'Erreur serveur' });
    }
  });

  // Route pour créer un événement
  app.post('/api/google/events', isAuthenticated, async (req, res) => {
    try {
      const tokens = await getUserTokens(req.user?.claims?.sub);
      
      if (!tokens) {
        return res.status(401).json({ error: 'Non autorisé - connexion Google requise' });
      }
      
      oauth2Client.setCredentials(tokens);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
      
      const event = {
        summary: req.body.title,
        description: req.body.description,
        location: req.body.location,
        start: {
          dateTime: req.body.start,
          timeZone: 'Europe/Paris',
        },
        end: {
          dateTime: req.body.end,
          timeZone: 'Europe/Paris',
        },
        attendees: req.body.attendees || [],
      };
      
      const response = await calendar.events.insert({
        calendarId: 'primary',
        resource: event,
      });
      
      res.json(response.data);
    } catch (error) {
      console.error('Erreur lors de la création de l\'événement:', error);
      res.status(500).json({ error: 'Erreur serveur' });
    }
  });

  // Route pour mettre à jour un événement
  app.put('/api/google/events/:eventId', isAuthenticated, async (req, res) => {
    try {
      const tokens = await getUserTokens(req.user?.claims?.sub);
      
      if (!tokens) {
        return res.status(401).json({ error: 'Non autorisé - connexion Google requise' });
      }
      
      oauth2Client.setCredentials(tokens);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
      
      const event = {
        summary: req.body.title,
        description: req.body.description,
        location: req.body.location,
        start: {
          dateTime: req.body.start,
          timeZone: 'Europe/Paris',
        },
        end: {
          dateTime: req.body.end,
          timeZone: 'Europe/Paris',
        },
        attendees: req.body.attendees || [],
      };
      
      const response = await calendar.events.update({
        calendarId: 'primary',
        eventId: req.params.eventId,
        resource: event,
      });
      
      res.json(response.data);
    } catch (error) {
      console.error('Erreur lors de la mise à jour de l\'événement:', error);
      res.status(500).json({ error: 'Erreur serveur' });
    }
  });

  // Route pour supprimer un événement
  app.delete('/api/google/events/:eventId', isAuthenticated, async (req, res) => {
    try {
      const tokens = await getUserTokens(req.user?.claims?.sub);
      
      if (!tokens) {
        return res.status(401).json({ error: 'Non autorisé - connexion Google requise' });
      }
      
      oauth2Client.setCredentials(tokens);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });
      
      await calendar.events.delete({
        calendarId: 'primary',
        eventId: req.params.eventId,
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error('Erreur lors de la suppression de l\'événement:', error);
      res.status(500).json({ error: 'Erreur serveur' });
    }
  });
}

// Fonction pour récupérer les tokens stockés d'un utilisateur
// À implémenter selon votre système de stockage
async function getUserTokens(userId: string) {
  // Ici, vous devriez récupérer les tokens depuis votre base de données
  // ou système de stockage sécurisé
  // Pour la démonstration, on retourne null
  return null;
}

// Fonction pour sauvegarder les tokens d'un utilisateur
// À implémenter selon votre système de stockage
async function saveUserTokens(userId: string, tokens: any) {
  // Ici, vous devriez sauvegarder les tokens de manière sécurisée
  // associés à l'ID utilisateur
}