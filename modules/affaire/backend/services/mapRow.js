/**
 * FICHIER : modules/affaire/backend/services/mapRow.js
 * RÔLE : Forme renvoyée au client. Le chemin disque ne sort pas.
 */

const { proprietairesOf } = require('./fiches/proprietaires');
const { adresseOf, adresseLigne } = require('./fiches/adresseBien');

function idOf(row) {
  return row && row._id != null ? String(row._id) : '';
}

function decisionOf(value) {
  if (!value || !value.code) return null;
  return {
    code: String(value.code),
    label: value.label || '',
    etape: value.etape || '',
    at: value.at instanceof Date ? value.at.toISOString() : String(value.at || '')
  };
}

function rendezVousOf(value) {
  if (!value || !value.at) return null;
  const at = value.at instanceof Date ? value.at.toISOString() : String(value.at);
  const duree = Math.round(Number(value.duree));
  return {
    at: at,
    contactId: value.contactId || '',
    duree: Number.isFinite(duree) && duree > 0 ? duree : 120,
    echangeId: value.echangeId || '',
    rappel: value.rappel === true,
    rappelAt: value.rappelAt ? (value.rappelAt instanceof Date ? value.rappelAt.toISOString() : String(value.rappelAt)) : '',
    rappelVu: value.rappelVu === true
  };
}

function rendezVousMap(value, etape) {
  if (!value || typeof value !== 'object') return {};
  if (value.at) {
    const one = rendezVousOf(value);
    const key = String(value.etape || etape || 'prospect');
    return one ? { [key]: one } : {};
  }
  const map = {};
  Object.keys(value).forEach(function (key) {
    if (!/^[a-z0-9-]{1,40}$/.test(key)) return;
    const one = rendezVousOf(value[key]);
    if (one) map[key] = one;
  });
  return map;
}

function rendezVousActuel(row) {
  const map = rendezVousMap(row && row.rendezVous, row && row.etape);
  return map[(row && row.etape) || 'prospect'] || null;
}

function dossier(row) {
  if (!row) return null;
  const adresse = adresseOf(row);
  return {
    id: idOf(row),
    metier: row.metier || '',
    bien: row.bien || 'maison',
    titre: row.titre || '',
    reference: row.reference || '',
    adresse: adresse,
    adresseLigne: adresseLigne(adresse),
    contacts: proprietairesOf(row),
    superficie: row.superficie == null || row.superficie === '' ? null : row.superficie,
    avisValeur: row.avisValeur || '',
    mandatAt: row.mandatAt || null,
    dpeJusqu: row.dpeJusqu || '',
    etape: row.etape || 'prospect',
    decision: decisionOf(row.decision),
    rendezVous: rendezVousActuel(row),
    rendezVousEtapes: rendezVousMap(row.rendezVous, row.etape),
    statut: row.statut || 'ouverte',
    createdAt: row.createdAt || null,
    updatedAt: row.updatedAt || null
  };
}

function piece(row) {
  if (!row) return null;
  return {
    id: idOf(row),
    dossierId: row.dossierId || '',
    personneId: row.personneId || '',
    kind: row.kind || '',
    label: row.label || '',
    partie: row.partie || '',
    partieLabel: row.partieLabel || '',
    filtre: row.filtre || '',
    filtreLabel: row.filtreLabel || '',
    publics: row.publics || [],
    filename: row.filename || '',
    mimeType: row.mimeType || '',
    size: row.size || 0,
    uploadedAt: row.uploadedAt || null
  };
}

function personne(row) {
  if (!row) return null;
  return {
    id: idOf(row),
    dossierId: row.dossierId || '',
    profil: row.profil || '',
    telephone: row.telephone || '',
    prenom: row.prenom || '',
    nom: row.nom || '',
    email: row.email || '',
    texte: row.texte || '',
    createdAt: row.createdAt || null
  };
}

function envoi(row) {
  if (!row) return null;
  return {
    id: idOf(row),
    dossierId: row.dossierId || '',
    personneId: row.personneId || '',
    profil: row.profil || '',
    publicCode: row.publicCode || '',
    publicLabel: row.publicLabel || '',
    pieces: row.pieces || [],
    statut: row.statut || '',
    createdAt: row.createdAt || null
  };
}

module.exports = { dossier, piece, personne, envoi, rendezVousMap, rendezVousActuel };
