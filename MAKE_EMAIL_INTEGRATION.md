# Configuration de l'intégration Email-to-Task avec Make.com

## Vue d'ensemble

Cette solution utilise Make.com pour automatiser la transformation des emails entrants en tâches SAV dans ProjectFlow. Make.com surveille votre boîte Gmail et envoie chaque nouvel email à ProjectFlow via un webhook sécurisé.

## Prérequis

- Compte Make.com (gratuit jusqu'à 1000 opérations/mois)
- Compte Gmail ou Google Workspace
- Une intégration email configurée dans ProjectFlow (voir Étape 0)
- Application ProjectFlow déployée et accessible

## Configuration étape par étape

### Étape 0 : Configuration dans ProjectFlow (OBLIGATOIRE)

Avant de configurer Make.com, vous DEVEZ créer une intégration email dans ProjectFlow :

1. **Accédez à la page Intégrations Email**
   - Dans ProjectFlow, allez sur `/email-integrations`
   - Cliquez sur "Nouvelle intégration"

2. **Remplissez le formulaire** :
   - **Nom** : `SAV Production` (ou autre nom descriptif)
   - **Email surveillé** : `sav@votreentreprise.com` (l'adresse qui recevra les emails)
   - **Projet destination** : Sélectionnez votre projet SAV
   - **Priorité par défaut** : Moyenne
   - **Statut par défaut** : À faire
   - **Secret webhook** : Auto-généré (un UUID unique)

3. **Copiez les informations nécessaires** :
   - ✅ **URL webhook** : Cliquez sur "Copier URL webhook"
   - ✅ **Secret webhook** : Cliquez sur "Copier secret"
   - ⚠️ Conservez ces deux informations, vous en aurez besoin dans Make.com

### Étape 1 : Créer un scénario Make.com

1. **Connexion à Make.com**
   - Allez sur [make.com](https://make.com)
   - Connectez-vous ou créez un compte
   - Cliquez sur "Create a new scenario"

2. **Donner un nom au scénario**
   - Nom : "ProjectFlow - Email vers SAV"
   - Description : "Transforme les emails sav@votreentreprise.com en tâches automatiquement"

### Étape 2 : Configurer le trigger Gmail

1. **Ajouter le module Gmail**
   - Cliquez sur le "+" pour ajouter un module
   - Recherchez "Gmail"
   - Sélectionnez **"Watch Emails"** (pas "Search emails")

2. **Connecter votre compte Gmail**
   - Cliquez sur "Add" pour créer une nouvelle connexion
   - Sélectionnez votre compte Google
   - Autorisez l'accès à Gmail

3. **Configurer le trigger**
   ```
   Folder: INBOX
   
   Criteria:
   - To: sav@votreentreprise.com (remplacez par votre email surveillé)
   - Is Unread: Yes
   
   Maximum number of results: 10
   Mark message(s) as read when fetched: Yes (recommandé)
   ```

⚠️ **Important** : L'adresse email dans "To" DOIT correspondre EXACTEMENT à l'email configuré dans ProjectFlow (Étape 0).

### Étape 3 : Configurer le webhook HTTP sécurisé

1. **Ajouter le module HTTP**
   - Cliquez sur le "+" après le module Gmail
   - Recherchez "HTTP"
   - Sélectionnez **"Make a request"**

2. **Configuration de la requête**
   ```
   URL: [Collez l'URL webhook copiée depuis ProjectFlow]
   Exemple: https://votre-app.replit.app/api/email-integrations/webhook
   
   Method: POST
   
   Headers (2 headers obligatoires):
   ```

3. **Premier header : Content-Type**
   - Cliquez sur "Add item" dans Headers
   - Name: `Content-Type`
   - Value: `application/json`

4. **Deuxième header : Signature HMAC (SÉCURITÉ)**
   - Cliquez sur "Add item" dans Headers
   - Name: `X-Webhook-Signature`
   - Value: ⚠️ **Voir section suivante pour calculer la signature**

5. **Calculer la signature HMAC**
   
   La signature est un HMAC SHA256 du body JSON. Utilisez la formule Make.com suivante :
   
   ```
   {{sha256(toString({"to":"{{1.to}}","from":"{{1.from}}","subject":"{{1.subject}}","body":"{{1.text}}","html":"{{1.html}}","messageId":"{{1.messageId}}"}); "COLLEZ_VOTRE_SECRET_ICI"; "hex")}}
   ```
   
   **Remplacez** `COLLEZ_VOTRE_SECRET_ICI` par le secret webhook copié depuis ProjectFlow (Étape 0).
   
   **Exemple complet** :
   ```
   {{sha256(toString({"to":"{{1.to}}","from":"{{1.from}}","subject":"{{1.subject}}","body":"{{1.text}}","html":"{{1.html}}","messageId":"{{1.messageId}}"}); "a1b2c3d4-e5f6-7890-abcd-ef1234567890"; "hex")}}
   ```

6. **Body Type et contenu**
   ```
   Body Type: Raw
   
   Request content (copiez exactement) :
   {
     "to": "{{1.to}}",
     "from": "{{1.from}}",
     "subject": "{{1.subject}}",
     "body": "{{1.text}}",
     "html": "{{1.html}}",
     "messageId": "{{1.messageId}}"
   }
   ```

⚠️ **CRITIQUE** : Le contenu du body DOIT être IDENTIQUE entre la signature et le request content. Si vous modifiez le JSON, recalculez la signature avec le nouveau JSON.

### Étape 4 : Test et activation

1. **Tester le scénario**
   - Cliquez sur "Run once" en bas à gauche
   - Envoyez un email de test à l'adresse surveillée
   - Attendez quelques secondes que Make.com détecte l'email

2. **Vérifier les résultats**
   - ✅ Le module Gmail doit montrer l'email récupéré
   - ✅ Le module HTTP doit afficher `Status: 201 Created`
   - ✅ Dans ProjectFlow, une nouvelle tâche doit apparaître dans le projet SAV

3. **Activer le scénario**
   - Si le test est réussi, activez le scénario avec le bouton **ON**
   - Make.com vérifiera automatiquement les nouveaux emails :
     - Plan gratuit : toutes les 15 minutes
     - Plan payant : toutes les 1-5 minutes

### Étape 5 : Gestion avancée (optionnelle)

1. **Ajouter un label Gmail après traitement**
   - Après le module HTTP, ajoutez un module Gmail "Add a Label to an Email"
   - Sélectionnez l'email : `{{1.id}}`
   - Label : `ProjectFlow/Traité` (créez-le d'abord dans Gmail si nécessaire)

2. **Notifications en cas d'erreur**
   - Ajoutez un module Email après le HTTP
   - Condition : `{{2.statusCode}} != 201`
   - Envoyez un email d'alerte à l'admin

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