/**
 * FICHIER : modules/affaire/backend/services/fiches/saveProprietaires.js
 * RÔLE : Remplace les contacts de la fiche du bien.
 */

const { fail } = require('../input');
const { toId } = require('../id');
const { contactsFromRaw } = require('./proprietaires');

async function saveProprietaires(db, dossierRawId, rawList) {
  const id = toId(dossierRawId);
  if (!id) fail('Dossier introuvable.', 404);
  const row = await db.collection('affaire_dossiers').findOne({ _id: id });
  if (!row) fail('Dossier introuvable.', 404);
  const list = contactsFromRaw(rawList);
  await db.collection('affaire_dossiers').updateOne({ _id: id }, {
    $set: { contacts: list, updatedAt: new Date() },
    $unset: { mandantNom: '', mandantTelephone: '' }
  });
  return list;
}

module.exports = saveProprietaires;
