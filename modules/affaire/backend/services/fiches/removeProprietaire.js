/**
 * FICHIER : modules/affaire/backend/services/fiches/removeProprietaire.js
 * RÔLE : Retire un propriétaire de la fiche du bien.
 */

const { fail } = require('../input');
const { toId } = require('../id');
const { proprietairesOf, ensurePrincipal } = require('./proprietaires');

async function removeProprietaire(db, dossierRawId, contactId) {
  const id = toId(dossierRawId);
  if (!id) fail('Dossier introuvable.', 404);
  const row = await db.collection('affaire_dossiers').findOne({ _id: id });
  if (!row) fail('Dossier introuvable.', 404);
  const wanted = String(contactId || '');
  const current = proprietairesOf(row);
  if (!current.some(function (item) { return item.id === wanted; })) fail('Propriétaire introuvable.', 404);
  const list = ensurePrincipal(current.filter(function (item) { return item.id !== wanted; }));
  await db.collection('affaire_dossiers').updateOne({ _id: id }, {
    $set: { contacts: list, updatedAt: new Date() },
    $unset: { mandantNom: '', mandantTelephone: '' }
  });
  return list;
}

module.exports = removeProprietaire;
