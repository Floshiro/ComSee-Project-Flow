# Configuration de l'intégration email avec Google Workspace

## Vue d'ensemble

Cette documentation explique comment configurer l'intégration entre votre liste mail Google Workspace (pro@com-see.com) et le système ProjectFlow pour la conversion automatique des emails en tâches SAV.

## Configuration requise

- Accès administrateur à Google Workspace
- Compte avec permissions pour configurer les règles email
- URL du webhook ProjectFlow : `https://votre-domaine.replit.app/api/email/webhook`

## Méthodes d'intégration

### Méthode 1 : Transfert automatique avec Google Apps Script

1. **Créer un Google Apps Script**
   - Aller sur [script.google.com](https://script.google.com)
   - Créer un nouveau projet
   - Remplacer le code par défaut par le script ci-dessous

2. **Script de transfert automatique**
```javascript
function processEmails() {
  const WEBHOOK_URL = 'https://votre-domaine.replit.app/api/email/webhook';
  const TARGET_EMAIL = 'pro@com-see.com';
  
  // Rechercher les emails non lus dans la boîte de réception
  const threads = GmailApp.search(`to:${TARGET_EMAIL} is:unread`);
  
  threads.forEach(thread => {
    const messages = thread.getMessages();
    
    messages.forEach(message => {
      if (message.isUnread()) {
        const emailData = {
          from: message.getFrom(),
          to: message.getTo(),
          subject: message.getSubject(),
          text: message.getPlainBody(),
          html: message.getBody(),
          messageId: message.getId(),
          date: message.getDate().toISOString()
        };
        
        // Envoyer vers le webhook ProjectFlow
        try {
          const response = UrlFetchApp.fetch(WEBHOOK_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            payload: JSON.stringify(emailData)
          });
          
          if (response.getResponseCode() === 200) {
            // Marquer comme lu et ajouter un label
            message.markRead();
            
            // Optionnel : ajouter un label "Traité par ProjectFlow"
            const label = GmailApp.getUserLabelByName('ProjectFlow/Traité') || 
                         GmailApp.createLabel('ProjectFlow/Traité');
            thread.addLabel(label);
            
            console.log(`Email traité avec succès: ${message.getSubject()}`);
          }
        } catch (error) {
          console.error('Erreur lors de l\'envoi vers ProjectFlow:', error);
        }
      }
    });
  });
}

// Fonction pour configurer le déclencheur automatique
function setupTrigger() {
  // Supprimer les anciens déclencheurs
  ScriptApp.getProjectTriggers().forEach(trigger => {
    if (trigger.getHandlerFunction() === 'processEmails') {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  
  // Créer un nouveau déclencheur toutes les 5 minutes
  ScriptApp.newTrigger('processEmails')
    .timeBased()
    .everyMinutes(5)
    .create();
}
```

3. **Configuration du déclencheur**
   - Exécuter la fonction `setupTrigger()` une fois
   - Autoriser les permissions Gmail demandées
   - Le script s'exécutera automatiquement toutes les 5 minutes

### Méthode 2 : Règles de transfert Gmail

1. **Créer une règle de transfert**
   - Dans Gmail, aller dans Paramètres > Filtres et adresses bloquées
   - Créer un filtre pour les emails envoyés à pro@com-see.com
   - Configurer l'action "Transférer vers" une adresse email spéciale

2. **Adresse email de webhook**
   - Utiliser un service comme Mailgun, SendGrid, ou Zapier
   - Configurer ces services pour envoyer les emails reçus vers notre webhook

### Méthode 3 : Integration avec des services tiers

#### Zapier Integration
1. Créer un Zap avec Gmail comme déclencheur
2. Filtrer les emails envoyés à pro@com-see.com
3. Configurer l'action Webhook vers ProjectFlow

#### Microsoft Power Automate
1. Créer un flux avec Gmail comme déclencheur
2. Ajouter une action HTTP POST vers notre webhook

## Configuration dans ProjectFlow

### Variables d'environnement
```bash
# URL de base de l'application
WEBHOOK_BASE_URL=https://votre-domaine.replit.app

# Email cible pour le SAV
SAV_EMAIL=pro@com-see.com

# Projet SAV (créé automatiquement)
SAV_PROJECT_NAME=SAV
```

### Test de l'intégration

1. **Via l'interface d'administration**
   - Aller sur `/email-integration`
   - Utiliser les boutons de test
   - Vérifier que les emails apparaissent dans la liste

2. **Via l'API directement**
```bash
curl -X POST https://votre-domaine.replit.app/api/email/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "from": "client@example.com",
    "to": "pro@com-see.com",
    "subject": "Test d intégration",
    "text": "Message de test",
    "messageId": "test-123@example.com"
  }'
```

## Sécurité et bonnes pratiques

### Authentification du webhook
- Considérer l'ajout d'un token d'authentification
- Vérifier l'origine des requêtes webhook
- Mettre en place des limites de débit

### Gestion des erreurs
- Logs détaillés pour le debugging
- Retry automatique en cas d'échec
- Notification en cas de problème persistant

### Monitoring
- Surveiller le nombre d'emails traités
- Alertes en cas de dysfonctionnement
- Métriques de performance

## Dépannage

### Problèmes courants

1. **Emails non traités**
   - Vérifier les permissions Google Apps Script
   - Contrôler les logs du webhook
   - Valider l'URL du webhook

2. **Doublons de tâches**
   - Vérifier l'unicité des messageId
   - Contrôler les déclencheurs multiples
   - Logs de déduplication

3. **Formatage des emails**
   - Tester avec différents clients email
   - Vérifier l'encodage des caractères spéciaux
   - Validation du HTML vs texte brut

## Support et maintenance

### Logs et monitoring
- Consulter les logs dans l'interface d'administration
- Utiliser les outils de développement du navigateur
- Analyser les réponses de l'API

### Mises à jour
- Suivre les changements de l'API Google
- Mettre à jour les scripts selon les nouvelles versions
- Tester après chaque modification

---

**Note importante :** Cette intégration nécessite une configuration technique. Contactez votre administrateur système ou développeur pour la mise en place initiale.