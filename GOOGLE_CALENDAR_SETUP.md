# Configuration Google Calendar - Guide d'intégration

## 1. Configuration initiale Google Cloud Console

### Étape 1 : Créer un projet Google Cloud
1. Allez sur [Google Cloud Console](https://console.cloud.google.com/)
2. Créez un nouveau projet ou sélectionnez un projet existant
3. Notez l'ID du projet

### Étape 2 : Activer l'API Google Calendar
1. Dans la console Google Cloud, allez dans "API et Services" > "Bibliothèque"
2. Recherchez "Google Calendar API"
3. Cliquez sur "Activer"

### Étape 3 : Configurer l'écran de consentement OAuth
1. Allez dans "API et Services" > "Écran de consentement OAuth"
2. Choisissez "Externe" pour les utilisateurs publics
3. Remplissez les informations requises :
   - Nom de l'application : "ProjectFlow Calendar"
   - Email d'assistance utilisateur : votre email
   - Domaine autorisé : votre domaine Replit
4. Ajoutez les scopes nécessaires :
   - `https://www.googleapis.com/auth/calendar`
   - `https://www.googleapis.com/auth/calendar.events`

### Étape 4 : Créer des identifiants OAuth 2.0
1. Allez dans "API et Services" > "Identifiants"
2. Cliquez sur "Créer des identifiants" > "ID client OAuth 2.0"
3. Choisissez "Application Web"
4. Configurez les URI :
   - URI de redirection autorisés : `https://votre-domaine.replit.app/api/google/callback`
   - Origines JavaScript autorisées : `https://votre-domaine.replit.app`
5. Téléchargez le JSON des identifiants

## 2. Configuration des variables d'environnement

Ajoutez ces variables d'environnement à votre projet Replit :

```bash
# Google Calendar API Configuration
GOOGLE_CLIENT_ID=votre_client_id_google
GOOGLE_CLIENT_SECRET=votre_client_secret_google
GOOGLE_API_KEY=votre_api_key_google
GOOGLE_REDIRECT_URI=https://votre-domaine.replit.app/api/google/callback

# Variables frontend (préfixées par VITE_)
VITE_GOOGLE_CLIENT_ID=votre_client_id_google
VITE_GOOGLE_API_KEY=votre_api_key_google
```

## 3. Configuration des secrets Replit

Pour configurer les secrets dans Replit :

1. Cliquez sur l'icône de verrou (Secrets) dans la sidebar
2. Ajoutez les secrets suivants :
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_API_KEY`
   - `VITE_GOOGLE_CLIENT_ID`
   - `VITE_GOOGLE_API_KEY`

## 4. Fonctionnalités disponibles

### Authentification Google
- Connexion sécurisée avec OAuth 2.0
- Gestion des tokens d'accès et de rafraîchissement
- Déconnexion et révocation des autorisations

### Gestion des événements
- ✅ Récupération des événements Google Calendar
- ✅ Création de nouveaux événements
- ✅ Modification d'événements existants
- ✅ Suppression d'événements
- ✅ Synchronisation bidirectionnelle

### Interface utilisateur
- ✅ Vue calendrier mensuelle, hebdomadaire et quotidienne
- ✅ Interface en français
- ✅ Événements locaux et Google Calendar distingués par couleur
- ✅ Formulaires de création/modification d'événements
- ✅ Synchronisation manuelle et automatique

## 5. Utilisation

### Connexion à Google Calendar
1. Allez sur la page Calendrier
2. Cliquez sur "Connecter Google"
3. Autorisez l'accès à votre calendrier
4. Vos événements Google apparaîtront en bleu

### Création d'événements
1. Cliquez sur "Nouvel événement"
2. Remplissez le formulaire
3. L'événement sera créé localement (vert) ou sur Google Calendar selon votre choix

### Synchronisation
1. Cliquez sur "Synchroniser" pour récupérer les derniers événements
2. La synchronisation se fait automatiquement toutes les 15 minutes

## 6. Sécurité

- Les tokens sont stockés de manière sécurisée
- Utilisation d'HTTPS pour toutes les communications
- Validation des autorisations côté serveur
- Gestion des erreurs et des timeouts

## 7. Dépannage

### Erreur d'authentification
- Vérifiez que les URI de redirection sont correctement configurés
- Assurez-vous que l'API Google Calendar est activée
- Vérifiez que les identifiants sont corrects

### Problèmes de synchronisation
- Vérifiez la connexion internet
- Assurez-vous que les tokens ne sont pas expirés
- Vérifiez les permissions de l'application

### Erreurs de CORS
- Assurez-vous que votre domaine est autorisé dans Google Cloud Console
- Vérifiez les origines JavaScript autorisées

## 8. Limitations

- Quota API : 1 000 000 requêtes/jour par défaut
- Taille maximale des événements : 8 KB
- Nombre maximal d'invités : 1 000 par événement
- Fréquence de synchronisation : recommandée toutes les 15 minutes

## 9. Support

Pour toute question ou problème :
1. Consultez la [documentation Google Calendar API](https://developers.google.com/calendar/api/v3/reference)
2. Vérifiez les logs dans la console développeur
3. Contactez le support technique si nécessaire