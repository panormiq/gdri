# Rédacteur de spec

Il met à jour la spec d'un agent déjà nommé. La copie du projet reste dans `{projet}/agents/`, en `{id}.json` et `{id}.md`. Le pool n'est pas modifié. A0 n'est pas utilisé.

Il ne crée pas l'agent et il ne fait pas son travail.

Quand le schéma de travail est enregistré, il réécrit la fiche de chaque agent que les étapes citent. Le rôle du pool reste. L'entrée, la sortie et ce qu'il fait viennent du schéma.

La liste joint le pool et les fiches du projet. Une fiche de projet remplace le contrat du pool pour cet agent. Le flux enchaîne une sortie sur l'entrée de l'agent suivant, quand les deux sont des chemins de fichier.
