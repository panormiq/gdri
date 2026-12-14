/**
 * FICHIER : modules/_vierge/backend/controllers/itemsController.js
 * RÔLE : Traduit la requête HTTP en appel de service et renvoie le JSON.
 *
 * NE PAS : requêter Mongo ici. La lecture est dans services/items/listItems.js.
 */

const listItems = require('../services/items/listItems');

async function list(req, res) {
  try {
    const data = await listItems(req.entrepriseDb, req.entrepriseId);
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || 'Erreur serveur' });
  }
}

module.exports = { list };
