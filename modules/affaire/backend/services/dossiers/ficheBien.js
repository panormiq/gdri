/**
 * FICHIER : modules/affaire/backend/services/dossiers/ficheBien.js
 * RÔLE : Superficie, validité du DPE et actions proposées sur la fiche du bien.
 */

const { text } = require('../input');

function todayIso(now) {
  const date = now instanceof Date ? now : new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return date.getFullYear() + '-' + month + '-' + day;
}

function superficieOf(value) {
  const raw = String(value == null ? '' : value).trim().replace(',', '.');
  if (!raw) return null;
  if (!/^\d+(\.\d+)?$/.test(raw)) return null;
  const number = Math.round(Number(raw) * 100) / 100;
  if (!Number.isFinite(number) || number > 1000000) return null;
  return number;
}

function dateOf(value) {
  const raw = text(value, 10);
  if (!raw) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  return raw;
}

function dpeRequis(bien) {
  return bien === 'maison' || bien === 'appartement';
}

function hasDpeFile(pieces) {
  return (pieces || []).some(function (item) {
    return item && !item.personneId && item.kind === 'dpe';
  });
}

function dpeValide(dossier, pieces) {
  return hasDpeFile(pieces);
}

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function vendeurOf(contacts) {
  const list = Array.isArray(contacts) ? contacts : [];
  const named = list.find(function (item) { return fold(item.fonction) === 'vendeur'; });
  if (named) return named;
  const principal = list.find(function (item) { return item.principal; });
  if (principal) return principal;
  return list[0] || null;
}

function personName(row) {
  return [row && row.prenom, row && row.nom].filter(Boolean).join(' ');
}

function actionsOf(dossier, pieces, now) {
  const src = dossier || {};
  const avis = src.avisValeur === 'accepte';
  const requis = dpeRequis(src.bien);
  const valide = requis ? dpeValide(src, pieces, now) : false;
  const vendeur = vendeurOf(src.contacts);
  const items = [];
  if (!avis) items.push({ code: 'accepter-avis', label: "Accepter l'avis de valeur" });
  if (avis && !src.mandatAt) items.push({ code: 'mandat', label: 'Faire le mandat' });
  if (requis && !valide) items.push({ code: 'demander-dpe', label: 'Demander le DPE' });
  return {
    avisAccepte: avis,
    mandatLe: src.mandatAt || null,
    dpeRequis: requis,
    dpeValide: valide,
    vendeur: vendeur
      ? { nom: personName(vendeur), email: vendeur.email || '' }
      : null,
    items: items
  };
}

function isPhoto(piece) {
  if (!piece || piece.personneId) return false;
  return piece.kind === 'photos' || String(piece.kind || '').indexOf('photos-') === 0;
}

function photosOf(pieces) {
  const photos = (pieces || []).filter(isPhoto).slice().sort(function (a, b) {
    if (a.kind === 'photos-principale') return -1;
    if (b.kind === 'photos-principale') return 1;
    return String(a.uploadedAt || '').localeCompare(String(b.uploadedAt || ''));
  });
  return photos;
}

module.exports = {
  todayIso,
  superficieOf,
  dateOf,
  dpeRequis,
  dpeValide,
  vendeurOf,
  actionsOf,
  photosOf
};
