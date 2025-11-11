# Dépannage de l'intégration Make.com - Email-to-Task

## Erreur : "Invalid JSON payload" (Erreur 400)

### Causes possibles

#### 1. **Body Type incorrect dans Make.com**

❌ **ERREUR COMMUNE** : Utiliser "application/x-www-form-urlencoded" ou "JSON (application/json)"

✅ **SOLUTION** : Dans le module HTTP Make.com :
- **Body Type** : Sélectionnez **"Raw"**
- **Content Type** : `application/json`

**Configuration correcte** :
```
Body Type: Raw
Content Type: application/json

Request content:
{
  "to": "{{1.to}}",
  "from": "{{1.from}}",
  "subject": "{{1.subject}}",
  "body": "{{1.text}}",
  "html": "{{1.html}}",
  "messageId": "{{1.messageId}}"
}
```

#### 2. **Syntaxe JSON invalide**

Vérifiez que votre JSON est valide :
- Pas de virgule après le dernier champ
- Toutes les guillemets sont doubles `"` (pas simples `'`)
- Pas de retours à la ligne dans les valeurs

**Exemple INCORRECT** :
```json
{
  "to": "{{1.to}}",
  "from": "{{1.from}}",
  "subject": "{{1.subject}}",
  "body": "{{1.text}}"
}  ← Manque messageId et html
```

**Exemple CORRECT** :
```json
{
  "to": "{{1.to}}",
  "from": "{{1.from}}",
  "subject": "{{1.subject}}",
  "body": "{{1.text}}",
  "html": "{{1.html}}",
  "messageId": "{{1.messageId}}"
}
```

#### 3. **Content-Type header manquant**

Dans Make.com, le module HTTP doit avoir **2 headers** :

**Header 1** :
```
Name: Content-Type
Value: application/json
```

**Header 2** :
```
Name: X-Webhook-Signature
Value: {{sha256(toString(...); "VOTRE_SECRET"; "hex")}}
```

#### 4. **Variables Make.com mal mappées**

Assurez-vous que les variables Gmail sont correctement référencées :

| Variable Make | Champ Gmail | Exemple |
|---------------|-------------|---------|
| `{{1.to}}` | Destinataire | `sav@exemple.com` |
| `{{1.from}}` | Expéditeur | `client@test.com` |
| `{{1.subject}}` | Sujet | `Bug urgent` |
| `{{1.text}}` | Texte brut | `Description...` |
| `{{1.html}}` | HTML | `<p>Description</p>` |
| `{{1.messageId}}` | Message ID | `<abc@gmail.com>` |

⚠️ **IMPORTANT** : `{{1.xxx}}` = le numéro correspond au module Gmail (généralement module 1)

### Test manuel avec curl

Pour vérifier que le webhook fonctionne, testez-le directement avec curl :

```bash
# Remplacez par vos vraies valeurs
PAYLOAD='{"to":"sav@test.com","from":"client@test.com","subject":"Test","body":"Contenu test","messageId":"test-123"}'
SECRET="votre-secret-webhook"
SIGNATURE=$(echo -n "$PAYLOAD" | openssl dgst -sha256 -hmac "$SECRET" | cut -d' ' -f2)

curl -X POST https://votre-app.replit.app/api/email-integrations/webhook \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Signature: $SIGNATURE" \
  -d "$PAYLOAD"
```

**Réponse attendue** :
```json
{
  "status": "success",
  "taskId": 123,
  "message": "Task created successfully from email: Test"
}
```

## Erreur : "Invalid signature" (Erreur 401)

### Causes et solutions

#### 1. **Secret incorrect**

✅ Vérifiez que le secret dans la formule Make.com correspond EXACTEMENT au secret dans ProjectFlow :
- Pas d'espaces avant/après
- Même casse (majuscules/minuscules)

#### 2. **Body différent entre signature et request**

⚠️ **CRITIQUE** : Le JSON dans la signature DOIT être IDENTIQUE au request content

**Formule signature** (dans X-Webhook-Signature) :
```
{{sha256(toString({"to":"{{1.to}}","from":"{{1.from}}","subject":"{{1.subject}}","body":"{{1.text}}","html":"{{1.html}}","messageId":"{{1.messageId}}"}); "VOTRE_SECRET"; "hex")}}
```

