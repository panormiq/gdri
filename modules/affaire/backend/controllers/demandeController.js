/**
 * FICHIER : modules/affaire/backend/controllers/demandeController.js
 * RÔLE : Diagnostiqueurs et envoi de la demande de DPE.
 */

const { toId } = require('../services/id');
const { dossier } = require('../services/mapRow');
const { listDiagnostiqueurs, createDiagnostiqueur } = require('../services/demandes/diagnostiqueurs');
const demandeDpe = require('../services/demandes/demandeDpe');
const { ok, fail } = require('./respond');

async function diagnostiqueurs(req, res) {
  try {
    let view = null;
    const id = toId(req.query.dossierId);
    if (id) {
      const row = await req.entrepriseDb.collection('affaire_dossiers').findOne({ _id: id });
      if (row) view = dossier(row);
    }
    ok(res, await listDiagnostiqueurs(req.entrepriseDb, view));
  } catch (error) {
    fail(res, error);
  }
}

async function addDiagnostiqueur(req, res) {
  try {
    ok(res, await createDiagnostiqueur(req.entrepriseDb, req.body));
  } catch (error) {
    fail(res, error);
  }
}

async function dpe(req, res) {
  try {
    ok(res, await demandeDpe(
      req.entrepriseDb,
      req.entrepriseId,
      req.user,
      req.params.id,
      req.body
    ));
  } catch (error) {
    fail(res, error);
  }
}

module.exports = { diagnostiqueurs, addDiagnostiqueur, dpe };
