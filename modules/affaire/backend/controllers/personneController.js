/**
 * FICHIER : modules/affaire/backend/controllers/personneController.js
 * RÔLE : Création d'une fiche depuis le numéro et le texto.
 */

const createPersonne = require('../services/personnes/createPersonne');
const { ok, fail } = require('./respond');

async function create(req, res) {
  try {
    ok(res, await createPersonne(req.entrepriseDb, req.params.id, req.body));
  } catch (error) {
    fail(res, error);
  }
}

module.exports = { create };
