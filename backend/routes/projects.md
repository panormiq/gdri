# API projets

`GET /api/projects` liste les projets de l'entreprise courante.
`POST /api/projects` avec `{ "name" }` écrit le squelette web sur disque.
`GET /api/projects/lobby` ouvre la discussion d'entrée : les discussions, le projet choisi, la liste.
`POST /api/projects/lobby/conversations` avec `{ "projectId" }` crée un chat. Sans projectId, c'est un chat simple.
`GET /api/projects/lobby/conversations/:talkId` lit une discussion.
`DELETE /api/projects/lobby/conversations/:talkId` ferme une discussion simple.
`POST /api/projects/lobby/conversations/:talkId/archive` archive une discussion de projet.
`POST /api/projects/lobby/conversations/:talkId/reopen` la rouvre.
`POST /api/projects/lobby/conversations/:talkId/claims` avec `{ "index", "id", "ok", "note" }` valide ou conteste une affirmation. `ok` faux garde la note.
`PUT /api/projects/lobby/project` avec `{ "id" }` fixe le projet. Un id vide retire le choix.
`POST /api/projects/lobby/messages` avec `{ "text", "conversationId" }` passe par Evdakina, l'assistant personnel, en flux SSE. Chaque jeton de raisonnement part en `{ "thinking" }`. La fin porte la discussion. Le flux chat renvoie image, code ou projet. Une application, un jeu ou un programme est le workflow création de programme.
`DELETE /api/projects/:id` efface le dossier du projet.
`GET /api/projects/:id?at=A0/A1-frontend` lit une carte, son contrat, son markdown, et ses enfants.
`GET /api/projects/:id/folders` donne le dossier de travail et les dossiers de src.
`PUT /api/projects/:id/folder` avec `{ "path" }` choisit le dossier. Un chemin vide revient à src.
`GET /api/projects/:id/llms?conversation=` donne les modèles, et marque celui de la conversation.
`PUT /api/projects/:id/code/conversations/:conversationId/llm` avec `{ "id" }` choisit le LLM de cette conversation.
`POST /api/projects/:id/reply` avec `{ "at", "text" }` enregistre la réponse à la question en cours.
`POST /api/projects/:id/equipe` avec `{ "text" }` demande au recruteur la première fiche d'un agent qui n'est pas dans le pool. L'équipe de développement est déjà dans le pool : la réponse porte `agents`.
`GET /api/projects/pool` liste Evdakina puis les agents du pool.
`GET /api/projects/workflows` liste les workflows. Un fichier écrit est actif. Les autres sont à écrire.
`POST /api/projects/workflows` avec `{ "title" }` crée un workflow. Il commence par le départ.
`POST /api/projects/workflows/:workflowId/draft` écrit un workflow encore vide.
`POST /api/projects/workflows/:workflowId/steps` avec `{ "kind" }` ajoute un contrat (`handoff`), un choix ou une porte.
`DELETE /api/projects/workflows/:workflowId/steps/:stepId` retire une étape. Le départ reste.
`POST /api/projects/workflows/:workflowId/steps/:stepId/needs` ajoute une entrée à une porte.
`DELETE /api/projects/workflows/:workflowId/steps/:stepId/needs/:needId` retire une entrée. Une porte en garde une.
`DELETE /api/projects/workflows/:workflowId` supprime le workflow. Site web et l'assistant restent.
`GET /api/projects/:id/workflow` donne le schéma de travail du chef pour le site web. Sans copie projet, c'est le modèle.
`PUT /api/projects/:id/workflow` avec `{ "steps" }` enregistre les textes du schéma dans le projet. La forme reste celle du site web. L'affineur de spec réécrit alors la fiche de chaque agent cité. La réponse porte `specs`.
`GET /api/projects/:id/agents` liste le pool et les fiches affinées du projet, avec le flux d'exécution.
`POST /api/projects/:id/spec` avec `{ "id", "text" }` demande au rédacteur de spec de mettre à jour le contrat d'un agent déjà nommé.
`PUT /api/projects/:id/code/conversations/:conversationId` avec `{ "title" }` renomme la conversation.
`DELETE /api/projects/:id/code/conversations/:conversationId` efface la conversation.
`POST /api/projects/:id/code/conversations/:conversationId/archive` archive la conversation.
`POST /api/projects/:id/code/conversations/:conversationId/reopen` rouvre une conversation archivée.

L'adresse `at` part toujours de `A0`.
