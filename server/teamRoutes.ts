import { Router } from 'express';
import { teamStorage } from './teamStorage';
import { testDBConnection } from './testDB';
import { authService } from './auth';

const router = Router();

// Test de connexion à la base de données
router.get('/test', async (req, res) => {
  try {
    const data = await testDBConnection();
    res.json(data);
  } catch (error) {
    console.error('Erreur lors du test de connexion:', error);
    res.status(500).json({ message: 'Erreur de connexion à la base de données' });
  }
});

// Récupérer tous les utilisateurs de l'équipe
router.get('/users', async (req, res) => {
  try {
    const users = await teamStorage.getAllUsers();
    res.json(users);
  } catch (error) {
    console.error('Erreur lors de la récupération des utilisateurs:', error);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Créer un nouvel utilisateur avec login et mot de passe
router.post('/users', async (req, res) => {
  try {
    const { username, email, password, firstName, lastName, role } = req.body;
    
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'Username, email et mot de passe sont obligatoires' });
    }
    
    const newUser = await authService.createUser({
      username,
      email,
      password,
      firstName: firstName || '',
      lastName: lastName || '',
      role: role || 'collaborator'
    });
    
    if (!newUser) {
      return res.status(500).json({ message: 'Erreur lors de la création de l\'utilisateur' });
    }
    
    res.status(201).json({
      id: newUser.id,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      email: newUser.email,
      role: newUser.role,
      projectPermissions: [],
      spacePermissions: [],
      joinedAt: new Date().toISOString().split('T')[0]
    });
  } catch (error: any) {
    console.error('Erreur lors de la création de l\'utilisateur:', error);
    if (error.code === '23505') {
      return res.status(400).json({ message: 'Un utilisateur avec cet email ou username existe déjà' });
    }
    res.status(500).json({ message: 'Erreur lors de la création de l\'utilisateur' });
  }
});

// Mettre à jour un utilisateur
router.put('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const userData = req.body;
    const updatedUser = await teamStorage.updateUser(id, userData);
    res.json(updatedUser);
  } catch (error) {
    console.error('Erreur lors de la mise à jour de l\'utilisateur:', error);
    res.status(500).json({ message: 'Erreur lors de la mise à jour de l\'utilisateur' });
  }
});

// Supprimer un utilisateur
router.delete('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await teamStorage.deleteUser(id);
    res.status(204).send();
  } catch (error) {
    console.error('Erreur lors de la suppression de l\'utilisateur:', error);
    res.status(500).json({ message: 'Erreur lors de la suppression de l\'utilisateur' });
  }
});

// Créer une invitation
router.post('/invitations', async (req, res) => {
  try {
    const invitationData = req.body;
    const newInvitation = await teamStorage.createInvitation(invitationData);
    res.status(201).json(newInvitation);
  } catch (error) {
    console.error('Erreur lors de la création de l\'invitation:', error);
    res.status(500).json({ message: 'Erreur lors de la création de l\'invitation' });
  }
});

// Récupérer toutes les invitations
router.get('/invitations', async (req, res) => {
  try {
    const invitations = await teamStorage.getInvitations();
    res.json(invitations);
  } catch (error) {
    console.error('Erreur lors de la récupération des invitations:', error);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Supprimer une invitation
router.delete('/invitations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await teamStorage.deleteInvitation(parseInt(id));
    res.status(204).send();
  } catch (error) {
    console.error('Erreur lors de la suppression de l\'invitation:', error);
    res.status(500).json({ message: 'Erreur lors de la suppression de l\'invitation' });
  }
});

// Récupérer une invitation spécifique par ID
router.get('/invitations/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const invitation = await teamStorage.getInvitationById(parseInt(id));
    if (!invitation) {
      return res.status(404).json({ message: 'Invitation non trouvée' });
    }
    res.json(invitation);
  } catch (error) {
    console.error('Erreur lors de la récupération de l\'invitation:', error);
    res.status(500).json({ message: 'Erreur serveur' });
  }
});

// Accepter une invitation et créer un compte utilisateur
router.post('/invitations/:id/accept', async (req, res) => {
  try {
    const { id } = req.params;
    const { firstName, lastName, password } = req.body;
    
    // Récupérer l'invitation
    const invitation = await teamStorage.getInvitationById(parseInt(id));
    if (!invitation) {
      return res.status(404).json({ message: 'Invitation non trouvée' });
    }
    
    // Vérifier si l'invitation est encore valide
    if (invitation.status !== 'pending') {
      return res.status(400).json({ message: 'Cette invitation a déjà été utilisée ou a expiré' });
    }
    
    // Vérifier si l'invitation n'a pas expiré
    if (new Date(invitation.expiresAt) < new Date()) {
      return res.status(400).json({ message: 'Cette invitation a expiré' });
    }
    
    // Créer l'utilisateur
    const newUser = await teamStorage.createUser({
      firstName: firstName || invitation.email.split('@')[0],
      lastName: lastName || '',
      email: invitation.email,
      role: invitation.role,
      projectPermissions: [],
      spacePermissions: []
    });
    
    // Mettre à jour le statut de l'invitation
    await teamStorage.updateInvitationStatus(parseInt(id), 'accepted');
    
    res.json({ 
      success: true, 
      message: 'Invitation acceptée avec succès',
      user: newUser 
    });
  } catch (error) {
    console.error('Erreur lors de l\'acceptation de l\'invitation:', error);
    res.status(500).json({ message: 'Erreur lors de l\'acceptation de l\'invitation' });
  }
});

export default router;