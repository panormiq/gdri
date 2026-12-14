/**
 * FICHIER : modules/prospect/backend/controllers/historyController.js
 * RÔLE : Historique des recherches, conservation et suppression.
 */

const { listSearches, rememberSearch, keepSearch, removeSearch } = require('../services/searchHistory');

function scopeOf(req) {
  return {
    entrepriseId: req.entrepriseId,
    userId: String((req.user && req.user.user_id) || '')
  };
}

function fail(res, error, fallback) {
  res.status(error.status || 500).json({
    success: false,
    message: error.message || fallback
  });
}

async function list(req, res) {
  try {
    const data = await listSearches(req.entrepriseDb, scopeOf(req), new Date());
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Historique indisponible.');
  }
}

async function remember(req, res) {
  try {
    const data = await rememberSearch(
      req.entrepriseDb,
      scopeOf(req),
      req.body && req.body.query,
      new Date()
    );
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Recherche non conservée.');
  }
}

async function keep(req, res) {
  try {
    const data = await keepSearch(req.entrepriseDb, scopeOf(req), req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Enregistrement impossible.');
  }
}

async function remove(req, res) {
  try {
    const data = await removeSearch(req.entrepriseDb, scopeOf(req), req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Suppression impossible.');
  }
}

module.exports = { list, remember, keep, remove };
