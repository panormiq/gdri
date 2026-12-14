/**
 * FICHIER : modules/prospect/backend/routes.js
 * RÔLE : Routes /api/prospect.
 */

const express = require('express');
const path = require('path');
const { authenticateJWT } = require(path.join(__dirname, '../../../backend/config/jwt'));
const { requireProspectRole } = require('./middleware/requireProspectRole');
const searchController = require('./controllers/searchController');
const historyController = require('./controllers/historyController');
const ficheController = require('./controllers/ficheController');
const appReleaseController = require('./controllers/appReleaseController');
const chaineController = require('./controllers/chaineController');
const devisRelanceController = require('./controllers/devisRelanceController');
const { useProspectDb } = require('./middleware/useProspectDb');

const router = express.Router();
const roles = ['USER_ENTITY', 'ADMIN_ENTITY'];
const auth = [authenticateJWT, requireProspectRole(roles)];

router.get('/health', (req, res) => {
  res.json({ success: true, module: 'prospect', version: '0.1.0' });
});

router.get('/sources', ...auth, searchController.sources);
router.get('/naf', ...auth, searchController.naf);
router.post('/assist', ...auth, searchController.assist);
router.get('/search', ...auth, searchController.search);

const stored = [...auth, useProspectDb];
router.get('/recherches', ...stored, historyController.list);
router.post('/recherches', ...stored, historyController.remember);
router.post('/recherches/:id/conserver', ...stored, historyController.keep);
router.delete('/recherches/:id', ...stored, historyController.remove);
router.get('/devis', ...stored, ficheController.devisChoices);
router.post('/devis/:id/mail/apercu', ...stored, devisRelanceController.apercu);
router.post('/devis/:id/echange', ...stored, devisRelanceController.echange);
router.post('/devis/:id/etat', ...stored, devisRelanceController.etat);
router.get('/fiches', ...stored, ficheController.list);
router.post('/fiches', ...stored, ficheController.create);
router.post('/fiches/:id/publier', ...stored, ficheController.publish);
router.post('/fiches/:id/role', ...stored, ficheController.setRole);
router.post('/fiches/:id/etiquettes', ...stored, ficheController.etiquette);
router.post('/fiches/:id/contacts', ...stored, ficheController.addContact);
router.post('/fiches/:id/suivis', ...stored, ficheController.suivi);
router.post('/fiches/:id/suivis/:suiviId/etat', ...stored, ficheController.etatSuivi);
router.post('/fiches/:id/courriers/etat', ...stored, ficheController.etatCourrier);
router.get('/envois', ...stored, ficheController.envois);
router.post('/envois/:id/liens', ...stored, chaineController.lien);
router.get('/chaine', ...stored, chaineController.search);
router.post('/visiteurs', ...stored, chaineController.visiteur);
router.post('/visiteurs/dossier', ...stored, chaineController.dossier);
router.get('/suivi', ...stored, ficheController.suiviProjet);
router.post('/envois', ...stored, ficheController.creerEnvoi);
router.get('/campagnes/destinataires', ...stored, ficheController.destinataires);
router.post('/campagnes', ...stored, ficheController.campagne);
router.get('/appels', ...stored, ficheController.appels);
router.post('/appels', ...stored, ficheController.importerAppels);
router.delete('/appels/:id', ...stored, ficheController.supprimerAppel);
router.post('/appels/proposer', ...stored, ficheController.proposerAppel);
router.get('/appels/a-passer', ...stored, ficheController.appelEnAttente);
router.post('/appels/a-passer/:id/consommer', ...stored, ficheController.consommerAppel);
router.post('/appels/:id/associer', ...stored, ficheController.associerAppel);
router.post('/appels/:id/note', ...stored, ficheController.noterAppel);
router.post('/appels/:id/ordinateur', ...stored, ficheController.ordinateurAppel);
router.post('/appels/:id/etat', ...stored, ficheController.etatAppel);
router.post('/partages', ...stored, ficheController.partage);
router.post('/fiches/:id/courriers', ...stored, ficheController.courrier);
router.get('/app', appReleaseController.version);
router.get('/app/apk', appReleaseController.apk);
router.get('/modeles', ...stored, ficheController.modeles);
router.get('/modele', ...stored, ficheController.modele);
router.post('/modele/envoyer', ...stored, ficheController.envoyerModele);

module.exports = router;
