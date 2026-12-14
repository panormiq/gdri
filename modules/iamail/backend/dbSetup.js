/**
 * FICHIER : modules/iamail/backend/dbSetup.js
 * RÔLE : Index des collections IaMail sur la base entreprise.
 */

const COL = require('./services/collections');

async function prepareEntrepriseDb(entrepriseDb) {
  await entrepriseDb.collection(COL.CATEGORIES).createIndex({ userId: 1, updatedAt: -1 });
  await entrepriseDb.collection(COL.STEPS).createIndex({ userId: 1, categoryId: 1, sortOrder: 1 });
  await entrepriseDb.collection(COL.CLIENTS).createIndex({ userId: 1, categoryId: 1 });
  await entrepriseDb.collection(COL.DOSSIERS).createIndex({ userId: 1, numero: 1 }, { unique: true });
  await entrepriseDb.collection(COL.EVENTS).createIndex({ userId: 1, dossierId: 1 });
  await entrepriseDb.collection(COL.PIECES).createIndex({ eventId: 1, documentKey: 1 }, { unique: true });
  await entrepriseDb.collection(COL.DRAFTS).createIndex({ eventId: 1, delayDays: 1 }, { unique: true });
  await entrepriseDb.collection(COL.DRAFTS).createIndex({ userId: 1, dossierId: 1, createdAt: -1 });
}

module.exports = { prepareEntrepriseDb };
