# Catalogue des fonctions

Une fonction répond à une question. Le bibliothécaire lit ce fichier et écrit `catalogue/decision.md`. Le programmeur applique la décision. Il ne cherche pas si la fonction existe.

`functions` reste vide tant qu'aucune décision « créer » ou « étendre » n'a déposé de fiche.

## Décisions

- réutiliser : la fonction répond déjà. Le programmeur n'écrit rien.
- étendre : même question, un champ en plus. Les appelants déjà là continuent de marcher.
- composer : question nouvelle. La fonction nouvelle appelle une fonction déjà au catalogue.
- créer : rien de proche. Nouvel identifiant.

## Fiche

La première fiche attendue :

```json
{
  "id": "workflows.list",
  "question": "Quels workflows existent ?",
  "input": "",
  "output": "[{ id, nom, description }]",
  "does": ["Lit le catalogue et renvoie la liste"],
  "doesNot": ["N'exécute pas un workflow", "N'écrit pas sa spec"],
  "callers": []
}
```

## Décision

```json
{
  "decision": "creer",
  "functionId": "workflows.list",
  "reason": "Aucune fonction ne liste les workflows.",
  "question": "Quels workflows existent ?",
  "input": "",
  "output": "[{ id, nom, description }]"
}
```
