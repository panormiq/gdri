/**
 * FICHIER : modules/prospect/backend/services/suiviRules.js
 * RÔLE : États, actions et date de relance d'une fiche prospect.
 */

const STATUTS = {
  interesse: 'Intéressé',
  pas_interesse: 'Pas intéressé',
  incertain: 'Incertain',
  actif: 'Actif',
  a_suivre: 'À suivre',
  inactif: 'Inactif',
  reference: 'Référencé',
  a_consulter: 'À consulter'
};

const ACTIONS = {
  a_relancer: 'À relancer',
  attente_retour: 'En attente de retour',
  perdu: 'Perdu',
  attente_ref: 'En attente de réf pour le client',
  attente_tarif: 'En attente de tarif',
  attente_delai: 'En attente de délai',
  arrete: 'Ne fournit plus'
};

const RELANCE_ACTIONS = {
  a_relancer: true,
  attente_retour: true,
  attente_ref: true,
  attente_tarif: true,
  attente_delai: true
};

function knownKey(map, value) {
  const key = String(value || '').trim();
  return Object.prototype.hasOwnProperty.call(map, key) ? key : '';
}

function needsRelance(action) {
  return RELANCE_ACTIONS[action] === true;
}

function relanceDate(days, from) {
  const count = Number(days);
  const span = Number.isFinite(count) && count >= 1 && count <= 90 ? Math.round(count) : 7;
  const start = from instanceof Date ? from : new Date();
  return new Date(start.getTime() + span * 24 * 60 * 60 * 1000);
}

function personName(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw !== raw.toUpperCase()) return raw;
  return raw.toLowerCase().replace(/(^|[\s'-])([a-zà-ÿ])/g, function (match, sep, letter) {
    return sep + letter.toUpperCase();
  });
}

module.exports = {
  STATUTS,
  ACTIONS,
  knownKey,
  needsRelance,
  relanceDate,
  personName
};
