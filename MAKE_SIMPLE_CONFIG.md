# Configuration Make.com simplifiée (SANS module Create JSON)

## ⚠️ Si le module "Create JSON" ne fonctionne pas

Voici une configuration alternative **SANS** le module "Create JSON" qui fonctionne à coup sûr.

## Configuration

### Module 1 : Gmail > Watch Emails

```
Folder: INBOX
Criteria:
  - To: prod@com-see.com
  - Is Unread: Yes
Maximum number of results: 10
Mark as read: Yes
```

### Module 2 : HTTP > Make a Request

**URL** :
```
https://votre-app.replit.app/api/email-integrations/webhook
```

**Method** : `POST`

**Headers** :
```
Content-Type: application/json
```

**Body Type** : `Raw`

**Request content** (SANS Create JSON - copiez exactement) :
```json
{
  "to": "{{1.to.address}}",
  "from": "{{1.from}}",
  "subject": "{{1.subject}}",
  "body": "{{1.text}}",
  "html": "{{1.html}}",
  "messageId": "{{1.messageId}}"
}
```

## ✅ Pour tester

1. Supprimez le module "Create JSON" si vous l'avez
2. Configurez le HTTP directement comme ci-dessus
3. Testez avec un email SANS pièce jointe d'abord
4. Vérifiez que la tâche est créée dans ProjectFlow

## Pour ajouter les pièces jointes (après que ça fonctionne)

Une fois que la version simple fonctionne, nous pourrons ajouter les pièces jointes en utilisant un module "Iterator" pour traiter chaque pièce jointe séparément.

---

**Cette configuration est plus simple et fonctionne sans le module Create JSON qui semble poser problème.**
