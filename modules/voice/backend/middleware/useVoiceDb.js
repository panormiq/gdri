/**
 * FICHIER : modules/voice/backend/middleware/useVoiceDb.js
 * RÔLE : Base entreprise + index des notes et des voix.
 */

const path = require('path');
const { ObjectId } = require('mongodb');
const database = require(path.join(__dirname, '../../../../backend/config/database'));

const ready = new Set();

async function ensureIndexes(db) {
  const name = db.databaseName;
  if (ready.has(name)) return;
  await db.collection('voice_notes').createIndex({ userId: 1, createdAt: -1 });
  await db.collection('voice_speakers').createIndex({ userId: 1, name: 1 });
  ready.add(name);
}

async function useVoiceDb(req, res, next) {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ success: false, message: 'Authentification requise' });
    }

    let entrepriseId = user.currentEntrepriseId || user.entrepriseId;
    if (!entrepriseId && user.user_id) {
      try {
        const db = await database.connect();
        const userDoc = await db.collection('users').findOne({ _id: new ObjectId(user.user_id) });
        if (userDoc && userDoc.currentEntrepriseId) {
          entrepriseId = userDoc.currentEntrepriseId.toString();
        } else if (userDoc && Array.isArray(userDoc.entreprises) && userDoc.entreprises.length) {
          entrepriseId = userDoc.entreprises[0].entrepriseId.toString();
        }
      } catch (error) {
        console.error('voice: entreprise', error.message);
      }
    }

    if (!entrepriseId) {
      return res.status(400).json({
        success: false,
        message: 'Aucune entreprise active. Sélectionnez une entreprise.'
      });
    }

    req.entrepriseDb = await database.getEntrepriseDb(entrepriseId);
    if (!req.entrepriseDb) {
      return res.status(500).json({ success: false, message: 'Base entreprise inaccessible.' });
    }
    req.entrepriseId = String(entrepriseId);
    req.userId = String(user.user_id || '');
    await ensureIndexes(req.entrepriseDb);
    next();
  } catch (error) {
    console.error('voice useVoiceDb:', error.message);
    return res.status(500).json({ success: false, message: 'Erreur accès base entreprise: ' + error.message });
  }
}

module.exports = { useVoiceDb };
