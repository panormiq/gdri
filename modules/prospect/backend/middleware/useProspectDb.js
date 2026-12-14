/**
 * FICHIER : modules/prospect/backend/middleware/useProspectDb.js
 * RÔLE : Attache la base de l'entreprise courante aux routes Prospect.
 */

const path = require('path');
const database = require(path.join(__dirname, '../../../../backend/config/database'));

async function useProspectDb(req, res, next) {
  try {
    const user = req.user || {};
    const entrepriseId = user.entrepriseId || user.currentEntrepriseId;
    if (!entrepriseId) {
      return res.status(400).json({
        success: false,
        message: 'Aucune entreprise active. Sélectionnez une entreprise.'
      });
    }
    const entrepriseDb = await database.getEntrepriseDb(String(entrepriseId));
    if (!entrepriseDb) {
      return res.status(500).json({ success: false, message: 'Base entreprise inaccessible.' });
    }
    req.entrepriseDb = entrepriseDb;
    req.entrepriseId = String(entrepriseId);
    next();
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Base entreprise inaccessible.' });
  }
}

module.exports = { useProspectDb };
