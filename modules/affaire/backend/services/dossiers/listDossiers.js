/**
 * FICHIER : modules/affaire/backend/services/dossiers/listDossiers.js
 * RÔLE : Dossiers ouverts de l'entreprise, du plus récent au plus ancien.
 */

const { METIER } = require('../../metier');
const { dossier } = require('../mapRow');

async function listDossiers(db) {
  const rows = await db.collection('affaire_dossiers')
    .find({ metier: METIER })
    .sort({ updatedAt: -1 })
    .limit(100)
    .toArray();
  return rows.map(dossier);
}

module.exports = listDossiers;
