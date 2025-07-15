# Configuration de l'intégration email avec Make.com

## Vue d'ensemble

Cette solution utilise Make.com (anciennement Integromat) pour automatiser le transfert des emails reçus sur `pro@com-see.com` vers ProjectFlow. C'est une solution no-code beaucoup plus simple que Google Apps Script.

## Prérequis

- Compte Make.com (gratuit jusqu'à 1000 opérations/mois)
- Accès administrateur à Google Workspace
- Application ProjectFlow déployée et accessible

## Configuration étape par étape

### Étape 1 : Créer un scénario Make.com

1. **Connexion à Make.com**
   - Allez sur [make.com](https://make.com)
   - Connectez-vous ou créez un compte
   - Cliquez sur "Créer un scénario"

2. **Donner un nom au scénario**
   - Nom : "ProjectFlow Email Integration"
   - Description : "Convertit les emails pro@com-see.com en tâches SAV"

### Étape 2 : Configurer le déclencheur Gmail

1. **Ajouter le module Gmail**
   - Cliquez sur le "+" pour ajouter un module
   - Recherchez "Gmail" et sélectionnez-le
   - Choisissez "Watch emails"

2. **Configurer la connexion Gmail**
   - Connectez votre compte Google Workspace
   - Autorisez l'accès à Gmail

3. **Paramètres du déclencheur**
   ```
   Folder: INBOX
   Criteria: 
   - To: pro@com-see.com
   - Labels: UNREAD
   Maximum number of emails: 10
   ```

### Étape 3 : Ajouter le filtre (optionnel)

1. **Ajouter un filtre**
   - Cliquez sur le "+" après Gmail
   - Choisissez "Filter"

2. **Condition du filtre**
   ```
   Condition: {{1.to}} contains "pro@com-see.com"
   ```

### Étape 4 : Configurer le webhook vers ProjectFlow

1. **Ajouter le module HTTP**
   - Cliquez sur le "+" après le filtre
   - Recherchez "HTTP" et sélectionnez "Make a request"

2. **Configuration de la requête**
   ```
   URL: https://votre-domaine.replit.app/api/email/webhook
   Method: POST
   Headers:
     Content-Type: application/json
   Body Type: Raw
   ```

3. **Corps de la requête JSON**
   ```json
   {
     "from": "{{1.from}}",
     "to": "{{1.to}}",
     "subject": "{{1.subject}}",
     "text": "{{1.text}}",
     "html": "{{1.html}}",
     "messageId": "{{1.messageId}}",
     "date": "{{1.date}}"
   }
   ```

### Étape 5 : Ajouter la gestion des réponses

1. **Ajouter un module conditionnel**
   - Après le module HTTP, ajoutez un "Router"
   - Créez deux branches : "Success" et "Error"

2. **Branche Success (Status 200)**
   - Condition : `{{4.statusCode}} = 200`
   - Ajouter un module Gmail "Update an email"
   - Marquer comme lu : `Mark as read: Yes`
   - Ajouter un label : `Add labels: ProjectFlow/Traité`

3. **Branche Error (Status != 200)**
   - Condition : `{{4.statusCode}} != 200`
   - Ajouter un module Gmail "Update an email"
   - Ajouter un label : `Add labels: ProjectFlow/Erreur`

### Étape 6 : Configuration avancée

1. **Paramètres du scénario**
   - Fréquence : Toutes les 5 minutes
   - Traitement séquentiel : Activé
   - Gestion des erreurs : Stopper le scénario en cas d'erreur

2. **Limitations**
   - Nombre maximum d'emails par exécution : 10
   - Timeout : 40 secondes

### Étape 7 : Test et activation

1. **Tester le scénario**
   - Cliquez sur "Run once"
   - Envoyez un email de test à pro@com-see.com
   - Vérifiez que l'email est traité correctement

2. **Activer le scénario**
   - Cliquez sur "ON" pour activer l'automatisation
   - Le scénario s'exécutera automatiquement

## Modèle de scénario Make.com

### Structure du scénario
```
[Gmail: Watch emails] 
    ↓
[Filter: pro@com-see.com] 
    ↓
[HTTP: POST to ProjectFlow] 
    ↓
[Router]
    ├── Success → [Gmail: Mark as read + Add label]
    └── Error → [Gmail: Add error label]
```

### Mapping des données
| Champ Gmail | Champ ProjectFlow | Make Variable |
|-------------|------------------|---------------|
| From | from | {{1.from}} |
| To | to | {{1.to}} |
| Subject | subject | {{1.subject}} |
| Text Content | text | {{1.text}} |
| HTML Content | html | {{1.html}} |
| Message ID | messageId | {{1.messageId}} |
| Date | date | {{1.date}} |

## Surveillance et maintenance

### Monitoring Make.com
- Tableau de bord Make.com pour voir les exécutions
- Logs détaillés de chaque opération
- Statistiques d'utilisation et d'erreurs

### Notifications d'erreur
- Configurer des alertes par email en cas d'échec
- Webhook de notification vers un canal Slack (optionnel)

### Optimisation des performances
- Ajuster la fréquence selon le volume d'emails
- Optimiser les filtres pour réduire les opérations inutiles
- Utiliser la mise en cache pour éviter les doublons

## Avantages de Make.com

✅ **Interface visuelle** : Configuration par glisser-déposer
✅ **Pas de code** : Aucune programmation requise
✅ **Monitoring intégré** : Tableau de bord avec logs
✅ **Gestion d'erreurs** : Retry automatique et notifications
✅ **Évolutif** : Facile d'ajouter de nouvelles fonctionnalités
✅ **Maintenance** : Mises à jour automatiques des connecteurs

## Coûts

- **Plan gratuit** : 1000 opérations/mois
- **Plan Core** : 10 000 opérations/mois (9€/mois)
- **Plan Pro** : 40 000 opérations/mois (16€/mois)

*Note : Une opération = un email traité*

## Dépannage

### Problèmes courants

**Erreur : "Webhook non accessible"**
- Vérifier que l'URL ProjectFlow est correcte
- Tester l'URL manuellement avec curl

**Erreur : "Permissions Gmail insuffisantes"**
- Reconnecter le compte Google Workspace
- Vérifier les permissions d'accès Gmail

**Emails non traités**
- Vérifier que le scénario est activé
- Contrôler les filtres Gmail
- Consulter les logs Make.com

**Dépassement du quota**
- Réduire la fréquence d'exécution
- Optimiser les filtres pour traiter moins d'emails
- Upgrader le plan Make.com si nécessaire

---

Cette solution Make.com est beaucoup plus accessible et maintenable que Google Apps Script, tout en offrant les mêmes fonctionnalités d'automatisation !