// middleware/entreprise/access/checkEntrepriseAccess.js
// La DB entreprise est déjà choisie par useCurrentEntrepriseDb.
// Ne pas comparer req.params.id (id collection/template/document) à l'entreprise.

const checkEntrepriseAccess = async (req, res, next) => {
  try {
    const user = req.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Non authentifié'
      });
    }

    if (user.role === 'ADMIN_GDRI' || user.role === 'superadmin') {
      return next();
    }

    const entrepriseId = req.entrepriseId || user.currentEntrepriseId || user.entrepriseId;
    if (!entrepriseId) {
      return res.status(400).json({
        success: false,
        error: 'Aucune entreprise active'
      });
    }

    return next();
  } catch (error) {
    console.error('❌ checkEntrepriseAccess error:', error);
    return res.status(500).json({
      success: false,
      error: 'Erreur lors de la vérification des permissions'
    });
  }
};

module.exports = { checkEntrepriseAccess };
