# Intégration Webhook Make.com pour ProjectFlow

## Vue d'ensemble

ProjectFlow envoie automatiquement des webhooks à Make.com chaque fois qu'une tâche est créée, mise à jour ou supprimée. Cette intégration permet de synchroniser les tâches avec vos scénarios Make pour une gestion automatisée de l'agenda.

## Configuration

### 1. Variables d'environnement

Ajoutez ces variables dans votre fichier `.env` ou dans la configuration Replit :

```env
MAKE_WEBHOOK_URL=https://hook.eu1.make.com/votre-webhook-url
WEBHOOK_SECRET=votre_secret_optionnel
```

### 2. Configuration Make.com

1. **Créer un nouveau scénario**
   - Connectez-vous à Make.com
   - Créez un nouveau scénario
   - Ajoutez un module "Webhooks" → "Custom webhook"

2. **Configurer le webhook**
   - Copiez l'URL du webhook généré par Make
   - Ajoutez cette URL à la variable `MAKE_WEBHOOK_URL`
   - Optionnel : configurez un secret pour sécuriser les webhooks

3. **Structure des données reçues**
   ```json
   {
     "event": "task.created",
     "timestamp": "2025-01-01T12:00:00.000Z",
     "data": {
       "task": {
         "id": 123,
         "title": "Nouvelle tâche",
         "description": "Description de la tâche",
         "status": "todo",
         "priority": "medium",
         "projectId": 1,
         "assigneeId": "user-123",
         "clientId": "Entreprise Alpha",
         "startDate": "2025-01-01",
         "dueDate": "2025-01-07",
         "duration": 5,
         "completed": false,
         "calendarEventId": "google-event-123",
         "createdAt": "2025-01-01T12:00:00.000Z",
         "updatedAt": "2025-01-01T12:00:00.000Z"
       },
       "eventType": "new",
       "isNewEvent": true
     }
   }
   ```

## Événements disponibles

### task.created
Déclenché lors de la création d'une nouvelle tâche.
- `eventType`: "new"
- `isNewEvent`: true

### task.updated
Déclenché lors de la mise à jour d'une tâche existante.
Inclut un champ `changes` avec les modifications apportées.
- `eventType`: "modification"
- `isNewEvent`: false

### task.deleted
Déclenché lors de la suppression d'une tâche.
Contient uniquement l'ID de la tâche supprimée et le `calendarEventId` pour supprimer l'événement agenda correspondant.

## 🚨 RÉSOLUTION DU PROBLÈME DE DOUBLONS AGENDA

**SYMPTÔME** : Les mises à jour de tâches créent de nouveaux événements au lieu de modifier l'existant  
**CAUSE** : Le scénario Make.com n'utilise pas le champ `calendarEventId` pour identifier l'événement existant  
**SOLUTION** : Configuration correcte du Router et des filtres dans Make.com

### 🔧 Configuration Make.com ÉTAPE PAR ÉTAPE

#### ÉTAPE 1 : Structure du Scénario
```
Webhook → Router (3 routes) → Google Calendar + HTTP
```

#### ÉTAPE 2 : Configuration du Router
Créez **3 routes** avec ces filtres :

**Route 1 - Nouvelles tâches**
- Filtre : `{{event}} = "task.created"`
- Action : Créer événement + Sauvegarder ID

**Route 2A - Mise à jour (événement existe)**  
- Filtre : `{{event}} = "task.updated"` ET `{{data.task.calendarEventId}}` n'est pas vide
- Action : **Mettre à jour** l'événement existant

**Route 2B - Mise à jour (pas d'événement)**
- Filtre : `{{event}} = "task.updated"` ET `{{data.task.calendarEventId}}` est vide  
- Action : Créer nouvel événement + Sauvegarder ID

**Route 3 - Suppression**
- Filtre : `{{event}} = "task.deleted"` ET `{{data.calendarEventId}}` n'est pas vide
- Action : Supprimer l'événement

#### ÉTAPE 3 : Modules Google Calendar

**Pour Route 1 et 2B (Créer événement) :**
1. Module : "Google Calendar" → "Create an Event"
2. Champs :
   - Calendar ID : Votre calendrier
   - Summary : `{{data.task.title}}`
   - Description : `{{data.task.description}}`
   - Start Date/Time : `{{data.task.startDate}}`  
   - End Date/Time : Calculé avec `{{data.task.startDate}}` + `{{data.task.duration}}` heures

**Pour Route 2A (Mettre à jour événement) :**
1. Module : "Google Calendar" → "Update an Event"  
2. Champs :
   - Calendar ID : Votre calendrier
   - **Event ID** : `{{data.task.calendarEventId}}` ⚠️ **CRUCIAL**
   - Summary : `{{data.task.title}}`
   - Description : `{{data.task.description}}`
   - Start Date/Time : `{{data.task.startDate}}`
   - End Date/Time : Calculé avec durée

**Pour Route 3 (Supprimer événement) :**
1. Module : "Google Calendar" → "Delete an Event"
2. Champs :
   - Calendar ID : Votre calendrier
   - **Event ID** : `{{data.calendarEventId}}` ⚠️ **CRUCIAL**

#### ÉTAPE 4 : Sauvegarder l'ID (Routes 1 et 2B)
Après création d'événement, ajouter :
1. Module : "HTTP" → "Make a Request"
2. URL : `https://votre-app.replit.app/api/tasks/{{data.task.id}}`
3. Method : PUT  
4. Headers : `Content-Type: application/json`
5. Body : `{"calendarEventId": "{{EVENT_ID_FROM_GOOGLE}}"}`

### Autres Exemples d'utilisation

### 1. Notification par email prioritaire

### 2. Envoyer une notification par email

```
Webhook → Router → Email (Send)
```

Conditions :
- Si `event` = "task.created"
- Et `data.task.priority` = "high"

### 3. Mettre à jour un CRM

```
Webhook → Router → CRM (Update Record)
```

Utilisez `data.task.clientId` pour identifier le client.

## Sécurité

### Vérification de signature

Si vous configurez `WEBHOOK_SECRET`, Make recevra une signature dans l'en-tête `X-Webhook-Signature`.

Vérifiez la signature dans Make avec ce code :
```javascript
const crypto = require('crypto');
const signature = headers['X-Webhook-Signature'];
const expectedSignature = 'sha256=' + crypto
  .createHmac('sha256', 'VOTRE_SECRET')
  .update(JSON.stringify(body))
  .digest('hex');

if (signature !== expectedSignature) {
  throw new Error('Signature invalide');
}
```

## Test de l'intégration

1. Accédez à l'interface d'administration dans ProjectFlow
2. Allez dans "Webhooks Make"
3. Cliquez sur "Envoyer Test"
4. Vérifiez que Make reçoit le webhook de test

## Dépannage

### Le webhook n'arrive pas dans Make
- Vérifiez que `MAKE_WEBHOOK_URL` est correctement configuré
- Testez l'URL directement avec un outil comme Postman
- Vérifiez les logs de ProjectFlow pour les erreurs

### Données manquantes
- Assurez-vous que tous les champs requis sont mappés dans Make
- Vérifiez la structure JSON reçue dans l'historique Make

### Webhook en double
- Make peut recevoir le même webhook plusieurs fois
- Utilisez l'ID de la tâche pour déduplication

## Support

Pour toute question ou problème :
1. Consultez les logs dans l'interface ProjectFlow
2. Vérifiez l'historique des webhooks dans Make
3. Testez avec des données simples d'abord