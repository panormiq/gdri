/**
 * FICHIER : modules/_vierge/backend/middleware/useEntrepriseDb.js
 * RÔLE : Attache la base Mongo de l'entreprise courante à la requête.
 *
 * SORTIES : req.entrepriseDb, req.entrepriseId, req.entrepriseRole
 *
 * Retirez ce middleware des routes si le module ne stocke rien par entreprise.
 */

const path = require('path');
const { ObjectId } = require('mongodb');
const database = require(path.join(__dirname, '../../../../backend/config/database'));

async function useEntrepriseDb(req, res, next) {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ success: false, message: 'Authentification requise' });
    }

    let entrepriseId = user.currentEntrepriseId || user.entrepriseId;

    if (!entrepriseId) {
      try {
        const db = await database.connect();
        const userDoc = await db.collection('users').findOne({ _id: new ObjectId(user.user_id) });
        if (userDoc?.currentEntrepriseId) {
          entrepriseId = userDoc.currentEntrepriseId.toString();
        } else if (Array.isArray(userDoc?.entreprises) && userDoc.entreprises.length > 0) {
          entrepriseId = userDoc.entreprises[0].entrepriseId.toString();
        }
      } catch (dbError) {
        console.error('Module vierge: erreur chargement entrepriseId:', dbError);
      }
    }

    if (!entrepriseId) {
      if (user.role === 'ADMIN_GDRI' || user.role === 'superadmin') {
        entrepriseId = 'SYSTEM';
      } else {
        return res.status(400).json({
          success: false,
          message: 'Aucune entreprise active. Veuillez sélectionner une entreprise.'
        });
      }
    }

    req.entrepriseDb = await database.getEntrepriseDb(entrepriseId);
    if (!req.entrepriseDb) {
      return res.status(500).json({
        success: false,
        message: 'Impossible de se connecter à la base de données de l\'entreprise (ID: ' + entrepriseId + ')'
      });
    }

    req.entrepriseId = String(entrepriseId);
    req.entrepriseRole = user.role;
    next();
  } catch (error) {
    console.error('Module vierge: erreur useEntrepriseDb:', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur lors de l\'accès à la base de données: ' + error.message
    });
  }
}

module.exports = { useEntrepriseDb };
