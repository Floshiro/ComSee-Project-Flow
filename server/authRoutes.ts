import { Router } from 'express';
import { authService } from './auth';
import session from 'express-session';
import connectPg from 'connect-pg-simple';

const router = Router();

// Configuration des sessions avec PostgreSQL pour persistance
const sessionTtl = 30 * 24 * 60 * 60 * 1000; // 30 jours
const pgStore = connectPg(session);

export const sessionConfig = {
  store: new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl / 1000, // TTL en secondes pour pg
    tableName: "sessions",
  }),
  secret: process.env.SESSION_SECRET || 'your-secret-key-here',
  resave: false,
  saveUninitialized: false,
  rolling: true, // Reset session expiration on each request (keeps user logged in while active)
  cookie: {
    secure: process.env.NODE_ENV === 'production', // true en production avec HTTPS
    httpOnly: true,
    sameSite: 'lax' as const,
    maxAge: sessionTtl, // 30 jours
  },
};

// Route de connexion
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Nom d\'utilisateur et mot de passe requis' });
    }

    const user = await authService.loginUser(username, password);
    
    if (!user) {
      return res.status(401).json({ message: 'Identifiants invalides' });
    }

    // Créer la session
    req.session.userId = user.id;
    req.session.userRole = user.role;

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Erreur lors de la connexion:', error);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Route de déconnexion (POST)
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Erreur lors de la déconnexion:', err);
      return res.status(500).json({ message: 'Erreur lors de la déconnexion' });
    }
    res.clearCookie('connect.sid');
    res.json({ success: true, message: 'Déconnecté avec succès' });
  });
});

// Route de déconnexion (GET) - pour compatibilité avec Replit Auth
router.get('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error('Erreur lors de la déconnexion:', err);
    }
    res.clearCookie('connect.sid');
    res.redirect('/');
  });
});

// Route pour vérifier la session actuelle
router.get('/me', async (req, res) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ message: 'Non authentifié' });
  }

  try {
    const user = await authService.getUserById(req.session.userId);
    
    if (!user) {
      return res.status(401).json({ message: 'Utilisateur non trouvé' });
    }

    // Synchroniser le rôle de la session avec la base de données
    if (req.session.userRole !== user.role) {
      req.session.userRole = user.role as 'admin' | 'collaborator' | 'client';
    }

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role
    });
  } catch (error) {
    console.error('Erreur lors de la récupération de l\'utilisateur:', error);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Route pour créer un utilisateur (admin seulement)
router.post('/create-user', async (req, res) => {
  // Vérifier si l'utilisateur est admin
  if (!req.session || !req.session.userRole || req.session.userRole !== 'admin') {
    return res.status(403).json({ message: 'Seuls les administrateurs peuvent créer des utilisateurs' });
  }

  try {
    const { username, email, password, firstName, lastName, role } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'Nom d\'utilisateur et mot de passe requis' });
    }

    const user = await authService.createUser({
      username,
      email,
      password,
      firstName,
      lastName,
      role
    });

    if (!user) {
      return res.status(400).json({ message: 'Erreur lors de la création de l\'utilisateur' });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Erreur lors de la création d\'utilisateur:', error);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

export default router;