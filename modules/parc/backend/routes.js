/**
 * FICHIER : modules/parc/backend/routes.js
 * RÔLE : Routes API Parc.
 */

const express = require('express');
const router = express.Router();
const path = require('path');
const { authenticateJWT } = require(path.join(__dirname, '../../../backend/config/jwt'));
const { useParcEntrepriseDb } = require('./middleware/useParcEntrepriseDb');
const { requireParcRole } = require('./middleware/requireParcRole');
const machinesController = require('./controllers/machinesController');
const catalogController = require('./controllers/catalogController');

const readRoles = ['USER_ENTITY', 'ADMIN_ENTITY'];
const writeRoles = ['USER_ENTITY', 'ADMIN_ENTITY'];
const auth = [authenticateJWT, useParcEntrepriseDb];

router.get('/health', (req, res) => {
  res.json({ success: true, module: 'parc', version: '0.1.0' });
});

router.get('/integrations/gderpi/status', ...auth, requireParcRole(readRoles), catalogController.status);
router.get('/clients', ...auth, requireParcRole(readRoles), catalogController.clients);
router.get('/articles', ...auth, requireParcRole(readRoles), catalogController.articles);
router.get('/boutiques', ...auth, requireParcRole(readRoles), catalogController.boutiques);

router.get('/machines', ...auth, requireParcRole(readRoles), machinesController.list);
router.post('/machines', ...auth, requireParcRole(writeRoles), machinesController.create);
router.get('/machines/:id', ...auth, requireParcRole(readRoles), machinesController.getById);
router.patch('/machines/:id', ...auth, requireParcRole(writeRoles), machinesController.update);
router.delete('/machines/:id', ...auth, requireParcRole(writeRoles), machinesController.remove);

router.post('/machines/:id/lignes', ...auth, requireParcRole(writeRoles), machinesController.addLigne);
router.post('/machines/:id/commander', ...auth, requireParcRole(writeRoles), machinesController.order);
router.patch('/machines/:id/lignes/:ligneId', ...auth, requireParcRole(writeRoles), machinesController.updateLigne);
router.delete('/machines/:id/lignes/:ligneId', ...auth, requireParcRole(writeRoles), machinesController.removeLigne);
router.post('/machines/:id/lignes/:ligneId/lier', ...auth, requireParcRole(writeRoles), machinesController.linkArticle);
router.post('/machines/:id/lignes/:ligneId/article', ...auth, requireParcRole(writeRoles), machinesController.createArticle);

module.exports = router;
