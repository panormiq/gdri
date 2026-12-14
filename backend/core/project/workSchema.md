# Schéma de travail

Le chef de projet porte la démarche. Les workflows écrits sont des fichiers dans `workflows/`.

`site-web.json` est le modèle des projets. Un projet en garde une copie dans `workflows/site-web.json` dès qu'un texte est modifié. L'assistant et le site web ne se suppriment pas.

Une étape `handoff` est un contrat : qui donne, qui reçoit, ce qui entre, ce qui sort, ce que l'agent fait et ne fait pas. Un choix et une porte portent le même contrat, avec la fourche ou les entrées. Enregistrer le schéma d'un projet réécrit la spec des agents cités à partir de ces lignes.

La page Workflow a une zone de dialogue avec le concepteur de workflow. Il lit le graphe ouvert. S'il renvoie des étapes, le modèle partagé est remplacé. Il ne rédige pas de prompt et il n'écrit pas de code.
