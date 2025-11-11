# Gestion des pièces jointes dans l'intégration Email-to-Task

## Vue d'ensemble

Ce guide explique comment configurer Make.com pour que les pièces jointes des emails soient automatiquement attachées aux tâches ProjectFlow.

## Configuration Make.com pour les pièces jointes

### Étape 1 : Modifier le module "Create JSON"

Dans votre module **"Tools > Create JSON"**, ajoutez le champ `attachments` :

**Structure JSON à utiliser** :
```json
{
  "to": "",
  "from": "",
  "subject": "",
  "body": "",
  "html": "",
  "messageId": "",
  "attachments": []
}
```

### Étape 2 : Mapper les pièces jointes

Dans le champ **attachments**, cliquez sur "Map" et configurez :

**Type** : Array

**Contenu de l'array** (pour chaque pièce jointe) :
```
name: {{item.name}}
url: {{item.url}}
mimeType: {{item.mimeType}}
size: {{item.size}}
```

**Formule complète** :
```
map(1.attachments; "name"; "{{item.name}}"; "url"; "{{item.url}}"; "mimeType"; "{{item.mimeType}}"; "size"; "{{item.size}}")
```

### Étape 3 : Structure finale du JSON

Votre module "Create JSON" doit maintenant contenir :

```json
{
  "to": "{{1.to.address}}",
  "from": "{{1.from}}",
  "subject": "{{1.subject}}",
  "body": "{{1.text}}",
  "html": "{{1.html}}",
  "messageId": "{{1.messageId}}",
  "attachments": {{map(1.attachments; "name"; item.name; "url"; item.url; "mimeType"; item.mimeType; "size"; item.size)}}
}
```

## Structure des pièces jointes

Chaque pièce jointe Gmail envoyée par Make.com contient :

| Champ | Description | Exemple |
|-------|-------------|---------|
| `name` | Nom du fichier | `"Document.pdf"` |
| `url` | URL Google temporaire | `"https://mail.google.com/..."` |
| `mimeType` | Type MIME | `"application/pdf"` |
| `size` | Taille en octets | `245678` |

## Fonctionnement dans ProjectFlow

1. **Réception webhook** : ProjectFlow reçoit le JSON avec les pièces jointes
2. **Création de la tâche** : La tâche est créée normalement
3. **Traitement des pièces jointes** :
   - Pour chaque pièce jointe, ProjectFlow stocke l'URL et les métadonnées
   - Les fichiers sont liés à la tâche via `taskId`
4. **Affichage** : Les pièces jointes apparaissent dans l'interface de la tâche

## Exemple de payload complet

```json
{
  "to": "sav@votreentreprise.com",
  "from": "client@exemple.com",
  "subject": "Problème urgent",
  "body": "Voici le détail du problème...",
  "html": "<p>Voici le détail du problème...</p>",
  "messageId": "abc123@mail.gmail.com",
  "attachments": [
    {
      "name": "facture.pdf",
      "url": "https://mail.google.com/mail/u/0/...",
      "mimeType": "application/pdf",
      "size": 125478
    },
    {
      "name": "screenshot.png",
      "url": "https://mail.google.com/mail/u/0/...",
      "mimeType": "image/png",
      "size": 89234
    }
  ]
}
```

## Vérification

Après configuration, testez :

1. **Envoyez un email avec pièce jointe** à l'adresse surveillée
2. **Vérifiez les logs Make.com** : Le module Create JSON doit afficher les attachments
3. **Vérifiez ProjectFlow** : La tâche créée doit afficher :
   - Dans la description : `📎 **Pièces jointes:** 2`
   - Dans l'onglet fichiers de la tâche : Les pièces jointes listées

## Limitations

### URLs temporaires Gmail
Les URLs Google Mail sont temporaires et nécessitent une authentification. Pour une solution robuste à long terme, deux options :

**Option 1 : Téléchargement immédiat (recommandé)**
- Ajouter un module Make.com "HTTP > Get a file" avant l'envoi webhook
- Uploader le fichier vers un stockage permanent (Replit Object Storage, S3, etc.)
- Envoyer l'URL permanente au webhook

**Option 2 : Base64 (pour petits fichiers)**
- Gmail peut encoder les pièces jointes en base64
- Envoyer le contenu encodé directement dans le payload
- ⚠️ Limite de taille : 10 MB par requête HTTP

## Stockage permanent avec Replit Object Storage

Pour stocker les fichiers de façon permanente :

### Configuration Make.com avancée

```
[Gmail: Watch emails]
    ↓
[Pour chaque pièce jointe]
    ↓
[HTTP: Get file from Gmail URL]
    ↓
[Upload to Replit Object Storage]
    ↓
[Create JSON with permanent URLs]
    ↓
[HTTP: Send to ProjectFlow webhook]
```

Cela garantit que les fichiers restent accessibles même après expiration des URLs Gmail.

## Dépannage

### Les pièces jointes n'apparaissent pas

1. **Vérifiez les logs Make.com** :
   - Le module Gmail détecte-t-il les pièces jointes ?
   - Le champ `{{1.attachments}}` contient-il des données ?

2. **Vérifiez le payload JSON** :
   - Dans Make.com, inspectez la sortie du module "Create JSON"
   - Le champ `attachments` doit être un array, pas une string

3. **Vérifiez les logs ProjectFlow** :
   - Les logs doivent afficher : `[Email-to-Task] Processing attachment: filename.pdf`
   - Si absent, le payload ne contient pas les attachments

### Erreur "Skipping attachment: no URL provided"

L'URL de la pièce jointe est manquante. Vérifiez que `{{item.url}}` dans le mapping Make.com pointe vers le bon champ Gmail.

---

**Note** : La gestion complète des pièces jointes avec stockage permanent sera implémentée dans une prochaine version.
