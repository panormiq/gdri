/**
 * FICHIER : modules/affaire/backend/controllers/proprietaireController.js
 * RÔLE : Ajout et retrait des propriétaires sur la fiche du bien.
 */

const addProprietaire = require('../services/fiches/addProprietaire');
const removeProprietaire = require('../services/fiches/removeProprietaire');
const saveProprietaires = require('../services/fiches/saveProprietaires');
const { ok, fail } = require('./respond');

async function add(req, res) {
  try {
    ok(res, await addProprietaire(req.entrepriseDb, req.params.id, req.body));
  } catch (error) {
    fail(res, error);
  }
}

async function remove(req, res) {
  try {
    ok(res, await removeProprietaire(req.entrepriseDb, req.params.id, req.params.contactId));
  } catch (error) {
    fail(res, error);
  }
}

async function replace(req, res) {
  try {
    const list = req.body && req.body.contacts;
    ok(res, await saveProprietaires(req.entrepriseDb, req.params.id, list));
  } catch (error) {
    fail(res, error);
  }
}

module.exports = { add, remove, replace };
