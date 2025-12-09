import { Pool } from '@neondatabase/serverless';
import { scrypt, randomBytes, timingSafeEqual } from 'crypto';
import { promisify } from 'util';
import { Request, Response, NextFunction } from 'express';
import session from 'express-session';
import { db } from './db';
import { users } from '@shared/schema';
import { eq, or } from 'drizzle-orm';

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
  constructor() {}

  // Hacher un mot de passe
  async hashPassword(password: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const buf = (await scryptAsync(password, salt, 64)) as Buffer;
    return `${buf.toString('hex')}.${salt}`;
  }

  // Vérifier un mot de passe
  async comparePasswords(supplied: string, stored: string): Promise<boolean> {
    try {
      const [hashed, salt] = stored.split('.');
      if (!hashed || !salt) return false;
      const hashedBuf = Buffer.from(hashed, 'hex');
      const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
      return timingSafeEqual(hashedBuf, suppliedBuf);
    } catch (error) {
      console.error('Erreur de comparaison de mot de passe:', error);
      return false;
    }
  }

  // Connexion utilisateur (vérifie dans la base de données)
  async loginUser(usernameOrEmail: string, password: string): Promise<AuthUser | null> {
    try {
      // Chercher l'utilisateur par username ou email
      const [user] = await db.select().from(users).where(
        or(
          eq(users.username, usernameOrEmail),
          eq(users.email, usernameOrEmail)
        )
      );
      
      if (!user) {
        console.log('Utilisateur non trouvé:', usernameOrEmail);
        return null;
      }

      // Vérifier le mot de passe
      if (!user.passwordHash) {
        console.log('Pas de mot de passe configuré pour:', usernameOrEmail);
        return null;
      }

      const isValid = await this.comparePasswords(password, user.passwordHash);
      if (!isValid) {
        console.log('Mot de passe invalide pour:', usernameOrEmail);
        return null;
      }

      // Retourner l'utilisateur
      return {
        id: user.id,
        username: (user.username || user.email) as string,
        email: user.email as string,
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        role: user.role as 'admin' | 'collaborator' | 'client'
      };
    } catch (error) {
      console.error('Erreur lors de la connexion:', error);
      return null;
    }
  }

  // Créer un utilisateur
  async createUser(userData: {
    username: string;
    email: string;
    password: string;
    firstName?: string;
    lastName?: string;
    role?: 'admin' | 'collaborator' | 'client';
  }): Promise<AuthUser | null> {
    try {
      const passwordHash = await this.hashPassword(userData.password);
      
      const [newUser] = await db.insert(users).values({
        id: `user-${Date.now()}-${randomBytes(4).toString('hex')}`,
        username: userData.username,
        email: userData.email,
        passwordHash,
        firstName: userData.firstName || null,
        lastName: userData.lastName || null,
        role: userData.role || 'collaborator'
      }).returning();
      
      return {
        id: newUser.id,
        username: (newUser.username || newUser.email) as string,
        email: newUser.email as string,
        firstName: newUser.firstName || '',
        lastName: newUser.lastName || '',
        role: newUser.role as 'admin' | 'collaborator' | 'client'
      };
    } catch (error) {
      console.error('Erreur lors de la création d\'utilisateur:', error);
      return null;
    }
  }

  // Mettre à jour le mot de passe d'un utilisateur
  async setUserPassword(userId: string, password: string): Promise<boolean> {
    try {
      const passwordHash = await this.hashPassword(password);
      await db.update(users)
        .set({ passwordHash })
        .where(eq(users.id, userId));
      return true;
    } catch (error) {
      console.error('Erreur lors de la mise à jour du mot de passe:', error);
      return false;
    }
  }

  // Récupérer un utilisateur par ID
  async getUserById(id: string): Promise<AuthUser | null> {
    try {
      const [user] = await db.select().from(users).where(eq(users.id, id));
      
      if (!user) return null;

      return {
        id: user.id,
        username: (user.username || user.email) as string,
        email: user.email as string,
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        role: user.role as 'admin' | 'collaborator' | 'client'
      };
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
