import { Router, Request, Response } from 'express';
import { randomBytes } from 'crypto';
import { db } from './db';
import { users, tasks } from '@shared/schema';
import { eq } from 'drizzle-orm';
import { getGoogleCalendarService } from './services/googleCalendarService';
import type { AuthUser } from './auth';
import { encryptToken, decryptToken } from './encryption';

const router = Router();

// Extend Express Request to include user
declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

// Middleware pour convertir session en user (mode démo)
router.use((req: any, res, next) => {
  if (req.session?.userId && !req.user) {
    req.user = {
      id: req.session.userId,
      username: req.session.username || 'demo',
      email: req.session.email || 'demo@example.com',
      firstName: req.session.firstName || 'Demo',
      lastName: req.session.lastName || 'User',
      role: req.session.userRole || 'collaborator',
    };
  }
  next();
});

/**
 * GET /api/google/auth
 * Initie le flux d'authentification OAuth2 Google Calendar
 */
router.get('/auth', (req: any, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Générer un state token aléatoire et le stocker dans la session
    const stateToken = randomBytes(32).toString('hex');
    req.session.googleOAuthState = stateToken;
    req.session.googleOAuthUserId = req.user.id;

    // Construire le redirect URI dynamiquement à partir de la requête
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.get('host');
    const dynamicRedirectUri = `${protocol}://${host}/api/google/callback`;
    
    // Stocker le redirect URI dans la session pour le callback
    req.session.googleOAuthRedirectUri = dynamicRedirectUri;

    const googleCalendarService = getGoogleCalendarService();
    const authUrl = googleCalendarService.getAuthUrl(stateToken, dynamicRedirectUri);

    console.log('[Google OAuth] Generated auth URL:', authUrl);
    console.log('[Google OAuth] Dynamic Redirect URI:', dynamicRedirectUri);

    res.json({ authUrl });
  } catch (error) {
    console.error('Error generating Google auth URL:', error);
    res.status(500).json({ error: 'Failed to generate authentication URL' });
  }
});

/**
 * GET /api/google/callback
 * Callback OAuth2 après l'authentification Google
 */
router.get('/callback', async (req: any, res: Response) => {
  try {
    const { code, state } = req.query;

    if (!code || typeof code !== 'string') {
      return res.status(400).json({ error: 'Authorization code is required' });
    }

    if (!state || typeof state !== 'string') {
      return res.redirect('/calendar?google_auth=error');
    }

    // Valider le state token contre la session (protection CSRF)
    if (!req.session.googleOAuthState || req.session.googleOAuthState !== state) {
      console.error('OAuth state mismatch - possible CSRF attack');
      return res.redirect('/calendar?google_auth=error');
    }

    // Récupérer l'ID utilisateur depuis la session (validé)
    const userId = req.session.googleOAuthUserId;
    if (!userId) {
      console.error('No user ID in session');
      return res.redirect('/calendar?google_auth=error');
    }

    // Récupérer le type d'auth (calendar ou drive)
    const authType = req.session.googleOAuthType || 'calendar';
    
    // Récupérer le redirect URI stocké dans la session
    const storedRedirectUri = req.session.googleOAuthRedirectUri;

    // Nettoyer la session
    delete req.session.googleOAuthState;
    delete req.session.googleOAuthUserId;
    delete req.session.googleOAuthType;
    delete req.session.googleOAuthRedirectUri;

    const googleCalendarService = getGoogleCalendarService();

    // Échanger le code contre des tokens (avec le même redirect URI utilisé pour l'auth)
    const tokens = await googleCalendarService.getTokensFromCode(code, storedRedirectUri);

    if (!tokens.access_token) {
      throw new Error('No access token received');
    }

    // Chiffrer et sauvegarder les tokens dans la base de données
    const expiryDate = tokens.expiry_date 
      ? new Date(tokens.expiry_date) 
      : new Date(Date.now() + 3600000); // 1 heure par défaut

    await db
      .update(users)
      .set({
        googleAccessToken: encryptToken(tokens.access_token),
        googleRefreshToken: tokens.refresh_token ? encryptToken(tokens.refresh_token) : undefined,
        googleTokenExpiry: expiryDate,
      })
      .where(eq(users.id, userId));

    // Rediriger selon le type d'auth
    if (authType === 'drive') {
      res.redirect('/batch-image-generator?drive_auth=success');
    } else {
      res.redirect('/calendar?google_auth=success');
    }
  } catch (error) {
    console.error('Error in Google OAuth callback:', error);
    // Déterminer où rediriger en cas d'erreur
    const authType = req.session?.googleOAuthType || 'calendar';
    delete req.session?.googleOAuthState;
    delete req.session?.googleOAuthUserId;
    delete req.session?.googleOAuthType;
    
    if (authType === 'drive') {
      res.redirect('/batch-image-generator?drive_auth=error');
    } else {
      res.redirect('/calendar?google_auth=error');
    }
  }
});

