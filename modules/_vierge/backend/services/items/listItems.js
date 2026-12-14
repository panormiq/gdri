/**
 * FICHIER : modules/_vierge/backend/services/items/listItems.js
 * RÔLE : Liste les documents de l'entreprise.
 *
 * Collection : vierge_items. Renommez-la en copiant le module
 * pour ne pas partager les données avec un autre module.
 */

const COLLECTION = 'vierge_items';

async function listItems(db, entrepriseId) {
  await db.collection(COLLECTION).createIndex({ entrepriseId: 1, updated_at: -1 });
  const docs = await db.collection(COLLECTION)
    .find({ entrepriseId: String(entrepriseId) })
    .sort({ updated_at: -1 })
    .limit(100)
    .toArray();

  return docs.map((doc) => ({
    id: String(doc._id),
    title: doc.title || '',
    updated_at: doc.updated_at || null
  }));
}

module.exports = listItems;
