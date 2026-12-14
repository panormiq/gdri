# Module vierge

Ce dossier est un **gabarit**. Il n’est pas un module de l’application.

Il n’est pas chargé, pour deux raisons :

1. Son nom commence par `_`. Le registre (`backend/core/module-registry.js`) et les pages PHP qui listent les modules ignorent ces dossiers.
2. `backend/package.json` a `"enabled": false`. Même si le dossier était scanné, le chargeur ne monterait pas ses routes.

Copiez-le pour démarrer un nouveau module. Ne le renommez pas sur place : gardez `_vierge` intact.

## Créer un module

Remplacez partout `mon-module` par le nom du dossier (minuscules, tirets, sans espace). Le même mot sert d’identifiant, de préfixe d’URL et de nom de collection.

1. Copiez le dossier :

   `modules/_vierge` → `modules/mon-module`

2. Dans la copie, supprimez ce fichier `LISEZMOI.md` si vous n’en voulez plus. Cherchez `vierge` et remplacez par `mon-module` dans :

   - `backend/package.json` (`name`, `displayName`, `description`, `routes`, `app`)
   - `module.php` (`id`, `name`, `description`, `view_url`)
   - `backend/index.js`, `backend/routes.js`, `backend/controllers/itemsController.js`
   - `backend/services/items/listItems.js` (nom de collection `vierge_items`)
   - `frontend/assets/js/apiCall.js` et `module-app.js`
   - `gabarit/page.php.example`

3. Dans `backend/package.json` de la copie, passez `"enabled"` à `true`.

4. Copiez la page PHP vers l’endroit que le site sert vraiment :

   `modules/mon-module/gabarit/page.php.example`
   → `frontend/pages/modules/mon-module.php`

   Le fichier du gabarit se termine par `.example` pour qu’Apache ne l’exécute pas tant qu’il est dans `_vierge`. Une fois copié, enlevez `.example`.

5. Redémarrez le serveur Node. Au démarrage vous devez voir :

   - `📦 Module découvert : …`
   - `🔗 Route chargée : /api/mon-module`
   - `✅ Module … chargé avec succès`

6. Ouvrez la page (une fois connecté) : `frontend/pages/modules/mon-module.php`. Le bouton charge `GET /api/mon-module/items`.

Le dossier copié ne doit **pas** commencer par `_`. Sinon il reste invisible.

## Rôle de chaque fichier

```
modules/mon-module/
  module.php                          manifeste PHP (cartes « entité » et « mon compte »)
  gabarit/page.php.example            page à copier dans frontend/pages/modules/
  backend/package.json                identité du module, lu par le registre Node
  backend/index.js                    init(app, db) + routes() — point d’entrée
  backend/routes.js                   routes Express montées sur /api/<nom>
  backend/controllers/                traduit HTTP → service, renvoie le JSON
  backend/services/                   logique et accès Mongo
  backend/middleware/requireModuleRole.js   rôles autorisés
  backend/middleware/useEntrepriseDb.js     base Mongo de l’entreprise courante
  frontend/assets/css/module.css
  frontend/assets/js/apiCall.js       fetch avec le JWT
  frontend/assets/js/module-app.js    écran
```

## Ce que lit le serveur

`package.json` (dans `backend/`, pas à la racine du module) :

| Champ | Effet |
| --- | --- |
| `name` | Identifiant npm du paquet. L’identifiant réel du module est le **nom du dossier**. |
| `displayName` | Libellé dans les logs. |
| `enabled` | `false` = découvert mais pas initialisé, pas de routes. `true` = chargé. |
| `routes` | Préfixes Express, en général `["/api/mon-module"]`. |
| `main` | Fichier d’entrée, toujours `index.js`. |
| `requiredServices` | Autres modules qui doivent être là (ex. `"mail"`). Tableau vide si aucun. |
| `catalog` | `type` : `app` (visible) ou `extension`. `visibility` : `public` ou `hidden`. |
| `app.entryPath` | Chemin d’entrée annoncé au catalogue, ex. `/modules/mon-module`. |

`index.js` doit exporter :

- `init(app, db)` — préparation au chargement. `db` est la base applicative commune. Les données par entreprise s’indexent dans le service, sur `req.entrepriseDb`.
- `routes()` — retourne le routeur Express. Le chargeur fait `app.use(prefixe, routes)`.

Une route `GET /health` dans le routeur devient `GET /api/mon-module/health`.

## Page et manifeste PHP

`module.php` est lu par :

- `frontend/includes/entity-config-items.php` — carte dans la configuration d’entité, si `view_url` ou `admin_entity` est rempli.
- `frontend/pages/account-modules.php` — carte « Mes applications », seulement si `user.config_url` est rempli.

Clés utiles :

- `id` — identique au nom du dossier.
- `view_url` — page ouverte depuis la carte, relative à `frontend/`, ex. `pages/modules/mon-module.php`.
- `admin_entity` — lien de réglage entité. Omettez la clé s’il n’y en a pas.
- `user` — lien de réglage du compte. Omettez la clé s’il n’y en a pas.

La page vit dans `frontend/pages/modules/`, pas dans le dossier du module. Les CSS et JS restent dans `modules/mon-module/frontend/` et sont servis sous `/modules/mon-module/frontend/...`.

La page prépare `window.VIERGE_CONFIG` (à renommer) avec `apiBase` et `jwt`. Le JS ne stocke pas de secret : le jeton vient de la session PHP (`getJWTToken()`).

## Données

`useEntrepriseDb` pose sur la requête :

- `req.entrepriseDb` — base Mongo de l’entreprise active
- `req.entrepriseId`
- `req.user` — posé avant, par `authenticateJWT`

Les documents d’exemple vont dans la collection `vierge_items`, filtrés par `entrepriseId`. Renommez la collection (`mon_module_items`) pour ne pas mélanger les modules.

Si le module n’a pas de données par entreprise, retirez `useEntrepriseDb` de `routes.js` et ne l’appelez pas.

## Droits

`requireModuleRole` laisse passer les rôles donnés, plus `ADMIN_GDRI` et `superadmin`. Les rôles métier habituels sont `USER_ENTITY` et `ADMIN_ENTITY`. La page PHP doit refuser les mêmes profils avec `hasRole`, sinon l’écran s’affiche et l’API répond 403.

## Après la mise en service

- Santé : `GET /api/mon-module/health` (sans jeton, dans cet exemple).
- Liste : `GET /api/mon-module/items` avec `Authorization: Bearer <jwt>`.
- Pour ajouter une action : une fonction dans `services/`, une méthode dans le contrôleur, une ligne dans `routes.js`, un appel dans `module-app.js`.