/**
 * GET /api/google/drive-callback
 * Callback OAuth2 spécifique pour Google Drive
 */
router.get('/drive-callback', async (req: any, res: Response) => {
  try {
    const { code, state } = req.query;

    if (!code || typeof code !== 'string') {
      return res.redirect('/batch-image-generator?drive_auth=error&reason=no_code');
    }

    // state contient l'ID utilisateur
    const userId = state as string;
    if (!userId) {
      console.error('No user ID in state');
      return res.redirect('/batch-image-generator?drive_auth=error&reason=no_user');
    }

    const googleCalendarService = getGoogleCalendarService();

    // Échanger le code contre des tokens
    const tokens = await googleCalendarService.getTokensFromCode(code);

    if (!tokens.access_token) {
      throw new Error('No access token received');
    }

    // Chiffrer et sauvegarder les tokens dans la base de données
    const expiryDate = tokens.expiry_date 
      ? new Date(tokens.expiry_date) 
      : new Date(Date.now() + 3600000); // 1 heure par défaut

    await db
      .update(users)
      .set({
        googleAccessToken: encryptToken(tokens.access_token),
        googleRefreshToken: tokens.refresh_token ? encryptToken(tokens.refresh_token) : undefined,
        googleTokenExpiry: expiryDate,
      })
      .where(eq(users.id, userId));

    // Rediriger vers le générateur d'images avec succès
    res.redirect('/batch-image-generator?drive_auth=success');
  } catch (error) {
    console.error('Error in Google Drive OAuth callback:', error);
    res.redirect('/batch-image-generator?drive_auth=error');
  }
});

/**
 * GET /api/google/status
 * Vérifie si l'utilisateur est connecté à Google Calendar
 */
router.get('/status', async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, req.user.id))
      .limit(1);

    const isConnected = !!(user?.googleAccessToken);
    const hasRefreshToken = !!(user?.googleRefreshToken);

    res.json({ 
      isConnected, 
      hasRefreshToken,
      tokenExpiry: user?.googleTokenExpiry || null,
    });
  } catch (error) {
    console.error('Error checking Google Calendar status:', error);
    res.status(500).json({ error: 'Failed to check status' });
  }
});

/**
 * POST /api/google/sync-task/:taskId
 * Synchronise une tâche spécifique vers Google Calendar
 */
router.post('/sync-task/:taskId', async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const taskId = parseInt(req.params.taskId);
    if (isNaN(taskId)) {
      return res.status(400).json({ error: 'Invalid task ID' });
    }

    // Vérifier que la tâche appartient bien à l'utilisateur connecté
    const [task] = await db
      .select()
      .from(tasks)
      .where(eq(tasks.id, taskId))
      .limit(1);

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    if (task.assigneeId !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden - You can only sync your own tasks' });
    }

    // Récupérer les tokens de l'utilisateur
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, req.user.id))
      .limit(1);

    // Déchiffrer les tokens
    const decryptedAccessToken = decryptToken(user?.googleAccessToken);
    const decryptedRefreshToken = decryptToken(user?.googleRefreshToken);

    if (!decryptedAccessToken) {
      return res.status(400).json({ error: 'Google Calendar not connected' });
    }

    const googleCalendarService = getGoogleCalendarService();

    // Vérifier si le token a expiré et le rafraîchir si nécessaire
    let accessToken = decryptedAccessToken;
    if (user.googleTokenExpiry && new Date() > user.googleTokenExpiry) {
      if (!decryptedRefreshToken) {
        return res.status(401).json({ error: 'Token expired and no refresh token available' });
      }

      const newTokens = await googleCalendarService.refreshAccessToken(decryptedRefreshToken);
      accessToken = newTokens.access_token!;

      // Chiffrer et mettre à jour les tokens dans la base de données
      const newExpiry = newTokens.expiry_date 
        ? new Date(newTokens.expiry_date) 
        : new Date(Date.now() + 3600000);

      await db
        .update(users)
        .set({
          googleAccessToken: encryptToken(accessToken),
          googleTokenExpiry: newExpiry,
        })
        .where(eq(users.id, req.user.id));
    }

    // Synchroniser la tâche
    const eventId = await googleCalendarService.syncTaskToGoogleCalendar(
      taskId,
      accessToken,
      decryptedRefreshToken || undefined
    );

    res.json({ success: true, eventId });
  } catch (error: any) {
    console.error('Error syncing task to Google Calendar:', error);
    res.status(500).json({ 
      error: 'Failed to sync task',
      details: error.message 
    });
  }
});

