/**
 * FICHIER : modules/affaire/backend/services/fiches/addProprietaire.js
 * RÔLE : Ajoute un propriétaire au bien, contact de sa fiche.
 */

const normalizeClientContact = require('../../../../gderpi/backend/services/clients/normalizeClientContact');
const { text, fail } = require('../input');
const { toId } = require('../id');
const { proprietairesOf, ensurePrincipal } = require('./proprietaires');

async function addProprietaire(db, dossierRawId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const id = toId(dossierRawId);
  if (!id) fail('Dossier introuvable.', 404);
  const row = await db.collection('affaire_dossiers').findOne({ _id: id });
  if (!row) fail('Dossier introuvable.', 404);

  const contact = normalizeClientContact({
    prenom: text(src.prenom, 80),
    nom: text(src.nom, 80),
    email: text(src.email, 160),
    telephone: text(src.telephone, 40),
    fonction: 'Propriétaire',
    principal: false
  });
  if (!contact.prenom && !contact.nom && !contact.email && !contact.telephone) {
    fail('Indiquez un nom, un email ou un téléphone.');
  }

  const list = ensurePrincipal(proprietairesOf(row).concat([contact]));
  await db.collection('affaire_dossiers').updateOne({ _id: id }, {
    $set: { contacts: list, updatedAt: new Date() },
    $unset: { mandantNom: '', mandantTelephone: '' }
  });
  return list;
}

module.exports = addProprietaire;
