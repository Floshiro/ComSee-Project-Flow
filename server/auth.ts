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
  private pool: Pool;

  constructor() {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL non définie');
    }
    this.pool = new Pool({ connectionString: process.env.DATABASE_URL });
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

  // Connexion utilisateur
  async loginUser(username: string, password: string): Promise<AuthUser | null> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM users WHERE username = $1',
        [username]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const user = result.rows[0];
      const passwordValid = await this.comparePasswords(password, user.password_hash);

      if (!passwordValid) {
        return null;
      }

      return {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        role: user.role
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
      const hashedPassword = await this.hashPassword(userData.password);
      const userId = `user_${Date.now()}`;

      const result = await this.pool.query(
        'INSERT INTO users (id, username, email, password_hash, first_name, last_name, role) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
        [
          userId,
          userData.username,
          userData.email,
          hashedPassword,
          userData.firstName || '',
          userData.lastName || '',
          userData.role || 'collaborator'
        ]
      );

      const user = result.rows[0];
      return {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        role: user.role
      };
    } catch (error) {
      console.error('Erreur lors de la création d\'utilisateur:', error);
      return null;
    }
  }

  // Récupérer un utilisateur par ID
  async getUserById(id: string): Promise<AuthUser | null> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM users WHERE id = $1',
        [id]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const user = result.rows[0];
      return {
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        role: user.role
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

// Étendre le type Session
declare module 'express-session' {
  interface SessionData {
    userId: string;
    userRole: 'admin' | 'collaborator' | 'client';
  }
}

export const authService = new AuthService();