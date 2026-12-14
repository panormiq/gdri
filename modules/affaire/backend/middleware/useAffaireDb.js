/**
 * FICHIER : modules/affaire/backend/middleware/useAffaireDb.js
 * RÔLE : Base Mongo de l'entreprise active, puis index Affaire.
 */

const path = require('path');
const { ObjectId } = require('mongodb');
const database = require(path.join(__dirname, '../../../../backend/config/database'));
const { prepareEntrepriseDb } = require('../dbSetup');

const useAffaireDb = async (req, res, next) => {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, message: 'Authentification requise' });

    let entrepriseId = user.currentEntrepriseId || user.entrepriseId;
    if (!entrepriseId) {
      const db = await database.connect();
      const userDoc = await db.collection('users').findOne({ _id: new ObjectId(user.user_id) });
      if (userDoc && userDoc.currentEntrepriseId) {
        entrepriseId = userDoc.currentEntrepriseId.toString();
      } else if (userDoc && Array.isArray(userDoc.entreprises) && userDoc.entreprises.length > 0) {
        entrepriseId = userDoc.entreprises[0].entrepriseId.toString();
      }
    }

    if (!entrepriseId) {
      if (user.role === 'ADMIN_GDRI' || user.role === 'superadmin') entrepriseId = 'SYSTEM';
      else {
        return res.status(400).json({
          success: false,
          message: 'Aucune entreprise active. Veuillez sélectionner une entreprise.'
        });
      }
    }

    req.entrepriseDb = await database.getEntrepriseDb(entrepriseId);
    if (!req.entrepriseDb) {
      return res.status(500).json({ success: false, message: 'Impossible de se connecter à la base entreprise' });
    }
    req.entrepriseId = entrepriseId;
    req.userId = user.user_id;
    await prepareEntrepriseDb(req.entrepriseDb);
    next();
  } catch (error) {
    console.error('Affaire useAffaireDb:', error);
    return res.status(500).json({ success: false, message: 'Erreur accès base entreprise' });
  }
};

module.exports = { useAffaireDb };
