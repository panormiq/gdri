/**
 * FICHIER : modules/prospect/backend/controllers/devisRelanceController.js
 * RÔLE : Échange ou changement d'état d'un devis depuis Relation.
 */

const { noterEchange, setDevisEtat, apercuMail } = require('../services/devisRelance');

function fail(res, error, fallback) {
  res.status(error.status || 400).json({
    success: false,
    message: error.message || fallback
  });
}

async function apercu(req, res) {
  try {
    const data = await apercuMail(req.entrepriseDb, req.entrepriseId, req.params.id, req.user);
    res.json({ success: true, data: data });
  } catch (error) {
    fail(res, error, 'Aperçu indisponible.');
  }
}

async function echange(req, res) {
  try {
    const data = await noterEchange(req.entrepriseDb, req.entrepriseId, req.params.id, req.body || {}, req.user);
    res.json({ success: true, data: data, message: data.titre });
  } catch (error) {
    fail(res, error, 'Échange non noté.');
  }
}

async function etat(req, res) {
  try {
    const data = await setDevisEtat(req.entrepriseDb, req.entrepriseId, req.params.id, req.body || {});
    res.json({ success: true, data: data });
  } catch (error) {
    fail(res, error, 'Statut non changé.');
  }
}

module.exports = { echange, etat, apercu };
