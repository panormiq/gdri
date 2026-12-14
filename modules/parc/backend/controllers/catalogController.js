/**
 * FICHIER : modules/parc/backend/controllers/catalogController.js
 * RÔLE : Recherche clients et articles GDERPI pour le parc.
 */

const isGderpiAvailable = require('../services/integrations/isGderpiAvailable');
const listGderpiClients = require('../services/integrations/listGderpiClients');
const searchGderpiArticles = require('../services/integrations/searchGderpiArticles');
const listGderpiBoutiques = require('../services/integrations/listGderpiBoutiques');

function unavailable(res) {
  return res.status(503).json({ success: false, message: 'GDERPI indisponible' });
}

function status(req, res) {
  res.json({ success: true, data: { available: isGderpiAvailable() } });
}

async function clients(req, res) {
  try {
    if (!isGderpiAvailable()) return unavailable(res);
    const data = await listGderpiClients(req.entrepriseDb, req.entrepriseId, req.query.q || req.query.search);
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Erreur recherche clients' });
  }
}

async function articles(req, res) {
  try {
    if (!isGderpiAvailable()) return unavailable(res);
    const data = await searchGderpiArticles(req.entrepriseDb, req.entrepriseId, req.query.q || req.query.search);
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Erreur recherche articles' });
  }
}

async function boutiques(req, res) {
  try {
    if (!isGderpiAvailable()) return unavailable(res);
    const data = await listGderpiBoutiques(req.entrepriseDb, req.entrepriseId);
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Erreur boutiques' });
  }
}

module.exports = { status, clients, articles, boutiques };
