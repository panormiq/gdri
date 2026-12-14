/**
 * FICHIER : modules/affaire/backend/controllers/dossierController.js
 * RÔLE : Liste, création et lecture d'un dossier.
 */

const { catalog } = require('../metier');
const { ACTIONS } = require('../services/dossiers/etapesBien');
const { loadReglages } = require('../services/reglages/store');
const listDossiers = require('../services/dossiers/listDossiers');
const createDossier = require('../services/dossiers/createDossier');
const updateDossier = require('../services/dossiers/updateDossier');
const getDossier = require('../services/dossiers/getDossier');
const appliquerAction = require('../services/dossiers/appliquerAction');
const { ok, fail } = require('./respond');

async function metier(req, res) {
  try {
    const live = await loadReglages(req.entrepriseDb);
    const base = catalog();
    ok(res, {
      code: base.code,
      label: base.label,
      publics: live.publics,
      profils: base.profils,
      biens: live.biens,
      pieces: live.pieces,
      fonctions: live.fonctions,
      etapes: live.etapes,
      actionsDocument: ACTIONS
    });
  } catch (error) {
    fail(res, error);
  }
}

async function list(req, res) {
  try {
    ok(res, await listDossiers(req.entrepriseDb));
  } catch (error) {
    fail(res, error);
  }
}

async function create(req, res) {
  try {
    ok(res, await createDossier(req.entrepriseDb, req.userId, req.body));
  } catch (error) {
    fail(res, error);
  }
}

async function getById(req, res) {
  try {
    ok(res, await getDossier(req.entrepriseDb, req.params.id, req.entrepriseId));
  } catch (error) {
    fail(res, error);
  }
}

async function update(req, res) {
  try {
    await updateDossier(req.entrepriseDb, req.params.id, req.body);
    ok(res, await getDossier(req.entrepriseDb, req.params.id, req.entrepriseId));
  } catch (error) {
    fail(res, error);
  }
}

async function action(req, res) {
  try {
    await appliquerAction(req.entrepriseDb, req.params.id, req.body);
    ok(res, await getDossier(req.entrepriseDb, req.params.id, req.entrepriseId));
  } catch (error) {
    fail(res, error);
  }
}

module.exports = { metier, list, create, getById, update, action };
