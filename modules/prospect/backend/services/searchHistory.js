/**
 * FICHIER : modules/prospect/backend/services/searchHistory.js
 * RÔLE : Historique des recherches Prospect, effacé au bout de 24 h sauf si enregistré.
 */

const crypto = require('crypto');
const { cleanQuery, searchLabel } = require('./searchLabel');

const COLLECTION = 'prospect_recherches';
const DAY_MS = 24 * 60 * 60 * 1000;

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

let indexesReady = null;

async function collectionOf(db) {
  const col = db.collection(COLLECTION);
  if (!indexesReady && typeof col.createIndex === 'function') {
    indexesReady = Promise.all([
      col.createIndex({ entrepriseId: 1, userId: 1, createdAt: -1 }),
      col.createIndex({ entrepriseId: 1, userId: 1, query: 1 })
    ]).catch(() => {});
  }
  if (indexesReady) await indexesReady;
  return col;
}

function publicSearch(doc) {
  return {
    id: doc.searchId,
    label: doc.label,
    query: doc.query,
    saved: doc.saved === true,
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
    expiresAt: doc.expiresAt instanceof Date ? doc.expiresAt.toISOString() : doc.expiresAt || null
  };
}

async function listSearches(db, scope, now) {
  const col = await collectionOf(db);
  const moment = now instanceof Date ? now : new Date();
  await col.deleteMany({
    entrepriseId: scope.entrepriseId,
    userId: scope.userId,
    saved: false,
    expiresAt: { $lte: moment }
  });
  const rows = await col.find({
    entrepriseId: scope.entrepriseId,
    userId: scope.userId
  }).sort({ createdAt: -1 }).limit(30).toArray();
  return rows.map(publicSearch);
}

async function rememberSearch(db, scope, query, now) {
  const clean = cleanQuery(query);
  if (!clean) throw httpError(400, 'Recherche vide.');
  const col = await collectionOf(db);
  const moment = now instanceof Date ? now : new Date();
  const existing = await col.findOne({
    entrepriseId: scope.entrepriseId,
    userId: scope.userId,
    query: clean
  });
  if (existing && existing.saved) return publicSearch(existing);

  const expiresAt = new Date(moment.getTime() + DAY_MS);
  const label = searchLabel(clean);
  if (existing) {
    await col.updateOne(
      { searchId: existing.searchId, entrepriseId: scope.entrepriseId, userId: scope.userId },
      { $set: { createdAt: moment, expiresAt, label } }
    );
    return publicSearch({ ...existing, createdAt: moment, expiresAt, label, saved: false });
  }

  const doc = {
    searchId: crypto.randomUUID(),
    entrepriseId: scope.entrepriseId,
    userId: scope.userId,
    query: clean,
    label,
    saved: false,
    createdAt: moment,
    expiresAt
  };
  await col.insertOne(doc);
  return publicSearch(doc);
}

async function keepSearch(db, scope, searchId) {
  const col = await collectionOf(db);
  const id = String(searchId || '').trim();
  const existing = await col.findOne({
    searchId: id,
    entrepriseId: scope.entrepriseId,
    userId: scope.userId
  });
  if (!existing) throw httpError(404, 'Recherche introuvable.');
  await col.updateOne(
    { searchId: id, entrepriseId: scope.entrepriseId, userId: scope.userId },
    { $set: { saved: true, expiresAt: null } }
  );
  return publicSearch({ ...existing, saved: true, expiresAt: null });
}

async function removeSearch(db, scope, searchId) {
  const col = await collectionOf(db);
  const id = String(searchId || '').trim();
  const result = await col.deleteOne({
    searchId: id,
    entrepriseId: scope.entrepriseId,
    userId: scope.userId
  });
  if (!result || result.deletedCount === 0) throw httpError(404, 'Recherche introuvable.');
  return { id };
}

module.exports = { listSearches, rememberSearch, keepSearch, removeSearch, DAY_MS };
