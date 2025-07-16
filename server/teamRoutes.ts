import { Router } from 'express';
import { teamStorage } from './teamStorage';
import { testDBConnection } from './testDB';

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

// Créer un nouvel utilisateur
router.post('/users', async (req, res) => {
  try {
    const userData = req.body;
    const newUser = await teamStorage.createUser(userData);
    res.status(201).json(newUser);
  } catch (error) {
    console.error('Erreur lors de la création de l\'utilisateur:', error);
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

export default router;