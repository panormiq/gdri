/**
 * FICHIER : modules/affaire/backend/services/personnes/createPersonne.js
 * RÔLE : Fiche visiteur (ou autre profil) depuis le numéro d'appel et le texto.
 */

const { profilOf, parseSms, phoneDigits } = require('../../metier');
const { text, fail } = require('../input');
const { toId } = require('../id');
const { personne } = require('../mapRow');

function filled(value, fallback) {
  return value || fallback || '';
}

async function createPersonne(db, dossierRawId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const dossierIdObj = toId(dossierRawId);
  if (!dossierIdObj) fail('Dossier introuvable.', 404);
  const dossier = await db.collection('affaire_dossiers').findOne({ _id: dossierIdObj });
  if (!dossier) fail('Dossier introuvable.', 404);

  const profil = profilOf(text(src.profil, 40)) || profilOf('visiteur');
  const phone = phoneDigits(src.telephone);
  if (phone.length < 9 || phone.length > 15) fail('Numéro de téléphone invalide.');

  const parsed = parseSms(src.texte);
  const now = new Date();
  const doc = {
    dossierId: String(dossierIdObj),
    profil: profil.code,
    telephone: phone,
    prenom: filled(text(src.prenom, 80), parsed.prenom),
    nom: filled(text(src.nom, 80), parsed.nom),
    email: filled(text(src.email, 160), parsed.email),
    texte: text(src.texte, 2000),
    createdAt: now
  };
  const result = await db.collection('affaire_personnes').insertOne(doc);
  await db.collection('affaire_dossiers').updateOne({ _id: dossierIdObj }, { $set: { updatedAt: now } });
  return personne(Object.assign({ _id: result.insertedId }, doc));
}

module.exports = createPersonne;
