/**
 * FICHIER : modules/affaire/backend/services/pieces/addPiece.js
 * RÔLE : Range un fichier dans le dossier, ou sur la fiche d'un visiteur.
 */

const fs = require('fs');
const path = require('path');
const { loadReglages, pieceOf, bienIn } = require('../reglages/store');
const { text, fail } = require('../input');
const { toId } = require('../id');
const { piece } = require('../mapRow');
const dossierDir = require('../uploadDir');

const EXT_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.heic': 'image/heic',
  '.heif': 'image/heif'
};

function mimeOk(kind, file) {
  if (kind.mime.indexOf(file.mimetype) >= 0) return true;
  if (file.mimetype && file.mimetype !== 'application/octet-stream') return false;
  const ext = path.extname(file.originalname || '').toLowerCase();
  return kind.mime.indexOf(EXT_MIME[ext] || '') >= 0;
}

function moveFile(from, to) {
  try {
    fs.renameSync(from, to);
  } catch (error) {
    fs.copyFileSync(from, to);
    fs.unlinkSync(from);
  }
}

async function dropMatching(db, query) {
  const rows = await db.collection('affaire_pieces').find(query).toArray();
  for (const existing of rows) {
    if (existing.storagePath && fs.existsSync(existing.storagePath)) {
      try { fs.unlinkSync(existing.storagePath); } catch (error) { /* fichier déjà absent */ }
    }
    await db.collection('affaire_pieces').deleteOne({ _id: existing._id });
  }
}

function partieOf(live, bien, kindCode, raw) {
  const row = bienIn(live, bien);
  const doc = row && (row.documents || []).find(function (item) { return item.code === kindCode; });
  const split = doc ? doc.parPartie === true : kindCode === 'dpe';
  if (!split) return { code: '', label: '' };
  const parties = row && Array.isArray(row.parties) && row.parties.length
    ? row.parties
    : [{ code: 'bien', label: 'Le bien' }];
  const asked = text(raw, 40) || 'bien';
  return parties.find(function (item) { return item.code === asked; }) || parties[0];
}

async function addPiece(db, entrepriseId, userId, dossierRawId, kindCode, file, personneRawId, filtreRaw, partieRaw) {
  if (!file || !file.path) fail('Choisissez un fichier.');
  const dossierIdObj = toId(dossierRawId);
  if (!dossierIdObj) fail('Dossier introuvable.', 404);
  const dossier = await db.collection('affaire_dossiers').findOne({ _id: dossierIdObj });
  if (!dossier) fail('Dossier introuvable.', 404);

  const live = await loadReglages(db);
  const kind = pieceOf(live, kindCode);
  if (!kind) fail('Type de pièce inconnu.');
  const bien = dossier.bien || 'maison';
  if (kind.biens && kind.biens.indexOf(bien) < 0) fail('Cette pièce n\'est pas prévue pour ce type de bien.');
  if (!mimeOk(kind, file)) fail('Type de fichier non autorisé pour ' + kind.label + '.');

  let personneId = '';
  if (kind.sur === 'personne') {
    const personObj = toId(personneRawId);
    if (!personObj) fail('Cette pièce se range sur une fiche.');
    const person = await db.collection('affaire_personnes').findOne({
      _id: personObj,
      dossierId: String(dossierIdObj)
    });
    if (!person) fail('Fiche introuvable.', 404);
    personneId = String(personObj);
  }

  let filtre = '';
  let filtreLabel = '';
  if (kind.photo && text(filtreRaw, 40)) {
    const found = (kind.filtres || []).find(function (item) { return item.code === text(filtreRaw, 40); });
    if (!found) fail('Sous-filtre inconnu.');
    filtre = found.code;
    filtreLabel = found.label;
  }

  const dossierId = String(dossierIdObj);
  const partie = partieOf(live, bien, kind.code, partieRaw);
  if (!kind.multiple) {
    const query = { dossierId: dossierId, kind: kind.code, personneId: personneId };
    if (!partie.code || partie.code === 'bien') {
      query.$or = [{ partie: 'bien' }, { partie: '' }, { partie: { $exists: false } }];
    } else {
      query.partie = partie.code;
    }
    await dropMatching(db, query);
  }

  const dir = dossierDir(entrepriseId, dossierId);
  fs.mkdirSync(dir, { recursive: true });
  const safeName = Date.now() + '-' + String(file.originalname || 'piece').replace(/[^a-zA-Z0-9._-]/g, '_');
  const dest = path.join(dir, safeName);
  moveFile(file.path, dest);

  const now = new Date();
  const doc = {
    dossierId: dossierId,
    personneId: personneId,
    kind: kind.code,
    label: kind.label,
    partie: partie.code,
    partieLabel: partie.label,
    filtre: filtre,
    filtreLabel: filtreLabel,
    publics: kind.publics.slice(),
    filename: file.originalname || safeName,
    storagePath: dest,
    mimeType: file.mimetype || '',
    size: file.size || 0,
    uploadedBy: String(userId || ''),
    uploadedAt: now
  };
  const result = await db.collection('affaire_pieces').insertOne(doc);
  await db.collection('affaire_dossiers').updateOne({ _id: dossierIdObj }, { $set: { updatedAt: now } });
  return piece(Object.assign({ _id: result.insertedId }, doc));
}

module.exports = addPiece;
