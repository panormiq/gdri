/**
 * FICHIER : modules/voice/backend/middleware/requireVoiceRole.js
 */

function requireVoiceRole(roles) {
  const allowed = new Set([].concat(roles || [], ['ADMIN_GDRI', 'superadmin']));
  return function (req, res, next) {
    if (!req.user) return res.status(401).json({ success: false, message: 'Non authentifié' });
    if (!allowed.has(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }
    next();
  };
}

module.exports = { requireVoiceRole };
