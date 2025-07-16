import { authService } from './auth';

// Script pour créer les utilisateurs de démonstration
async function createDemoUsers() {
  try {
    console.log('Création des utilisateurs de démonstration...');

    // Créer l'administrateur
    const admin = await authService.createUser({
      username: 'admin',
      email: 'admin@com-see.com',
      password: 'admin123',
      firstName: 'Admin',
      lastName: 'Système',
      role: 'admin'
    });

    if (admin) {
      console.log('✓ Administrateur créé:', admin.username);
    }

    // Créer la collaboratrice
    const marie = await authService.createUser({
      username: 'marie',
      email: 'marie.dupont@com-see.com',
      password: 'marie123',
      firstName: 'Marie',
      lastName: 'Dupont',
      role: 'collaborator'
    });

    if (marie) {
      console.log('✓ Collaboratrice créée:', marie.username);
    }

    // Créer le client
    const jean = await authService.createUser({
      username: 'jean',
      email: 'jean.martin@client.com',
      password: 'jean123',
      firstName: 'Jean',
      lastName: 'Martin',
      role: 'client'
    });

    if (jean) {
      console.log('✓ Client créé:', jean.username);
    }

    console.log('✓ Tous les utilisateurs de démonstration ont été créés avec succès !');
  } catch (error) {
    console.error('Erreur lors de la création des utilisateurs:', error);
  }
}

// Exécuter si ce script est appelé directement
if (require.main === module) {
  createDemoUsers().then(() => {
    console.log('Script terminé.');
    process.exit(0);
  });
}

export { createDemoUsers };