**Request content** (doit être identique) :
```json
{
  "to": "{{1.to}}",
  "from": "{{1.from}}",
  "subject": "{{1.subject}}",
  "body": "{{1.text}}",
  "html": "{{1.html}}",
  "messageId": "{{1.messageId}}"
}
```

⚠️ Les guillemets, virgules, ordre des champs doivent être identiques !

#### 3. **Espaces ou retours à la ligne**

Make.com peut ajouter des espaces ou retours à la ligne dans le JSON final. Assurez-vous que :
- Le JSON est compact (pas de formatage multi-lignes)
- Pas d'espaces inutiles autour des valeurs

## Erreur : "No email integration configured" (Erreur 404)

### Causes et solutions

L'adresse email dans le champ `to` ne correspond à aucune configuration ProjectFlow.

✅ **Vérifiez** :
1. Dans ProjectFlow > Intégrations Email > Votre configuration
2. Le champ "Email surveillé" doit correspondre EXACTEMENT à l'email de destination

**Exemple** :
- Configuration ProjectFlow : `sav@exemple.com`
- Email Make.com : `{{1.to}}` doit résoudre en `sav@exemple.com`

## Checklist de débogage Make.com

### Étape 1 : Vérifier le module Gmail
- [ ] Le filtre "To:" correspond à l'email configuré dans ProjectFlow
- [ ] Les emails sont bien détectés (testez avec "Run once")
- [ ] Les variables `{{1.to}}`, `{{1.from}}`, etc. contiennent des valeurs

### Étape 2 : Vérifier le module HTTP
- [ ] URL webhook correcte (doit finir par `/api/email-integrations/webhook`)
- [ ] Method = POST
- [ ] Body Type = **Raw**
- [ ] Content-Type header = `application/json`
- [ ] X-Webhook-Signature header présent
- [ ] Request content est un JSON valide

### Étape 3 : Tester la signature HMAC
Copiez le JSON exact depuis Make.com et calculez la signature manuellement :

```bash
# Dans un terminal
echo -n '{"to":"sav@test.com","from":"client@test.com","subject":"Test","body":"Contenu","html":"","messageId":"123"}' | openssl dgst -sha256 -hmac "VOTRE_SECRET"
```

Comparez avec la signature générée par Make.com.

### Étape 4 : Vérifier les logs
Dans Make.com :
1. Cliquez sur le module HTTP qui a échoué
2. Regardez "Output" > "statusCode" et "body"
3. Copiez le message d'erreur complet

## Templates Make.com

### Template minimal (sans HMAC - pour tests uniquement)

⚠️ NE PAS utiliser en production sans signature !

**Request content** :
```json
{
  "to": "{{1.to}}",
  "from": "{{1.from}}",
  "subject": "{{1.subject}}",
  "body": "{{if(empty(1.text); 1.html; 1.text)}}",
  "messageId": "{{1.messageId}}"
}
```

### Template production (avec HMAC)

**Headers** :
```
Content-Type: application/json
X-Webhook-Signature: {{sha256(toString({"to":"{{1.to}}","from":"{{1.from}}","subject":"{{1.subject}}","body":"{{1.text}}","html":"{{1.html}}","messageId":"{{1.messageId}}"}); "REMPLACER_PAR_SECRET"; "hex")}}
```

**Request content** :
```json
{
  "to": "{{1.to}}",
  "from": "{{1.from}}",
  "subject": "{{1.subject}}",
  "body": "{{1.text}}",
  "html": "{{1.html}}",
  "messageId": "{{1.messageId}}"
}
```

## Besoin d'aide ?

Si vous rencontrez toujours des problèmes :

1. **Copiez les logs Make.com** :
   - Cliquez sur le module HTTP qui a échoué
   - Copiez l'output complet

2. **Testez le webhook manuellement** avec curl (voir ci-dessus)

3. **Vérifiez les logs serveur ProjectFlow** pour voir exactement ce qui est reçu

4. **Contactez le support** avec :
   - Message d'erreur complet
   - Configuration Make.com (sans le secret)
   - Logs du test curl
