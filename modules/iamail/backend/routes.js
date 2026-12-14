/**
 * FICHIER : modules/iamail/backend/routes.js
 * RÔLE : Routes /api/iamail.
 */

const express = require('express');
const path = require('path');
const { authenticateJWT } = require(path.join(__dirname, '../../../backend/config/jwt'));
const { useIamailDb } = require('./middleware/useIamailDb');
const { requireIamailRole } = require('./middleware/requireIamailRole');
const api = require('./controllers/iamailController');

const router = express.Router();
const roles = ['USER_ENTITY', 'ADMIN_ENTITY'];
const auth = [authenticateJWT, useIamailDb, requireIamailRole(roles)];

router.get('/health', (req, res) => {
  res.json({ success: true, module: 'iamail', version: '0.1.0' });
});

router.get('/workspace', ...auth, api.workspace);

router.post('/categories', ...auth, api.createCategory);
router.put('/categories/:id', ...auth, api.updateCategory);
router.delete('/categories/:id', ...auth, api.removeCategory);

router.post('/categories/:id/steps', ...auth, api.createStep);
router.put('/steps/:id', ...auth, api.updateStep);
router.delete('/steps/:id', ...auth, api.removeStep);

router.post('/categories/:id/clients', ...auth, api.createClient);
router.put('/clients/:id', ...auth, api.updateClient);
router.delete('/clients/:id', ...auth, api.removeClient);

router.post('/dossiers', ...auth, api.createDossier);
router.get('/dossiers/:id', ...auth, api.getDossier);
router.put('/dossiers/:id/fiche', ...auth, api.updateFiche);
router.post('/dossiers/:id/events', ...auth, api.createEvent);

router.post('/events/:id/validate', ...auth, api.validateEvent);
router.put('/events/:id/date', ...auth, api.setEventDate);
router.patch('/pieces/:id', ...auth, api.setPiece);

router.post('/inbound', ...auth, api.inbound);
router.post('/relances/run', ...auth, api.relances);

module.exports = router;
