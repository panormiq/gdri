/**
 * FICHIER : modules/affaire/backend/controllers/parametresController.js
 * RÔLE : Lecture et enregistrement des types de dossier et de pièce.
 */

const { loadReglages, saveReglages } = require('../services/reglages/store');
const { ok, fail } = require('./respond');

async function get(req, res) {
  try {
    ok(res, await loadReglages(req.entrepriseDb));
  } catch (error) {
    fail(res, error);
  }
}

async function save(req, res) {
  try {
    ok(res, await saveReglages(req.entrepriseDb, req.body));
  } catch (error) {
    fail(res, error);
  }
}

module.exports = { get, save };
