/**
 * FICHIER : modules/iamail/backend/middleware/useIamailDb.js
 * RÔLE : Ouvre la base entreprise et prépare les index IaMail.
 */

const path = require('path');
const { ObjectId } = require('mongodb');
const database = require(path.join(__dirname, '../../../../backend/config/database'));
const { prepareEntrepriseDb } = require('../dbSetup');

async function resolveEntrepriseId(user) {
  let entrepriseId = user.currentEntrepriseId || user.entrepriseId;
  if (entrepriseId) return String(entrepriseId);
  const db = await database.connect();
  const userDoc = await db.collection('users').findOne({ _id: new ObjectId(user.user_id) });
  if (userDoc && userDoc.currentEntrepriseId) return String(userDoc.currentEntrepriseId);
  if (userDoc && Array.isArray(userDoc.entreprises) && userDoc.entreprises.length > 0) {
    return String(userDoc.entreprises[0].entrepriseId);
  }
  return '';
}

async function useIamailDb(req, res, next) {
  try {
    const user = req.user;
    if (!user) return res.status(401).json({ success: false, message: 'Authentification requise' });

    let entrepriseId = await resolveEntrepriseId(user);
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

    const entrepriseDb = await database.getEntrepriseDb(entrepriseId);
    if (!entrepriseDb) {
      return res.status(500).json({ success: false, message: 'Impossible de se connecter à la base entreprise' });
    }

    req.entrepriseDb = entrepriseDb;
    req.entrepriseId = entrepriseId;
    req.userId = String(user.user_id || '');
    await prepareEntrepriseDb(entrepriseDb);
    next();
  } catch (error) {
    console.error('IaMail useIamailDb:', error);
    return res.status(500).json({ success: false, message: 'Erreur accès base entreprise: ' + error.message });
  }
}

module.exports = { useIamailDb };
