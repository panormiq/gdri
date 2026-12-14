/**
 * FICHIER : modules/parc/backend/index.js
 * RÔLE : Point d'entrée du module Parc — init et routes Express.
 *
 * ENTRÉES : app Express
 * SORTIES : routes montées sur /api/parc
 *
 * DÉPEND DE : ./routes.js
 * NE PAS : logique métier ici
 *
 * APPELÉ PAR : backend/core/module-loader.js
 */

const routes = require('./routes');

async function init() {
  console.log('  🛠️ Initialisation module Parc...');
}

function getRoutes() {
  return routes;
}

module.exports = {
  init,
  routes: getRoutes
};
