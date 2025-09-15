# Configuration Make.com - Transformation d'Emails en Tâches SAV

## Vue d'ensemble
Ce guide explique comment configurer un scénario Make.com pour transformer automatiquement les emails reçus sur **prod@com-see.com** en tâches dans le projet **SAV** de ProjectFlow.

## Prérequis
- Un compte Make.com actif
- L'accès à la boîte email prod@com-see.com
- L'URL de votre application ProjectFlow

## Configuration étape par étape

### Étape 1 : Créer un nouveau scénario Make.com

1. Connectez-vous à Make.com
2. Créez un nouveau scénario
3. Donnez-lui un nom descriptif : "Email vers Tâches SAV"

### Étape 2 : Configurer le module Email

1. **Ajouter un module Email**
   - Choisissez votre service email (Gmail, Outlook, IMAP générique)
   - Pour Gmail : Module "Gmail > Watch Emails"
   - Pour IMAP : Module "Email > Watch Emails"

2. **Configuration de la connexion**
   - Créez une nouvelle connexion
   - Pour Gmail : Autorisez l'accès à votre compte Google
   - Pour IMAP : 
     - Serveur : votre serveur IMAP
     - Port : 993 (SSL) ou 143 (non-SSL)
     - Email : prod@com-see.com
     - Mot de passe : votre mot de passe

3. **Configuration du filtre**
   - Dossier : INBOX
   - Critères : Tous les emails non lus
   - Marquer comme lu après traitement : Oui
   - Nombre maximum de résultats : 10

### Étape 3 : Ajouter le module HTTP

1. **Ajouter un module HTTP**
   - Sélectionnez "HTTP > Make a request"

2. **⚠️ CONFIGURATION CRITIQUE - TRÈS IMPORTANT ⚠️**
   ```
   URL : https://[votre-domaine].replit.app/api/email/webhook
   Method : POST
   Headers :
     - Content-Type : application/json
   Body type : Raw  ⚠️ (PAS JSON - c'est CRUCIAL)
   Content type : application/json
   ```

3. **Mapping des données**
   **COPIEZ EXACTEMENT ce JSON dans le champ "Request content" :**
   ```json
   {
     "date": "{{now}}",
     "Sujet": "{{1.subject}}",
     "email": "{{1.from.email}}",
     "texte": "{{1.text}}"
   }
   ```

   **⚠️ ATTENTION - Points CRITIQUES :**
   - **Body type DOIT être "Raw"** et NON PAS "JSON"
   - **Les noms de champs sont sensibles à la casse** :
     - `Sujet` avec S majuscule (pas "subject")
     - `email` en minuscules (pas "from")
     - `texte` en minuscules (pas "text")
   - **Variables Make.com** :
     - `{{1.subject}}` : Sujet de l'email
     - `{{1.from.email}}` : Email de l'expéditeur
     - `{{1.text}}` : Contenu texte de l'email
     - `{{now}}` : Date/heure actuelle

### Étape 4 : Gestion des pièces jointes (optionnel)

Si votre module email récupère les pièces jointes :

1. **Ajouter un module Iterator**
   - Insérez un module "Flow Control > Iterator" entre le module Email et HTTP
   - Configurez-le pour itérer sur les attachments de l'email
   - Champ à itérer : `{{1.attachments[]}}` ou similaire selon votre module email

2. **Modifier le mapping HTTP**
   - Les pièces jointes seront traitées une par une dans l'itérateur
   - Mappez les données de chaque pièce jointe dans le tableau `attachments`
   - Les fichiers seront automatiquement sauvegardés et attachés à la tâche

### Étape 5 : Configuration avancée (optionnel)

1. **Ajouter un filtre entre les modules**
   - Condition : L'email est destiné à prod@com-see.com
   - Filtre : `{{1.to}} contains "prod@com-see.com"`

2. **Gestion des erreurs**
   - Ajoutez un module "Error handler" après le HTTP
   - Configurez pour recevoir une notification en cas d'échec

3. **Planification**
   - Configurez l'exécution : Toutes les 5-15 minutes
   - Ou : Instantané si votre service email supporte les webhooks

