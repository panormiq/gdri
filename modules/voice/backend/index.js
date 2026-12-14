/**
 * FICHIER : modules/voice/backend/index.js
 * RÔLE : Point d'entrée du module Notes vocales.
 */

const routes = require('./routes');

async function init() {
  console.log('  🎙️ Initialisation module Notes vocales...');
}

function getRoutes() {
  return routes;
}

module.exports = { init, routes: getRoutes };
