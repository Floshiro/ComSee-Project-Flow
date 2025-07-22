# Configuration Make.com - Guide Pas à Pas

## 🚨 PROBLÈME À RÉSOUDRE
**Votre scénario actuel** : Crée un nouvel événement à chaque mise à jour de tâche  
**Solution requise** : Utiliser le `calendarEventId` pour mettre à jour l'événement existant

---

## 📋 VÉRIFICATION RAPIDE

Votre webhook reçoit-il ces données lors d'une mise à jour ?
```json
{
  "event": "task.updated",
  "data": {
    "task": {
      "id": 6,
      "title": "test agenda 2",
      "calendarEventId": "google-event-12345",  ← CETTE VALEUR EXISTE
      "startDate": "2025-07-23T12:45:00.000Z",
      "duration": 6
    }
  }
}
```

Si OUI, le problème est dans votre configuration Make. Suivez le guide ci-dessous.

---

## 🔧 SOLUTION : RECONFIGURATION COMPLÈTE

### ÉTAPE 1 : Supprimer votre scénario actuel
1. Allez dans votre scénario Make.com
2. **Supprimez tous les modules** après le Webhook
3. Nous allons tout recréer correctement

### ÉTAPE 2 : Ajouter un Router
1. Après votre module Webhook, ajoutez un **Router**
2. Créez **4 routes** (pas 1 seule !)

### ÉTAPE 3 : Configurer les 4 Routes

#### 🆕 Route 1 - Nouvelles tâches
**Filtre :**
- `{{1.event}}` Equal to `task.created` OR `{{1.data.eventType}}` Equal to `new`

**Modules :**
1. **Google Calendar** → Create an Event
   - Calendar ID : (sélectionnez votre calendrier)
   - Summary : `{{1.data.task.title}}`
   - Start date & time : `{{1.data.task.startDate}}`
   - End date & time : `{{addMinutes(1.data.task.startDate; multiply(1.data.task.duration; 60))}}`

2. **HTTP** → Make a request  
   - URL : `https://votre-app.replit.app/api/tasks/{{1.data.task.id}}`
   - Method : PUT
   - Headers : `Content-Type: application/json`
   - Body Data : `{"calendarEventId": "{{2.id}}"}`

#### 🔄 Route 2 - Mise à jour AVEC événement existant
**Filtre :**
- `{{1.event}}` Equal to `task.updated`
- AND `{{1.data.task.calendarEventId}}` Not equal to *(vide)*

**Modules :**
1. **Google Calendar** → Update an Event
   - Calendar ID : (votre calendrier)
   - **Event ID** : `{{1.data.task.calendarEventId}}` ⚠️ **CRUCIAL**
   - Summary : `{{1.data.task.title}}`
   - Start date & time : `{{1.data.task.startDate}}`
   - End date & time : `{{addMinutes(1.data.task.startDate; multiply(1.data.task.duration; 60))}}`

#### 🆕 Route 3 - Mise à jour SANS événement existant
**Filtre :**
- `{{1.event}}` Equal to `task.updated`
- AND `{{1.data.task.calendarEventId}}` Equal to *(vide)*

**Modules :** (même que Route 1)
1. Google Calendar → Create an Event
2. HTTP → Make a request (pour sauvegarder l'ID)

#### ❌ Route 4 - Suppression
**Filtre :**
- `{{1.event}}` Equal to `task.deleted`
- AND `{{1.data.calendarEventId}}` Not equal to *(vide)*

**Modules :**
1. **Google Calendar** → Delete an Event
   - Calendar ID : (votre calendrier)
   - Event ID : `{{1.data.calendarEventId}}`

---

## ✅ VALIDATION

Après configuration, testez :

1. **Créer une nouvelle tâche** → Doit créer 1 événement
2. **Modifier la tâche** → Doit mettre à jour le même événement (pas créer nouveau)
3. **Modifier encore** → Doit encore mettre à jour le même événement
4. **Supprimer la tâche** → Doit supprimer l'événement

---

## 🐛 DÉBOGAGE

Si ça ne marche toujours pas :

1. **Vérifiez les logs Make** : Quelle route est prise ?
2. **Vérifiez les filtres** : `{{1.data.task.calendarEventId}}` a-t-il une valeur ?
3. **Testez manuellement** : Forcez l'exécution d'une route spécifique

---

## 🆘 AIDE RAPIDE

**Votre scénario actuel ne fonctionne pas car :**
- Il n'utilise pas le champ `calendarEventId` reçu dans le webhook
- Il crée toujours un nouvel événement au lieu de mettre à jour l'existant

**La solution :**
- Utiliser le Router avec des filtres basés sur `calendarEventId`
- Route différente pour "créer" vs "mettre à jour"