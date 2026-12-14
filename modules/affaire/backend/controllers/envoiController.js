/**
 * FICHIER : modules/affaire/backend/controllers/envoiController.js
 * RÔLE : Prépare l'envoi de la coupe correspondant à la fiche.
 */

const prepareEnvoi = require('../services/envois/prepareEnvoi');
const { ok, fail } = require('./respond');

async function create(req, res) {
  try {
    const personneId = req.body && req.body.personneId;
    ok(res, await prepareEnvoi(req.entrepriseDb, req.userId, req.params.id, personneId));
  } catch (error) {
    fail(res, error);
  }
}

module.exports = { create };
