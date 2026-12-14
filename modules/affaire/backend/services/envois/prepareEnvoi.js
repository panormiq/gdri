/**
 * FICHIER : modules/affaire/backend/services/envois/prepareEnvoi.js
 * RÔLE : Prépare la coupe à envoyer à une fiche. Le mail et le SMS seront branchés ensuite.
 */

const { envoiPublic, piecesForPublic, publicOf } = require('../../metier');
const { fail } = require('../input');
const { toId } = require('../id');
const { envoi, piece } = require('../mapRow');

async function prepareEnvoi(db, userId, dossierRawId, personneRawId) {
  const dossierIdObj = toId(dossierRawId);
  const personneIdObj = toId(personneRawId);
  if (!dossierIdObj) fail('Dossier introuvable.', 404);
  if (!personneIdObj) fail('Choisissez une fiche.');

  const dossierId = String(dossierIdObj);
  const dossier = await db.collection('affaire_dossiers').findOne({ _id: dossierIdObj });
  if (!dossier) fail('Dossier introuvable.', 404);
  const person = await db.collection('affaire_personnes').findOne({
    _id: personneIdObj,
    dossierId: dossierId
  });
  if (!person) fail('Fiche introuvable.', 404);

  const publicCode = envoiPublic(person.profil);
  const publicInfo = publicOf(publicCode);
  if (!publicInfo) fail('Coupe d\'envoi inconnue.');

  const stored = await db.collection('affaire_pieces').find({ dossierId: dossierId }).toArray();
  const pack = piecesForPublic(stored.map(piece), publicCode);
  if (!pack.length) fail('Aucune pièce à envoyer pour la coupe « ' + publicInfo.label + ' ».');

  const now = new Date();
  const doc = {
    dossierId: dossierId,
    personneId: String(personneIdObj),
    profil: person.profil,
    publicCode: publicInfo.code,
    publicLabel: publicInfo.label,
    pieces: pack.map(function (item) {
      return { id: item.id, kind: item.kind, label: item.label, filename: item.filename };
    }),
    statut: 'a_envoyer',
    createdBy: String(userId || ''),
    createdAt: now
  };
  const result = await db.collection('affaire_envois').insertOne(doc);
  await db.collection('affaire_dossiers').updateOne({ _id: dossierIdObj }, { $set: { updatedAt: now } });
  return envoi(Object.assign({ _id: result.insertedId }, doc));
}

module.exports = prepareEnvoi;
