/**
 * FICHIER : modules/_vierge/backend/index.js
 * RÔLE : Point d'entrée du module. Le chargeur appelle init(), puis routes().
 *
 * ENTRÉES : app Express, db (base applicative)
 * SORTIES : routeur monté sur le préfixe de package.json ("routes")
 *
 * NE PAS : mettre la logique métier ici. Elle va dans services/.
 * VOIR : LISEZMOI.md à la racine de ce dossier.
 */

const routes = require('./routes');

async function init(app, db) {
  console.log('  🧩 Initialisation module vierge...');
  // db est la base applicative (commune). Les données de ce gabarit
  // sont par entreprise : l'index est créé dans services/items/listItems.js
  // sur req.entrepriseDb, pas ici.
  if (app && db) {
    console.log('  🧩 Module vierge prêt');
  }
}

function getRoutes() {
  return routes;
}

module.exports = {
  init,
  routes: getRoutes
};
