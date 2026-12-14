/**
 * FICHIER : modules/affaire/backend/services/fiches/echangesBien.js
 * RÔLE : Liste des échanges d'une maison — fiches, coupes, appels et textos des numéros du bien.
 */

const { profilOf } = require('../../metier');
const { samePhone } = require('../../../../prospect/frontend/assets/js/appel-commands');
const { prettyPhone } = require('./lireTelephone');
const journalTelephone = require('./journalTelephone');

function atOf(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function who(row) {
  return [row && row.prenom, row && row.nom].filter(Boolean).join(' ');
}

function clip(value) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, 180);
}

function phonesOf(dossier, personnes) {
  const found = [];
  (dossier && dossier.contacts || []).concat(personnes || []).forEach(function (row) {
    const phone = prettyPhone(row && row.telephone);
    if (!phone) return;
    if (found.some(function (item) { return samePhone(item, phone); })) return;
    found.push(phone);
  });
  return found;
}

function touches(phones, telephone) {
  return phones.some(function (phone) { return samePhone(phone, telephone); });
}

function demandeTitre(item) {
  const cible = item && item.cible;
  if (cible === 'preparatif') return 'Préparation R1';
  if (cible === 'rendez-vous') return item.canal === 'sms' ? 'Rendez-vous par texto' : 'Rendez-vous par mail';
  if (cible === 'vendeur' || cible === 'relance-vendeur') return 'Relance vendeur';
  if (cible === 'relance-client') return 'Relance client';
  return 'Demande de devis';
}

function assembleEchanges(src) {
  const input = src && typeof src === 'object' ? src : {};
  const personnes = input.personnes || [];
  const envois = input.envois || [];
  const phones = phonesOf(input.dossier, personnes);
  const rows = [];

  personnes.forEach(function (person) {
    const profil = profilOf(person.profil);
    rows.push({
      id: 'fiche:' + (person.id || ''),
      at: atOf(person.createdAt),
      kind: 'fiche',
      titre: 'Fiche ' + ((profil && profil.label) || 'visiteur'),
      qui: who(person),
      telephone: prettyPhone(person.telephone),
      detail: clip(person.texte)
    });
  });

  envois.forEach(function (item) {
    const person = personnes.find(function (row) { return row.id === item.personneId; }) || {};
    const files = (item.pieces || []).map(function (piece) { return piece.filename; }).filter(Boolean);
    rows.push({
      id: 'envoi:' + (item.id || ''),
      at: atOf(item.createdAt),
      kind: 'envoi',
      titre: 'Coupe « ' + (item.publicLabel || 'dossier') + ' » à envoyer',
      qui: who(person),
      telephone: prettyPhone(person.telephone),
      detail: files.join(', ')
    });
  });

  (input.appels || []).forEach(function (row) {
    if (!touches(phones, row.telephone)) return;
    rows.push({
      id: 'appel:' + (row.id || ''),
      at: atOf(row.at),
      kind: 'appel',
      titre: row.direction === 'sortant' ? 'Appel sortant' : 'Appel entrant',
      qui: who(row),
      telephone: prettyPhone(row.telephone),
      detail: clip(row.note || '')
    });
  });

  (input.textos || []).forEach(function (row) {
    if (!touches(phones, row.telephone)) return;
    rows.push({
      id: 'texto:' + (row.id || ''),
      at: atOf(row.at),
      kind: 'texto',
      titre: 'Texto',
      qui: who(row),
      telephone: prettyPhone(row.telephone),
      detail: clip(row.texte)
    });
  });

  (input.demandes || []).forEach(function (item) {
    const names = (item.destinataires || []).map(function (row) {
      return row.nom || row.email;
    }).filter(Boolean);
    rows.push({
      id: 'demande:' + (item.id || ''),
      at: atOf(item.createdAt),
      kind: 'demande',
      titre: demandeTitre(item),
      qui: names.join(', '),
      telephone: '',
      detail: clip(item.sujet)
    });
  });

  rows.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  return rows;
}

async function echangesBien(db, entrepriseId, dossier, personnes, envois, demandes) {
  let appels = [];
  let textos = [];
  if (db && entrepriseId) {
    const journal = await journalTelephone(db, entrepriseId);
    appels = journal.appels || [];
    textos = journal.textos || [];
  }
  return assembleEchanges({
    dossier: dossier,
    personnes: personnes,
    envois: envois,
    demandes: demandes || [],
    appels: appels,
    textos: textos
  });
}

module.exports = { assembleEchanges, echangesBien };
