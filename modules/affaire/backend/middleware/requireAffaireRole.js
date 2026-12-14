/**
 * FICHIER : modules/affaire/backend/middleware/requireAffaireRole.js
 * RÔLE : Contrôle d'accès. ADMIN_GDRI et superadmin passent toujours.
 */

function requireAffaireRole(roles) {
  const allowed = new Set([...(roles || []), 'ADMIN_GDRI', 'superadmin']);
  return function (req, res, next) {
    if (!req.user) return res.status(401).json({ success: false, message: 'Non authentifié' });
    if (!allowed.has(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }
    next();
  };
}

module.exports = { requireAffaireRole };
