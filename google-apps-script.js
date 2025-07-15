/**
 * Script Google Apps Script pour l'intégration email ProjectFlow
 * 
 * Ce script traite automatiquement les emails reçus sur pro@com-see.com
 * et les envoie vers ProjectFlow pour créer des tâches SAV
 */

// Configuration - À modifier selon votre environnement
const CONFIG = {
  WEBHOOK_URL: 'https://votre-domaine.replit.app/api/email/webhook',
  TARGET_EMAIL: 'pro@com-see.com',
  PROCESSED_LABEL: 'ProjectFlow/Traité',
  ERROR_LABEL: 'ProjectFlow/Erreur',
  SEARCH_QUERY: 'to:pro@com-see.com is:unread',
  MAX_EMAILS_PER_RUN: 10 // Limite pour éviter les timeouts
};

/**
 * Fonction principale appelée par le déclencheur
 */
function processEmails() {
  console.log('=== Début du traitement des emails ===');
  
  try {
    // Rechercher les emails non lus
    const threads = GmailApp.search(CONFIG.SEARCH_QUERY, 0, CONFIG.MAX_EMAILS_PER_RUN);
    console.log(`Nombre de threads trouvés: ${threads.length}`);
    
    if (threads.length === 0) {
      console.log('Aucun email à traiter');
      return;
    }
    
    // Créer les labels si nécessaire
    const processedLabel = getOrCreateLabel(CONFIG.PROCESSED_LABEL);
    const errorLabel = getOrCreateLabel(CONFIG.ERROR_LABEL);
    
    let processed = 0;
    let errors = 0;
    
    // Traiter chaque thread
    threads.forEach(thread => {
      const messages = thread.getMessages();
      
      messages.forEach(message => {
        if (message.isUnread()) {
          try {
            const success = processMessage(message);
            
            if (success) {
              message.markRead();
              thread.addLabel(processedLabel);
              processed++;
              console.log(`Email traité: ${message.getSubject()}`);
            } else {
              thread.addLabel(errorLabel);
              errors++;
              console.error(`Erreur lors du traitement: ${message.getSubject()}`);
            }
          } catch (error) {
            console.error(`Erreur lors du traitement du message: ${error.message}`);
            thread.addLabel(errorLabel);
            errors++;
          }
        }
      });
    });
    
    console.log(`=== Traitement terminé - Succès: ${processed}, Erreurs: ${errors} ===`);
    
  } catch (error) {
    console.error('Erreur générale lors du traitement:', error);
    
    // Optionnel : Envoyer une notification d'erreur
    if (error.message.includes('quota') || error.message.includes('limit')) {
      console.log('Limite de quota atteinte, arrêt du traitement');
    }
  }
}

/**
 * Traite un message individuel
 */
function processMessage(message) {
  try {
    // Extraire les données du message
    const emailData = {
      from: message.getFrom(),
      to: message.getTo(),
      subject: message.getSubject(),
      text: message.getPlainBody(),
      html: message.getBody(),
      messageId: message.getId(),
      date: message.getDate().toISOString(),
      threadId: message.getThread().getId()
    };
    
    // Nettoyer le sujet et le corps
    emailData.subject = cleanSubject(emailData.subject);
    emailData.text = cleanBody(emailData.text);
    
    // Envoyer vers ProjectFlow
    const response = UrlFetchApp.fetch(CONFIG.WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'GoogleAppsScript/ProjectFlow-Integration'
      },
      payload: JSON.stringify(emailData),
      muteHttpExceptions: true
    });
    
    const statusCode = response.getResponseCode();
    const responseText = response.getContentText();
    
    if (statusCode === 200) {
      console.log(`Email envoyé avec succès: ${JSON.parse(responseText).message}`);
      return true;
    } else {
      console.error(`Erreur HTTP ${statusCode}: ${responseText}`);
      return false;
    }
    
  } catch (error) {
    console.error('Erreur lors de l\'envoi vers ProjectFlow:', error);
    return false;
  }
}

/**
 * Nettoie le sujet de l'email
 */
function cleanSubject(subject) {
  return subject
    .replace(/^(Re:|RE:|Fwd:|FWD:)\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Nettoie le corps de l'email
 */
function cleanBody(body) {
  return body
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Crée ou récupère un label Gmail
 */
function getOrCreateLabel(labelName) {
  let label = GmailApp.getUserLabelByName(labelName);
  if (!label) {
    label = GmailApp.createLabel(labelName);
    console.log(`Label créé: ${labelName}`);
  }
  return label;
}

/**
 * Configuration du déclencheur automatique
 */
function setupTrigger() {
  // Supprimer les anciens déclencheurs
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(trigger => {
    if (trigger.getHandlerFunction() === 'processEmails') {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  
  // Créer un nouveau déclencheur toutes les 5 minutes
  ScriptApp.newTrigger('processEmails')
    .timeBased()
    .everyMinutes(5)
    .create();
  
  console.log('Déclencheur configuré pour s\'exécuter toutes les 5 minutes');
}

/**
 * Test manuel de l'intégration
 */
function testIntegration() {
  console.log('=== Test de l\'intégration ===');
  
  const testData = {
    from: 'test@example.com',
    to: 'pro@com-see.com',
    subject: 'Test d\'intégration Google Apps Script',
    text: 'Ceci est un test d\'intégration depuis Google Apps Script.',
    messageId: `test-${Date.now()}@apps-script.test`,
    date: new Date().toISOString(),
    threadId: 'test-thread'
  };
  
  try {
    const response = UrlFetchApp.fetch(CONFIG.WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'GoogleAppsScript/ProjectFlow-Test'
      },
      payload: JSON.stringify(testData),
      muteHttpExceptions: true
    });
    
    const statusCode = response.getResponseCode();
    const responseText = response.getContentText();
    
    console.log(`Status: ${statusCode}`);
    console.log(`Response: ${responseText}`);
    
    if (statusCode === 200) {
      console.log('Test réussi !');
    } else {
      console.error('Test échoué');
    }
    
  } catch (error) {
    console.error('Erreur lors du test:', error);
  }
}

/**
 * Fonction de nettoyage des labels (utilitaire)
 */
function cleanupLabels() {
  const labelsToClean = [CONFIG.PROCESSED_LABEL, CONFIG.ERROR_LABEL];
  
  labelsToClean.forEach(labelName => {
    const label = GmailApp.getUserLabelByName(labelName);
    if (label) {
      const threads = label.getThreads();
      console.log(`Nettoyage du label ${labelName}: ${threads.length} threads`);
      
      // Optionnel : supprimer le label des anciens threads
      // threads.forEach(thread => thread.removeLabel(label));
    }
  });
}

/**
 * Fonction pour obtenir des statistiques
 */
function getStats() {
  const processedLabel = GmailApp.getUserLabelByName(CONFIG.PROCESSED_LABEL);
  const errorLabel = GmailApp.getUserLabelByName(CONFIG.ERROR_LABEL);
  
  const stats = {
    processed: processedLabel ? processedLabel.getThreads().length : 0,
    errors: errorLabel ? errorLabel.getThreads().length : 0,
    unread: GmailApp.search(CONFIG.SEARCH_QUERY).length
  };
  
  console.log('Statistiques:', stats);
  return stats;
}