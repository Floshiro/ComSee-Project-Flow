# Configuration de l'envoi d'emails pour ProjectFlow

## Vue d'ensemble

Le système d'invitation par email est actuellement en mode démonstration. Pour envoyer de vrais emails, vous devez configurer un service d'email externe.

## Services d'email recommandés

### 1. Brevo (SendinBlue) - Recommandé
- **Avantages** : Gratuit jusqu'à 300 emails/jour, interface française, facile à configurer
- **Prix** : Gratuit pour 300 emails/jour, puis à partir de 25€/mois
- **Documentation** : https://developers.brevo.com/

### 2. SendGrid
- **Avantages** : Gratuit jusqu'à 100 emails/jour, facile à configurer
- **Prix** : Gratuit pour 100 emails/jour, puis à partir de 15$/mois
- **Documentation** : https://sendgrid.com/docs/

### 3. Mailgun
- **Avantages** : Gratuit pour les 3 premiers mois (5000 emails/mois)
- **Prix** : Gratuit puis 35$/mois pour 50k emails
- **Documentation** : https://documentation.mailgun.com/

### 4. AWS SES
- **Avantages** : Très économique, intégration AWS
- **Prix** : 0,10$ pour 1000 emails
- **Documentation** : https://aws.amazon.com/ses/

## Configuration avec Brevo (SendinBlue)

### 1. Créer un compte Brevo
1. Allez sur https://www.brevo.com/
2. Créez votre compte gratuit
3. Vérifiez votre email

### 2. Obtenir votre clé API
1. Connectez-vous à Brevo
2. Allez dans votre profil (coin supérieur droit) > Clés API
3. Cliquez sur "Générer une nouvelle clé API"
4. Nommez-la "ProjectFlow"
5. Copiez la clé générée (elle commence par "xkeysib-")

### 3. Configurer dans Replit
1. Dans votre projet Replit, allez dans les Secrets
2. Ajoutez une nouvelle secret :
   - **Nom** : `BREVO_API_KEY`
   - **Valeur** : Votre clé API Brevo

### 4. Configurer l'email d'expéditeur
1. Dans Brevo, allez dans Expéditeurs et IP
2. Ajoutez votre domaine ou utilisez l'adresse par défaut
3. Vérifiez l'email `noreply@votre-domaine.com`

## Configuration avec SendGrid

### 1. Créer un compte SendGrid
1. Allez sur https://signup.sendgrid.com/
2. Créez votre compte gratuit
3. Vérifiez votre email

### 2. Obtenir votre clé API
1. Connectez-vous à SendGrid
2. Allez dans Settings > API Keys
3. Cliquez sur "Create API Key"
4. Nommez-la "ProjectFlow"
5. Sélectionnez "Full Access"
6. Copiez la clé générée

### 3. Configurer dans Replit
1. Dans votre projet Replit, allez dans les Secrets
2. Ajoutez une nouvelle secret :
   - **Nom** : `SENDGRID_API_KEY`
   - **Valeur** : Votre clé API SendGrid

### 4. Configurer l'email d'expéditeur
1. Dans SendGrid, allez dans Settings > Sender Authentication
2. Ajoutez votre domaine ou utilisez Single Sender Verification
3. Vérifiez l'email `noreply@votre-domaine.com`

## Configuration avec Mailgun

### 1. Créer un compte Mailgun
1. Allez sur https://www.mailgun.com/
2. Créez votre compte
3. Vérifiez votre email

### 2. Obtenir vos credentials
1. Connectez-vous à Mailgun
2. Allez dans Settings > API Keys
3. Copiez votre Private API Key
4. Notez votre domaine (ex: sandboxXXX.mailgun.org)

### 3. Configurer dans Replit
Ajoutez ces secrets dans Replit :
- **Nom** : `MAILGUN_API_KEY`
- **Valeur** : Votre clé API Mailgun
- **Nom** : `MAILGUN_DOMAIN`
- **Valeur** : Votre domaine Mailgun

## Modification du code

Une fois que vous avez configuré votre service d'email, je peux modifier le code pour utiliser le service réel au lieu de la simulation actuelle.

## Test de la configuration

Une fois configuré, vous pourrez tester l'envoi d'emails depuis la page "Intégration Email" de votre application.

## Domaines personnalisés

Pour utiliser votre propre domaine (ex: noreply@com-see.com), vous devrez :
1. Configurer les enregistrements DNS
2. Vérifier le domaine dans votre service d'email
3. Mettre à jour l'email d'expéditeur dans le code

## Support

Si vous avez des questions sur la configuration, n'hésitez pas à demander de l'aide !