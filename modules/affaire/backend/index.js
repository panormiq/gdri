/**
 * FICHIER : modules/affaire/backend/index.js
 * RÔLE : Point d'entrée du module Affaire.
 */

const routes = require('./routes');

async function init() {
  console.log('  🗂️  Initialisation module Affaire...');
}

function getRoutes() {
  return routes;
}

module.exports = { init, routes: getRoutes };
