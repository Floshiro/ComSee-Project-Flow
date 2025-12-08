import { Pool } from '@neondatabase/serverless';
import { scrypt, randomBytes, timingSafeEqual } from 'crypto';
import { promisify } from 'util';
import { Request, Response, NextFunction } from 'express';
import session from 'express-session';

const scryptAsync = promisify(scrypt);

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'admin' | 'collaborator' | 'client';
}

export class AuthService {
  private demoUsers: Map<string, AuthUser & { password: string }>;

  constructor() {
    // Mode démonstration avec utilisateurs en mémoire
    this.demoUsers = new Map();
    
    // Créer les utilisateurs de démonstration
    this.demoUsers.set('admin', {
      id: 'admin-user',
      username: 'admin',
      email: 'florian@com-see.com',
      firstName: 'Florian',
      lastName: 'Acar',
      role: 'admin',
      password: 'admin123'
    });
    
    this.demoUsers.set('demo', {
      id: 'demo-user',
      username: 'demo',
      email: 'demo@com-see.com',
      firstName: 'Demo',
      lastName: 'User',
      role: 'collaborator',
      password: 'demo123'
    });
  }

  // Hacher un mot de passe
  async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const buf = (await scryptAsync(password, salt, 64)) as Buffer;
    return `${buf.toString('hex')}.${salt}`;
  }

  // Vérifier un mot de passe
  async comparePasswords(supplied: string, stored: string): Promise<boolean> {
    const [hashed, salt] = stored.split('.');
    const hashedBuf = Buffer.from(hashed, 'hex');
    const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
    return timingSafeEqual(hashedBuf, suppliedBuf);
  }

  // Connexion utilisateur (mode démonstration)
  async loginUser(username: string, password: string): Promise<AuthUser | null> {
    try {
      const user = this.demoUsers.get(username);
      
      if (!user || user.password !== password) {
        return null;
      }

      // Retourner l'utilisateur sans le mot de passe
      const { password: _, ...userData } = user;
      return userData;
    } catch (error) {
      console.error('Erreur lors de la connexion:', error);
      return null;
    }
  }

  // Créer un utilisateur (mode démonstration)
  async createUser(userData: {
    username: string;
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
    role?: 'admin' | 'collaborator' | 'client';
  }): Promise<AuthUser | null> {
    try {
      const newUser = {
        id: `user-${Date.now()}`,
        username: userData.username,
        email: userData.email,
        firstName: userData.firstName || '',
        lastName: userData.lastName || '',
        role: userData.role || 'collaborator' as const,
        password: userData.password
      };
      
      this.demoUsers.set(userData.username, newUser);
      
      // Retourner l'utilisateur sans le mot de passe
      const { password: _, ...userResponse } = newUser;
      return userResponse;
    } catch (error) {
      console.error('Erreur lors de la création d\'utilisateur:', error);
      return null;
    }
  }

  // Récupérer un utilisateur par ID (mode démonstration)
  async getUserById(id: string): Promise<AuthUser | null> {
    try {
      for (const user of Array.from(this.demoUsers.values())) {
        if (user.id === id) {
          const { password: _, ...userData } = user;
          return userData;
        }
      }
      return null;
    } catch (error) {
      console.error('Erreur lors de la récupération d\'utilisateur:', error);
      return null;
    }
  }
}

// Middleware d'authentification
export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  if (!req.session || !req.session.userId) {
    return res.status(401).json({ message: 'Authentification requise' });
  }
  next();
};

// Middleware pour vérifier le rôle
export const requireRole = (roles: ('admin' | 'collaborator' | 'client')[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.session || !req.session.userRole) {
      return res.status(401).json({ message: 'Authentification requise' });
    }

    if (!roles.includes(req.session.userRole)) {
      return res.status(403).json({ message: 'Accès non autorisé' });
    }

    next();
  };
};

// Middleware pour vérifier le rôle admin (shortcut pour requireRole(['admin']))
export const requireAdmin = requireRole(['admin']);

// Étendre le type Session
declare module 'express-session' {
  interface SessionData {
    userId: string;
    userRole: 'admin' | 'collaborator' | 'client';
  }
}

export const authService = new AuthService();