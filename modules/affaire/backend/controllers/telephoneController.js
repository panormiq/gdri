/**
 * FICHIER : modules/affaire/backend/controllers/telephoneController.js
 * RÔLE : Journal du téléphone et lecture d'un texto collé.
 */

const journalTelephone = require('../services/fiches/journalTelephone');
const { lireTexte } = require('../services/fiches/lireTelephone');
const { ok, fail } = require('./respond');

async function journal(req, res) {
  try {
    ok(res, await journalTelephone(req.entrepriseDb, req.entrepriseId));
  } catch (error) {
    fail(res, error);
  }
}

function lire(req, res) {
  const texte = req.body && (req.body.texte || req.body.text);
  ok(res, lireTexte(texte));
}

module.exports = { journal, lire };