### Étape 6 : Test de l'intégration

1. **Test depuis ProjectFlow**
   - Utilisez l'endpoint de test : `POST /api/email/test`
   - Cela créera une tâche de test dans le projet SAV

2. **Test depuis Make.com**
   - Cliquez sur "Run once" dans votre scénario
   - Envoyez un email test à prod@com-see.com
   - Vérifiez que la tâche est créée dans ProjectFlow

## Format des données attendues

### Données reçues par ProjectFlow (Structure JSON obligatoire)

```json
{
  "date": "2025-09-15T07:20:48.000Z",
  "Sujet": "Problème avec mon site",
  "email": "client@example.com",
  "texte": "Contenu texte de l'email"
}
```

**Champs obligatoires :**
- `date` : Date ISO 8601
- `Sujet` : Sujet de l'email (S majuscule)
- `email` : Adresse email de l'expéditeur
- `texte` : Contenu texte de l'email

**Avec pièces jointes (optionnel) :**
```json
{
  "date": "2025-09-15T07:20:48.000Z",
  "Sujet": "Problème avec mon site",
  "email": "client@example.com",
  "texte": "Contenu texte de l'email",
  "attachments": [
    {
      "filename": "capture-ecran.png",
      "content": "base64_encoded_content_here",
      "contentType": "image/png",
      "size": 125430
    }
  ]
}
```

### Réponse de ProjectFlow

**Succès :**
```json
{
  "success": true,
  "message": "Email traité avec succès. Tâche créée: 123",
  "taskId": 123
}
```

**Erreur :**
```json
{
  "success": false,
  "message": "Description de l'erreur"
}
```

## Traitement des emails

### Ce qui se passe côté ProjectFlow :

1. **Réception du webhook** : L'API reçoit les données de l'email
2. **Validation** : Vérification que l'email est bien destiné à prod@com-see.com
3. **Recherche du projet SAV** : Le système trouve automatiquement le projet SAV
4. **Création de la tâche** :
   - Titre : Sujet de l'email (nettoyé)
   - Description : Corps de l'email formaté avec les infos de l'expéditeur
   - Statut : "À faire"
   - Priorité : "Moyenne"
   - Projet : SAV
   - Pièces jointes : Sauvegardées dans le dossier `uploads/` et liées à la tâche
5. **Enregistrement** : L'email est enregistré dans la base de données
6. **Réponse** : Make.com reçoit la confirmation avec l'ID de la tâche

## Dépannage

### L'email n'est pas transformé en tâche

1. **Vérifiez l'URL du webhook**
   - Assurez-vous que l'URL est correcte et accessible
   - Format : `https://[votre-app].replit.app/api/email/webhook`

2. **Vérifiez le format des données**
   - Le JSON doit contenir au minimum : `from`, `to`, `subject`, `text`
   - L'adresse `to` doit être exactement `prod@com-see.com`

3. **Vérifiez le projet SAV**
   - Un projet nommé "SAV" doit exister dans ProjectFlow
   - Le projet doit être actif

### Erreur 500 du serveur

- Consultez les logs de l'application
- Vérifiez que le projet SAV existe
- Assurez-vous que la base de données est accessible

### Les emails sont traités plusieurs fois

- Configurez le module email pour marquer les messages comme lus
- Utilisez le champ `messageId` pour éviter les doublons

## Exemples de scénarios avancés

### Ajouter une priorité selon le sujet

Ajoutez un module "Tools > Set variable" entre Email et HTTP :

```javascript
if ({{1.subject}}.includes("URGENT")) {
  priority = "high";
} else if ({{1.subject}}.includes("Important")) {
  priority = "medium";
} else {
  priority = "low";
}
```

### Notification Slack après création

Ajoutez un module Slack après le HTTP :
- Condition : Seulement si `{{2.success}} = true`
- Message : "Nouvelle tâche SAV #{{2.taskId}} créée depuis l'email de {{1.from}}"

## Support

Pour toute question ou problème :
1. Vérifiez les logs dans ProjectFlow
2. Testez avec l'endpoint `/api/email/test`
3. Consultez l'historique d'exécution dans Make.com