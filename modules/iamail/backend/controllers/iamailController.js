/**
 * FICHIER : modules/iamail/backend/controllers/iamailController.js
 * RÔLE : Traduit les routes HTTP vers les services IaMail.
 */

const board = require('../services/board');
const dossiers = require('../services/dossiers');
const { acceptMail } = require('../services/inbound');
const { runRelances } = require('../services/runRelances');

function handle(fn) {
  return async (req, res) => {
    try {
      const data = await fn(req);
      res.json({ success: true, data });
    } catch (error) {
      const status = error.status || 500;
      if (status >= 500) console.error('IaMail:', error);
      res.status(status).json({ success: false, message: error.message || 'Erreur' });
    }
  };
}

const workspace = handle((req) => board.listWorkspace(req.entrepriseDb, req.userId));
const createCategory = handle((req) => board.createCategory(req.entrepriseDb, req.userId, req.body || {}));
const updateCategory = handle((req) => board.updateCategory(req.entrepriseDb, req.userId, req.params.id, req.body || {}));
const removeCategory = handle((req) => board.removeCategory(req.entrepriseDb, req.userId, req.params.id));
const createStep = handle((req) => board.createStep(req.entrepriseDb, req.userId, req.params.id, req.body || {}));
const updateStep = handle((req) => board.updateStep(req.entrepriseDb, req.userId, req.params.id, req.body || {}));
const removeStep = handle((req) => board.removeStep(req.entrepriseDb, req.userId, req.params.id));
const createClient = handle((req) => board.createClient(req.entrepriseDb, req.userId, req.params.id, req.body || {}));
const updateClient = handle((req) => board.updateClient(req.entrepriseDb, req.userId, req.params.id, req.body || {}));
const removeClient = handle((req) => board.removeClient(req.entrepriseDb, req.userId, req.params.id));

const createDossier = handle((req) => dossiers.createDossier(req.entrepriseDb, req.userId, req.body || {}));
const getDossier = handle((req) => dossiers.getDossier(req.entrepriseDb, req.userId, req.params.id));
const updateFiche = handle((req) => dossiers.updateFiche(req.entrepriseDb, req.userId, req.params.id, (req.body || {}).fiche));
const createEvent = handle((req) => dossiers.createEvent(req.entrepriseDb, req.userId, req.params.id, req.body || {}));
const validateEvent = handle((req) => dossiers.validateEvent(req.entrepriseDb, req.userId, req.params.id));
const setEventDate = handle((req) => dossiers.setEventDate(req.entrepriseDb, req.userId, req.params.id, (req.body || {}).eventDate));
const setPiece = handle((req) => dossiers.setPiece(req.entrepriseDb, req.userId, req.params.id, (req.body || {}).status));

const inbound = handle(async (req) => {
  const data = await acceptMail(req.entrepriseDb, req.userId, req.body || {});
  return data;
});

const relances = handle((req) => runRelances(req.entrepriseDb, req.userId, req.entrepriseId));

module.exports = {
  workspace,
  createCategory,
  updateCategory,
  removeCategory,
  createStep,
  updateStep,
  removeStep,
  createClient,
  updateClient,
  removeClient,
  createDossier,
  getDossier,
  updateFiche,
  createEvent,
  validateEvent,
  setEventDate,
  setPiece,
  inbound,
  relances
};
