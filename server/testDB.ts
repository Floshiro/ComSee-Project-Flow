import { Pool } from '@neondatabase/serverless';

// Test simple de connexion à la base de données
async function testDBConnection() {
  try {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL non définie');
    }
    
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    
    // Test de récupération des utilisateurs
    const usersResult = await pool.query('SELECT * FROM users');
    console.log('Utilisateurs trouvés:', usersResult.rows);
    
    // Test de récupération des invitations
    const invitationsResult = await pool.query('SELECT * FROM team_invitations');
    console.log('Invitations trouvées:', invitationsResult.rows);
    
    await pool.end();
    return { users: usersResult.rows, invitations: invitationsResult.rows };
  } catch (error) {
    console.error('Erreur de connexion DB:', error);
    throw error;
  }
}

export { testDBConnection };