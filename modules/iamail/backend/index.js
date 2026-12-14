/**
 * FICHIER : modules/iamail/backend/index.js
 * RÔLE : Point d'entrée du module IaMail.
 */

const routes = require('./routes');

async function init() {
  console.log('  ✉️  Initialisation module IaMail...');
}

function getRoutes() {
  return routes;
}

module.exports = { init, routes: getRoutes };
