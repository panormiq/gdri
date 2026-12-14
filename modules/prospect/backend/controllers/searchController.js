/**
 * FICHIER : modules/prospect/backend/controllers/searchController.js
 * RÔLE : Recherche d'entreprises et liste des sources.
 */

const { parseSearchQuery } = require('../services/searchQuery');
const { searchNaf } = require('../services/nafLabels');
const { assistSearch } = require('../services/assistSearch');
const { listSources, searchSource } = require('../sources/registry');

function sources(req, res) {
  res.json({ success: true, data: listSources() });
}

function naf(req, res) {
  res.json({ success: true, data: searchNaf(req.query.q) });
}

async function assist(req, res) {
  try {
    const outcome = await assistSearch(req.user && req.user.entrepriseId, req.body && req.body.besoin);
    if (outcome.error) {
      return res.status(outcome.status || 400).json({ success: false, message: outcome.error });
    }
    res.json({ success: true, data: outcome.value });
  } catch (error) {
    res.status(502).json({ success: false, message: 'L\'assistant est indisponible.' });
  }
}

async function search(req, res) {
  const parsed = parseSearchQuery(req.query);
  if (parsed.error) {
    return res.status(400).json({ success: false, message: parsed.error });
  }

  try {
    const data = await searchSource(req.query.source, parsed.value);
    res.json({ success: true, data });
  } catch (error) {
    const status = error.status || 502;
    res.status(status).json({
      success: false,
      message: error.message || 'Recherche impossible.'
    });
  }
}

module.exports = { sources, naf, assist, search };
