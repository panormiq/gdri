/**
 * FICHIER : modules/_vierge/backend/middleware/requireModuleRole.js
 * RÔLE : N'accepte que les rôles passés en argument, plus ADMIN_GDRI et superadmin.
 *
 * À placer après authenticateJWT, qui remplit req.user.
 */

function requireModuleRole(roles = []) {
  const allowed = new Set([...(roles || []), 'ADMIN_GDRI', 'superadmin']);

  return (req, res, next) => {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ success: false, message: 'Non authentifié' });
    }
    if (!allowed.has(user.role)) {
      return res.status(403).json({ success: false, message: 'Accès refusé pour ce module' });
    }
    next();
  };
}

module.exports = { requireModuleRole };
