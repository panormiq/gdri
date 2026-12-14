/**
 * FICHIER : modules/prospect/backend/controllers/chaineController.js
 * RÔLE : Recherche de chaîne, lien sur un échange, fiche visiteur.
 */

const { searchChaine } = require('../services/searchChaine');
const { setLien } = require('../services/chaineLien');
const { openVisiteur, envoyerDossier } = require('../services/visiteurDossier');

function fail(res, error, fallback) {
  res.status(error.status || 500).json({
    success: false,
    message: error.message || fallback
  });
}

async function search(req, res) {
  try {
    const data = await searchChaine(req.entrepriseDb, req.entrepriseId, req.query && req.query.q);
    res.json({ success: true, data: data });
  } catch (error) {
    fail(res, error, 'Chaîne introuvable.');
  }
}

async function lien(req, res) {
  try {
    const data = await setLien(req.entrepriseDb, req.entrepriseId, req.params.id, req.body);
    res.json({ success: true, data: data, message: 'Numéro associé à l\'échange.' });
  } catch (error) {
    fail(res, error, 'Association impossible.');
  }
}

async function visiteur(req, res) {
  try {
    const data = await openVisiteur(req.entrepriseDb, req.entrepriseId, req.body);
    res.json({ success: true, data: data, message: 'Fiche visiteur enregistrée.' });
  } catch (error) {
    fail(res, error, 'Fiche visiteur impossible.');
  }
}

async function dossier(req, res) {
  try {
    const data = await envoyerDossier(req.entrepriseDb, req.entrepriseId, req.body);
    res.json({ success: true, data: data, message: data.message });
  } catch (error) {
    fail(res, error, 'Dossier non associé.');
  }
}

module.exports = { search, lien, visiteur, dossier };
