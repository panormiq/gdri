/**
 * FICHIER : modules/affaire/backend/routes.js
 * RÔLE : Routes /api/affaire — dossiers, pièces, fiches, envois.
 */

const path = require('path');
const os = require('os');
const express = require('express');
const multer = require('multer');
const { authenticateJWT } = require(path.join(__dirname, '../../../backend/config/jwt'));
const { useAffaireDb } = require('./middleware/useAffaireDb');
const { requireAffaireRole } = require('./middleware/requireAffaireRole');
const dossierController = require('./controllers/dossierController');
const pieceController = require('./controllers/pieceController');
const personneController = require('./controllers/personneController');
const envoiController = require('./controllers/envoiController');
const proprietaireController = require('./controllers/proprietaireController');
const telephoneController = require('./controllers/telephoneController');
const parametresController = require('./controllers/parametresController');
const demandeController = require('./controllers/demandeController');

const router = express.Router();
const upload = multer({
  dest: path.join(os.tmpdir(), 'affaire-uploads'),
  limits: { fileSize: 25 * 1024 * 1024, files: 1 }
});

const roles = ['USER_ENTITY', 'ADMIN_ENTITY'];
const auth = [authenticateJWT, useAffaireDb, requireAffaireRole(roles)];

router.get('/health', ...auth, function (req, res) {
  res.json({ success: true, message: 'Module Affaire opérationnel', entrepriseId: req.entrepriseId });
});

router.get('/metier', ...auth, dossierController.metier);
router.get('/parametres', ...auth, parametresController.get);
router.put('/parametres', ...auth, parametresController.save);
router.get('/telephone', ...auth, telephoneController.journal);
router.post('/telephone/lire', ...auth, telephoneController.lire);

router.get('/dossiers', ...auth, dossierController.list);
router.post('/dossiers', ...auth, dossierController.create);
router.get('/dossiers/:id', ...auth, dossierController.getById);
router.put('/dossiers/:id', ...auth, dossierController.update);
router.post('/dossiers/:id/actions', ...auth, dossierController.action);
router.get('/diagnostiqueurs', ...auth, demandeController.diagnostiqueurs);
router.post('/diagnostiqueurs', ...auth, demandeController.addDiagnostiqueur);
router.post('/dossiers/:id/dpe', ...auth, demandeController.dpe);
router.post('/dossiers/:id/contacts', ...auth, proprietaireController.add);
router.put('/dossiers/:id/contacts', ...auth, proprietaireController.replace);
router.delete('/dossiers/:id/contacts/:contactId', ...auth, proprietaireController.remove);
router.post('/dossiers/:id/pieces', ...auth, upload.single('file'), pieceController.add);
router.get('/pieces/:id/fichier', ...auth, pieceController.download);
router.post('/dossiers/:id/personnes', ...auth, personneController.create);
router.post('/dossiers/:id/envois', ...auth, envoiController.create);

module.exports = router;
