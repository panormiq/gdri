/**
 * FICHIER : modules/affaire/backend/services/dossiers/getDossier.js
 * RÔLE : Dossier, pièces, fiches et coupes par public.
 */

const { piecesForPublic, catalog } = require('../../metier');
const { loadReglages, bienIn, pieceOf } = require('../reglages/store');
const { fail } = require('../input');
const { toId } = require('../id');
const mapRow = require('../mapRow');
const { echangesBien } = require('../fiches/echangesBien');
const { actionsOf } = require('./ficheBien');
const { besoins } = require('./etapesBien');

function covers(live, uploaded, code) {
  return uploaded.some(function (item) {
    if (item.personneId) return false;
    if (item.kind === code) return true;
    return (live.pieces || []).some(function (parent) {
      return parent.code === code && (parent.subtypes || []).some(function (sub) { return sub.code === item.kind; });
    });
  });
}

async function rowsOf(db, name, dossierId, sort) {
  return db.collection(name).find({ dossierId: dossierId }).sort(sort).limit(200).toArray();
}

async function getDossier(db, rawId, entrepriseId) {
  const id = toId(rawId);
  if (!id) fail('Dossier introuvable.', 404);
  const row = await db.collection('affaire_dossiers').findOne({ _id: id });
  if (!row) fail('Dossier introuvable.', 404);
  const dossierId = String(id);
  const pieces = (await rowsOf(db, 'affaire_pieces', dossierId, { uploadedAt: 1 })).map(mapRow.piece);
  const personnes = (await rowsOf(db, 'affaire_personnes', dossierId, { createdAt: -1 })).map(mapRow.personne);
  const envois = (await rowsOf(db, 'affaire_envois', dossierId, { createdAt: -1 })).map(mapRow.envoi);
  const demandes = (await rowsOf(db, 'affaire_demandes', dossierId, { createdAt: -1 })).map(function (item) {
    return {
      id: item._id != null ? String(item._id) : '',
      cible: item.cible || '',
      canal: item.canal || '',
      sujet: item.sujet || '',
      destinataires: item.destinataires || [],
      createdAt: item.createdAt || null
    };
  });
  const live = await loadReglages(db);
  pieces.forEach(function (item) {
    const kind = pieceOf(live, item.kind);
    if (!kind) return;
    item.label = kind.label;
    const filtre = (kind.filtres || []).find(function (row) { return row.code === item.filtre; });
    if (filtre) item.filtreLabel = filtre.label;
  });
  const bien = bienIn(live, row.bien) || bienIn(live, 'maison') || live.biens[0] || { code: 'maison', label: 'Maison' };
  const view = mapRow.dossier(row);
  view.bien = bien.code;
  view.bienLabel = bien.label;
  const publics = (live.publics && live.publics.length) ? live.publics : catalog().publics;
  return {
    dossier: view,
    pieces: pieces,
    personnes: personnes,
    envois: envois,
    echanges: await echangesBien(db, entrepriseId, view, personnes, envois, demandes),
    actions: actionsOf(view, pieces),
    besoins: besoins(live, view, pieces),
    coupes: publics.map(function (item) {
      const missing = (item.documents || []).filter(function (doc) {
        return doc.obligatoire && !covers(live, pieces, doc.code);
      }).map(function (doc) {
        const kind = (live.pieces || []).find(function (piece) { return piece.code === doc.code; });
        return kind ? kind.label : doc.code;
      });
      return {
        code: item.code,
        label: item.label,
        pieces: piecesForPublic(pieces, item.code),
        missing: missing
      };
    })
  };
}

module.exports = getDossier;
