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
         "clientId": 456,
         "startDate": "2025-01-01",
         "dueDate": "2025-01-07",
         "duration": 5,
         "completed": false,
         "createdAt": "2025-01-01T12:00:00.000Z",
         "updatedAt": "2025-01-01T12:00:00.000Z"
       }
     }
   }
   ```

## Événements disponibles

### task.created
Déclenché lors de la création d'une nouvelle tâche.

### task.updated
Déclenché lors de la mise à jour d'une tâche existante.
Inclut un champ `changes` avec les modifications apportées.

### task.deleted
Déclenché lors de la suppression d'une tâche.
Contient uniquement l'ID de la tâche supprimée.

## Gestion des Événements Agenda (IMPORTANT)

⚠️ **Problème résolu** : L'application inclut maintenant le champ `calendarEventId` pour éviter la création d'événements en double dans l'agenda.

### Configuration Intelligente pour Google Calendar

#### 1. Pour les nouvelles tâches (`task.created`)
```
Webhook → Google Calendar (Create Event) → HTTP (Save Event ID)
```

**Étapes :**
1. **Module Google Calendar - Créer événement**
   - Titre : `{{data.task.title}}`
   - Description : `{{data.task.description}}`  
   - Date début : `{{data.task.startDate}}`
   - Durée : `{{data.task.duration}}` heures

2. **Module HTTP - Sauvegarder l'ID événement**
   - URL : `PUT https://votre-app.replit.app/api/tasks/{{data.task.id}}`
   - Headers : `Content-Type: application/json`
   - Body : `{"calendarEventId": "{{google_calendar_event_id}}"}`

#### 2. Pour les mises à jour (`task.updated`)
```
Webhook → Filtre → Google Calendar (Update/Create Event)
```

**Configuration du filtre :**
- Si `{{data.task.calendarEventId}}` existe ET n'est pas vide
  → **Mettre à jour** l'événement existant
- Sinon → **Créer** un nouvel événement (puis sauvegarder l'ID)

#### 3. Pour les suppressions (`task.deleted`)  
```
Webhook → Filtre → Google Calendar (Delete Event)
```

**Configuration :**
- Si `{{data.calendarEventId}}` existe → Supprimer l'événement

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