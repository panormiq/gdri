/**
 * FICHIER : modules/affaire/backend/dbSetup.js
 * RÔLE : Index Mongo des collections Affaire, par base entreprise.
 */

async function prepareEntrepriseDb(entrepriseDb) {
  await entrepriseDb.collection('affaire_dossiers').createIndex({ updatedAt: -1 });
  await entrepriseDb.collection('affaire_pieces').createIndex({ dossierId: 1, kind: 1 });
  await entrepriseDb.collection('affaire_personnes').createIndex({ dossierId: 1, createdAt: -1 });
  await entrepriseDb.collection('affaire_envois').createIndex({ dossierId: 1, createdAt: -1 });
  await entrepriseDb.collection('affaire_demandes').createIndex({ dossierId: 1, createdAt: -1 });
  await entrepriseDb.collection('affaire_diagnostiqueurs').createIndex({ email: 1 });
}

module.exports = { prepareEntrepriseDb };
