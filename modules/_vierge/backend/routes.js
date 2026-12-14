/**
 * FICHIER : modules/_vierge/backend/routes.js
 * RÔLE : Routes HTTP. Montées sur /api/vierge (voir package.json → "routes").
 *
 * GET /health  →  /api/vierge/health   (sans auth, pour vérifier le chargement)
 * GET /items   →  /api/vierge/items    (JWT + entreprise + rôle)
 */

const express = require('express');
const path = require('path');
const { authenticateJWT } = require(path.join(__dirname, '../../../backend/config/jwt'));
const { useEntrepriseDb } = require('./middleware/useEntrepriseDb');
const { requireModuleRole } = require('./middleware/requireModuleRole');
const itemsController = require('./controllers/itemsController');

const router = express.Router();
const readRoles = ['USER_ENTITY', 'ADMIN_ENTITY'];

router.get('/health', (req, res) => {
  res.json({ success: true, module: 'vierge' });
});

router.get(
  '/items',
  authenticateJWT,
  useEntrepriseDb,
  requireModuleRole(readRoles),
  itemsController.list
);

module.exports = router;
