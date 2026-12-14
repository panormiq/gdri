/**
 * FICHIER : modules/prospect/backend/services/chaineLien.js
 * RÔLE : Pose ou retire un numéro sur un échange.
 */

const { normalizeLiens } = require('./chainePieces');
const { publicEnvoi } = require('./relationEnvoi');

const COLLECTION = 'relation_envois';

async function loadEnvoi(db, entrepriseId, envoiId) {
  const doc = await db.collection(COLLECTION).findOne({
    entrepriseId: String(entrepriseId),
    envoiId: String(envoiId || '').trim()
  });
  if (!doc) {
    const error = new Error('Échange introuvable.');
    error.status = 404;
    throw error;
  }
  return doc;
}

async function setLien(db, entrepriseId, envoiId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const doc = await loadEnvoi(db, entrepriseId, envoiId);
  const current = normalizeLiens(doc.liens);
  const incoming = normalizeLiens([src]);
  if (!incoming.length) {
    const error = new Error('Indiquez le numéro à associer.');
    error.status = 400;
    throw error;
  }
  const liens = src.remove
    ? current.filter(function (item) {
      return !(incoming[0] && item.kind === incoming[0].kind && item.numero.toUpperCase() === incoming[0].numero.toUpperCase());
    })
    : normalizeLiens(current.concat(incoming));
  await db.collection(COLLECTION).updateOne(
    { entrepriseId: doc.entrepriseId, envoiId: doc.envoiId },
    { $set: { liens: liens } }
  );
  return publicEnvoi({ ...doc, liens: liens });
}

module.exports = { setLien };