/**
 * POST /api/google/sync-all
 * Synchronise toutes les tâches de l'utilisateur vers Google Calendar
 */
router.post('/sync-all', async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Récupérer les tokens de l'utilisateur
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, req.user.id))
      .limit(1);

    // Déchiffrer les tokens
    const decryptedAccessToken = decryptToken(user?.googleAccessToken);
    const decryptedRefreshToken = decryptToken(user?.googleRefreshToken);

    if (!decryptedAccessToken) {
      return res.status(400).json({ error: 'Google Calendar not connected' });
    }

    const googleCalendarService = getGoogleCalendarService();

    // Vérifier si le token a expiré et le rafraîchir si nécessaire
    let accessToken = decryptedAccessToken;
    if (user.googleTokenExpiry && new Date() > user.googleTokenExpiry) {
      if (!decryptedRefreshToken) {
        return res.status(401).json({ error: 'Token expired and no refresh token available' });
      }

      const newTokens = await googleCalendarService.refreshAccessToken(decryptedRefreshToken);
      accessToken = newTokens.access_token!;

      // Chiffrer et mettre à jour les tokens dans la base de données
      const newExpiry = newTokens.expiry_date 
        ? new Date(newTokens.expiry_date) 
        : new Date(Date.now() + 3600000);

      await db
        .update(users)
        .set({
          googleAccessToken: encryptToken(accessToken),
          googleTokenExpiry: newExpiry,
        })
        .where(eq(users.id, req.user.id));
    }

    // Synchroniser toutes les tâches
    const syncedCount = await googleCalendarService.syncAllTasksToGoogleCalendar(
      req.user.id,
      accessToken,
      decryptedRefreshToken || undefined
    );

    res.json({ success: true, syncedCount });
  } catch (error: any) {
    console.error('Error syncing all tasks to Google Calendar:', error);
    res.status(500).json({ 
      error: 'Failed to sync tasks',
      details: error.message 
    });
  }
});

/**
 * GET /api/google/events
 * Récupère les événements depuis Google Calendar (synchronisation bidirectionnelle)
 */
router.get('/events', async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { timeMin, timeMax } = req.query;

    // Récupérer les tokens de l'utilisateur
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, req.user.id))
      .limit(1);

    // Déchiffrer les tokens
    const decryptedAccessToken = decryptToken(user?.googleAccessToken);
    const decryptedRefreshToken = decryptToken(user?.googleRefreshToken);

    if (!decryptedAccessToken) {
      return res.json({ events: [], connected: false });
    }

    const googleCalendarService = getGoogleCalendarService();

    // Vérifier si le token a expiré et le rafraîchir si nécessaire
    let accessToken = decryptedAccessToken;
    if (user.googleTokenExpiry && new Date() > user.googleTokenExpiry) {
      if (!decryptedRefreshToken) {
        return res.json({ events: [], connected: false, error: 'Token expired' });
      }

      try {
        const newTokens = await googleCalendarService.refreshAccessToken(decryptedRefreshToken);
        accessToken = newTokens.access_token!;

        // Chiffrer et mettre à jour les tokens dans la base de données
        const newExpiry = newTokens.expiry_date 
          ? new Date(newTokens.expiry_date) 
          : new Date(Date.now() + 3600000);

        await db
          .update(users)
          .set({
            googleAccessToken: encryptToken(accessToken),
            googleTokenExpiry: newExpiry,
          })
          .where(eq(users.id, req.user.id));
      } catch (refreshError) {
        console.error('[Google Calendar] Token refresh failed:', refreshError);
        return res.json({ events: [], connected: false, error: 'Token refresh failed' });
      }
    }

    // Récupérer les événements
    const events = await googleCalendarService.fetchEventsFromGoogle(
      accessToken,
      decryptedRefreshToken || undefined,
      timeMin ? new Date(timeMin as string) : undefined,
      timeMax ? new Date(timeMax as string) : undefined
    );

    res.json({ events, connected: true });
  } catch (error: any) {
    console.error('Error fetching Google Calendar events:', error);
    res.status(500).json({ 
      error: 'Failed to fetch events',
      details: error.message 
    });
  }
});

/**
 * POST /api/google/disconnect
 * Déconnecte Google Calendar
 */
router.post('/disconnect', async (req: Request, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    await db
      .update(users)
      .set({
        googleAccessToken: null,
        googleRefreshToken: null,
        googleTokenExpiry: null,
      })
      .where(eq(users.id, req.user.id));

    res.json({ success: true });
  } catch (error) {
    console.error('Error disconnecting Google Calendar:', error);
    res.status(500).json({ error: 'Failed to disconnect' });
  }
});

export default router;
