# Guide d'utilisation du modèle CSV pour l'import de tâches

## Fichier modèle
Le fichier `modele_import_taches.csv` est prêt à être utilisé. Vous pouvez le télécharger, le modifier et l'importer dans vos projets ou modèles.

## Colonnes disponibles

### Obligatoires
- **Titre** : Nom de la tâche (obligatoire)

### Optionnelles
- **Description** : Description détaillée de la tâche
- **Statut** : État de la tâche
  - Options : `À faire`, `En cours`, `Terminé`
  - Par défaut : `À faire`
- **Priorité** : Niveau de priorité
  - Options : `Basse`, `Moyenne`, `Haute`
  - Par défaut : `Moyenne`
- **Assigné** : Email ou nom d'utilisateur de la personne assignée
- **Liste** : Nom de la liste à laquelle rattacher la tâche
- **Durée (heures)** : Durée estimée en heures (nombre)
- **Parent** : Titre exact de la tâche parente pour créer une hiérarchie

## Créer une hiérarchie

### Règles importantes
1. **Les tâches parentes doivent apparaître AVANT leurs enfants** dans le CSV
2. La colonne **Parent** contient le titre exact de la tâche parente
3. Vous pouvez avoir plusieurs tâches avec le même titre dans différentes branches

### Exemple de hiérarchie
```
Titre,Parent
Phase 1,
Design,Phase 1
Logo,Design
Phase 2,
Design,Phase 2
Mockup,Design
```

Dans cet exemple :
- "Logo" sera rattaché au "Design" de Phase 1
- "Mockup" sera rattaché au "Design" de Phase 2
- Même si les deux tâches s'appellent "Design", elles sont dans des branches différentes

### Niveaux de hiérarchie
Vous pouvez créer jusqu'à 10 niveaux de sous-tâches :
```
Titre,Parent
Projet,
Phase,Projet
Tâche,Phase
Sous-tâche,Tâche
Sous-sous-tâche,Sous-tâche
```

## Utilisation

### Pour un projet
1. Ouvrez un projet
2. Cliquez sur "Importer CSV"
3. Sélectionnez votre fichier CSV
4. Cliquez sur "Importer"

### Pour un modèle de projet
1. Ouvrez la page "Modèles de projets"
2. Cliquez sur un modèle
3. Dans l'onglet "Tâches", cliquez sur "Importer CSV"
4. Sélectionnez votre fichier CSV
5. Cliquez sur "Importer"

## Conseils

- **Testez avec peu de tâches** : Commencez par importer 3-5 tâches pour vérifier que tout fonctionne
- **Vérifiez les assignations** : Assurez-vous que les emails/usernames existent dans votre équipe
- **Vérifiez les listes** : Les noms de listes doivent correspondre exactement aux listes existantes
- **Encodage UTF-8** : Enregistrez votre CSV en UTF-8 pour préserver les caractères accentués

## Format de fichier

- **Séparateur** : Virgule (,)
- **Encodage** : UTF-8
- **Extension** : .csv
- **Première ligne** : En-têtes de colonnes (ne pas modifier)
