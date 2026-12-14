/**
 * FICHIER : modules/parc/backend/services/integrations/listGderpiClients.js
 * RÔLE : Liste les clients GDERPI, filtrable par texte, pour le parc.
 */

const path = require('path');
const listClients = require(path.join(
  __dirname,
  '../../../../gderpi/backend/services/clients/listClients'
));

async function listGderpiClients(db, entrepriseId, search) {
  const q = String(search || '').trim();
  const entries = await listClients(db, entrepriseId, { search: q, lite: true });
  entries.sort((a, b) => String(a.displayName || '').localeCompare(String(b.displayName || ''), 'fr', {
    sensitivity: 'base'
  }));
  return entries.slice(0, 100);
}

module.exports = listGderpiClients;
