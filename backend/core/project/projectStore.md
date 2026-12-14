# Stockage des projets

Les projets vivent dans `backend/data/projects/{entreprise}/{id}/`.

- `project.json` : nom et date.
- Chaque carte est un dossier. Dedans : `{id}.json` (contrat) et `{id}.md` (cahier ou contexte).
- L'adresse part de `A0`.
- Autour de la carte : `architecture/`, `decisions/`, `workflows/`, `contracts/`, `memory/`. Ce sont des fichiers, pas des cartes.
- Le pool d'agents est dans `backend/core/project/agents/`. L'affinage d'un projet est dans `agents/`, à côté de A0.
- L'architecture cite une décision par son numéro. La décision porte la raison.
