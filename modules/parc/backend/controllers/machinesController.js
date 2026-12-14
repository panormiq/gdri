/**
 * FICHIER : modules/parc/backend/controllers/machinesController.js
 * RÔLE : Handlers HTTP des machines et de leurs pièces.
 */

const listMachines = require('../services/machines/listMachines');
const getMachineById = require('../services/machines/getMachineById');
const createMachine = require('../services/machines/createMachine');
const updateMachine = require('../services/machines/updateMachine');
const deleteMachine = require('../services/machines/deleteMachine');
const addMachineLigne = require('../services/machines/addMachineLigne');
const updateMachineLigne = require('../services/machines/updateMachineLigne');
const removeMachineLigne = require('../services/machines/removeMachineLigne');
const linkMachineLigneArticle = require('../services/machines/linkMachineLigneArticle');
const createArticleForLigne = require('../services/machines/createArticleForLigne');
const orderMachineLines = require('../services/machines/orderMachineLines');

function fail(res, error, fallback) {
  const message = error.message || fallback;
  const status = /introuvable/i.test(message) ? 404 : 400;
  res.status(status).json({ success: false, message });
}

async function list(req, res) {
  try {
    const data = await listMachines(req.entrepriseDb, req.entrepriseId, {
      clientId: req.query.clientId,
      search: req.query.q || req.query.search
    });
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Erreur serveur');
  }
}

async function getById(req, res) {
  try {
    const item = await getMachineById(req.entrepriseDb, req.entrepriseId, req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Machine introuvable' });
    res.json({ success: true, data: item });
  } catch (error) {
    fail(res, error, 'Erreur serveur');
  }
}

async function create(req, res) {
  try {
    const item = await createMachine(req.entrepriseDb, req.entrepriseId, req.body || {});
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    fail(res, error, 'Erreur création');
  }
}

async function update(req, res) {
  try {
    const item = await updateMachine(req.entrepriseDb, req.entrepriseId, req.params.id, req.body || {});
    res.json({ success: true, data: item });
  } catch (error) {
    fail(res, error, 'Erreur mise à jour');
  }
}

async function remove(req, res) {
  try {
    const deleted = await deleteMachine(req.entrepriseDb, req.entrepriseId, req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Machine introuvable' });
    res.json({ success: true, data: { deleted: true } });
  } catch (error) {
    fail(res, error, 'Erreur suppression');
  }
}

async function addLigne(req, res) {
  try {
    const item = await addMachineLigne(req.entrepriseDb, req.entrepriseId, req.params.id, req.body || {});
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    fail(res, error, 'Erreur ajout pièce');
  }
}

async function updateLigne(req, res) {
  try {
    const item = await updateMachineLigne(
      req.entrepriseDb,
      req.entrepriseId,
      req.params.id,
      req.params.ligneId,
      req.body || {}
    );
    res.json({ success: true, data: item });
  } catch (error) {
    fail(res, error, 'Erreur mise à jour pièce');
  }
}

async function removeLigne(req, res) {
  try {
    const item = await removeMachineLigne(
      req.entrepriseDb,
      req.entrepriseId,
      req.params.id,
      req.params.ligneId
    );
    res.json({ success: true, data: item });
  } catch (error) {
    fail(res, error, 'Erreur suppression pièce');
  }
}

async function linkArticle(req, res) {
  try {
    const item = await linkMachineLigneArticle(
      req.entrepriseDb,
      req.entrepriseId,
      req.params.id,
      req.params.ligneId,
      req.body?.articleId
    );
    res.json({ success: true, data: item });
  } catch (error) {
    fail(res, error, 'Erreur liaison article');
  }
}

async function createArticle(req, res) {
  try {
    const item = await createArticleForLigne(
      req.entrepriseDb,
      req.entrepriseId,
      req.params.id,
      req.params.ligneId
    );
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    fail(res, error, 'Erreur création article');
  }
}

async function order(req, res) {
  try {
    const item = await orderMachineLines(
      req.entrepriseDb,
      req.entrepriseId,
      req.params.id,
      req.body || {}
    );
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    fail(res, error, 'Erreur commande');
  }
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  addLigne,
  updateLigne,
  removeLigne,
  linkArticle,
  createArticle,
  order
};
