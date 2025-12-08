import { Pool } from '@neondatabase/serverless';
import { nanoid } from 'nanoid';

export interface TeamMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'admin' | 'collaborator' | 'client';
  projectPermissions: number[];
  spacePermissions: number[];
  joinedAt: string;
}

export interface TeamInvitationData {
  id: number;
  email: string;
  role: 'admin' | 'collaborator' | 'client';
  status: 'pending' | 'accepted' | 'expired';
  invitedBy: string;
  createdAt: string;
  expiresAt: string;
}

export class TeamStorage {
  private pool: Pool;

  constructor() {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL non définie');
    }
    this.pool = new Pool({ connectionString: process.env.DATABASE_URL });
  }

  // Récupérer tous les utilisateurs
  async getAllUsers(): Promise<TeamMember[]> {
    try {
      const result = await this.pool.query('SELECT * FROM users');
      console.log('Données utilisateurs récupérées:', result.rows);
      return result.rows.map(user => ({
        id: user.id,
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        email: user.email || '',
        role: user.role as 'admin' | 'collaborator' | 'client',
        projectPermissions: [1], // Par défaut
        spacePermissions: [1], // Par défaut
        joinedAt: user.created_at?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0]
      }));
    } catch (error) {
      console.error('Erreur lors de la récupération des utilisateurs:', error);
      return [];
    }
  }

  // Créer un utilisateur
  async createUser(userData: Omit<TeamMember, 'id' | 'joinedAt'>): Promise<TeamMember> {
    try {
      const newUserId = nanoid();
      const result = await this.pool.query(
        'INSERT INTO users (id, first_name, last_name, email, role) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [newUserId, userData.firstName, userData.lastName, userData.email, userData.role]
      );
      
      const user = result.rows[0];
      return {
        id: user.id,
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        email: user.email || '',
        role: user.role as 'admin' | 'collaborator' | 'client',
        projectPermissions: userData.projectPermissions,
        spacePermissions: userData.spacePermissions,
        joinedAt: user.created_at?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0]
      };
    } catch (error) {
      console.error('Erreur lors de la création de l\'utilisateur:', error);
      throw error;
    }
  }

  // Mettre à jour un utilisateur
  async updateUser(id: string, userData: Partial<TeamMember>): Promise<TeamMember> {
    try {
      const result = await this.pool.query(
        'UPDATE users SET first_name = $1, last_name = $2, email = $3, role = $4, updated_at = NOW() WHERE id = $5 RETURNING *',
        [userData.firstName, userData.lastName, userData.email, userData.role, id]
      );

      if (result.rows.length === 0) {
        throw new Error('Utilisateur non trouvé');
      }

      const user = result.rows[0];
      return {
        id: user.id,
        firstName: user.first_name || '',
        lastName: user.last_name || '',
        email: user.email || '',
        role: user.role as 'admin' | 'collaborator' | 'client',
        projectPermissions: userData.projectPermissions || [1],
        spacePermissions: userData.spacePermissions || [1],
        joinedAt: user.created_at?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0]
      };
    } catch (error) {
      console.error('Erreur lors de la mise à jour de l\'utilisateur:', error);
      throw error;
    }
  }

  // Supprimer un utilisateur
  async deleteUser(id: string): Promise<void> {
    try {
      await this.pool.query('DELETE FROM users WHERE id = $1', [id]);
    } catch (error) {
      console.error('Erreur lors de la suppression de l\'utilisateur:', error);
      throw error;
    }
  }

  // Créer une invitation
  async createInvitation(invitationData: {
    email: string;
    role: 'admin' | 'collaborator' | 'client';
    invitedBy: string;
  }): Promise<TeamInvitationData> {
    try {
      const token = nanoid();
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 jours

      const result = await this.pool.query(
        'INSERT INTO team_invitations (email, role, invited_by, token, expires_at, status) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
        [invitationData.email, invitationData.role, invitationData.invitedBy, token, expiresAt, 'pending']
      );

      const invitation = result.rows[0];
      return {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role as 'admin' | 'collaborator' | 'client',
        status: invitation.status as 'pending' | 'accepted' | 'expired',
        invitedBy: invitation.invited_by,
        createdAt: invitation.created_at?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0],
        expiresAt: invitation.expires_at.toISOString().split('T')[0]
      };
    } catch (error) {
      console.error('Erreur lors de la création de l\'invitation:', error);
      throw error;
    }
  }

  // Récupérer toutes les invitations
  async getInvitations(): Promise<TeamInvitationData[]> {
    try {
      const result = await this.pool.query('SELECT * FROM team_invitations');
      console.log('Données invitations récupérées:', result.rows);
      return result.rows.map(invitation => ({
        id: invitation.id,
        email: invitation.email,
        role: invitation.role as 'admin' | 'collaborator' | 'client',
        status: invitation.status as 'pending' | 'accepted' | 'expired',
        invitedBy: invitation.invited_by,
        createdAt: invitation.created_at?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0],
        expiresAt: invitation.expires_at.toISOString().split('T')[0]
      }));
    } catch (error) {
      console.error('Erreur lors de la récupération des invitations:', error);
      return [];
    }
  }

  // Supprimer une invitation
  async deleteInvitation(id: number): Promise<void> {
    try {
      await this.pool.query('DELETE FROM team_invitations WHERE id = $1', [id]);
    } catch (error) {
      console.error('Erreur lors de la suppression de l\'invitation:', error);
      throw error;
    }
  }

  // Récupérer une invitation par ID
  async getInvitationById(id: number): Promise<TeamInvitationData | null> {
    try {
      const result = await this.pool.query('SELECT * FROM team_invitations WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        return null;
      }
      const invitation = result.rows[0];
      return {
        id: invitation.id,
        email: invitation.email,
        role: invitation.role as 'admin' | 'collaborator' | 'client',
        status: invitation.status as 'pending' | 'accepted' | 'expired',
        invitedBy: invitation.invited_by,
        createdAt: invitation.created_at?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0],
        expiresAt: invitation.expires_at.toISOString().split('T')[0]
      };
    } catch (error) {
      console.error('Erreur lors de la récupération de l\'invitation:', error);
      throw error;
    }
  }

  // Mettre à jour le statut d'une invitation
  async updateInvitationStatus(id: number, status: 'pending' | 'accepted' | 'expired'): Promise<void> {
    try {
      await this.pool.query(
        'UPDATE team_invitations SET status = $1, updated_at = NOW() WHERE id = $2',
        [status, id]
      );
    } catch (error) {
      console.error('Erreur lors de la mise à jour du statut de l\'invitation:', error);
      throw error;
    }
  }
}

export const teamStorage = new TeamStorage();