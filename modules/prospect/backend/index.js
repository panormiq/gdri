/**
 * FICHIER : modules/prospect/backend/index.js
 * RÔLE : Point d'entrée du module Prospect.
 */

const routes = require('./routes');
const { startRelanceScheduler } = require('./services/relanceScheduler');

async function init(app, db) {
  console.log('  🎯 Initialisation module Prospect...');
  startRelanceScheduler(db);
}

function getRoutes() {
  return routes;
}

module.exports = { init, routes: getRoutes };
