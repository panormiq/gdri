/**
 * FICHIER : modules/affaire/backend/services/fiches/journalTelephone.js
 * RÔLE : Appels et textos remontés du téléphone, avec le contact connu pour le numéro.
 */

const { phoneDigits, samePhone } = require('../../../../prospect/frontend/assets/js/appel-commands');
const { lireTexte, prettyPhone } = require('./lireTelephone');

function splitNom(label) {
  const parts = String(label || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { prenom: '', nom: '' };
  if (parts.length === 1) return { prenom: '', nom: parts[0] };
  return { prenom: parts[0], nom: parts.slice(1).join(' ') };
}

async function safeFind(db, name, query, sorted) {
  try {
    let cursor = db.collection(name).find(query);
    if (sorted) cursor = cursor.sort({ at: -1 }).limit(40);
    else cursor = cursor.limit(400);
    return await cursor.toArray();
  } catch (error) {
    return [];
  }
}

async function knownPeople(db, entrepriseId) {
  const people = [];
  const annuaire = await safeFind(db, 'annuaire_contacts', { entrepriseId: String(entrepriseId) }, false);
  annuaire.forEach(function (row) {
    people.push({
      prenom: row.prenom || '',
      nom: row.nom || '',
      email: row.email || '',
      telephone: row.telephone || ''
    });
  });
  const fiches = await safeFind(db, 'prospect_fiches', { entrepriseId: String(entrepriseId) }, false);
  fiches.forEach(function (fiche) {
    (fiche.contacts || []).forEach(function (contact) {
      people.push({
        prenom: contact.prenom || '',
        nom: contact.nom || '',
        email: contact.email || '',
        telephone: contact.telephone || ''
      });
    });
  });
  return people;
}

function matchPerson(people, telephone, fallbackName) {
  const hit = people.find(function (person) { return samePhone(person.telephone, telephone); });
  if (hit && (hit.prenom || hit.nom)) {
    return { prenom: hit.prenom || '', nom: hit.nom || '', email: hit.email || '', connu: true };
  }
  const split = splitNom(fallbackName);
  return { prenom: split.prenom, nom: split.nom, email: hit && hit.email || '', connu: Boolean(split.prenom || split.nom) };
}

function when(value) {
  return value instanceof Date ? value.toISOString() : String(value || '');
}

async function journalTelephone(db, entrepriseId) {
  const people = await knownPeople(db, entrepriseId);
  const calls = await safeFind(db, 'relation_appels', {
    entrepriseId: String(entrepriseId),
    deleted: { $ne: true }
  }, true);
  const texts = await safeFind(db, 'relation_envois', {
    entrepriseId: String(entrepriseId),
    kind: 'sms'
  }, true);
  return {
    appels: calls.filter(function (row) { return phoneDigits(row.telephone).length >= 9; }).map(function (row) {
      const person = matchPerson(people, row.telephone, row.contactNom);
      return {
        id: String(row.appelId || row._id || ''),
        at: when(row.at),
        direction: row.direction || '',
        telephone: prettyPhone(row.telephone),
        prenom: person.prenom,
        nom: person.nom,
        email: person.email,
        connu: person.connu,
        note: row.note || ''
      };
    }),
    textos: texts.map(function (row) {
      const read = lireTexte(row.detail || row.titre || '');
      const phone = read.telephone || prettyPhone(row.telephone || '');
      const person = matchPerson(people, phone, row.contactNom);
      return {
        id: String(row.envoiId || row._id || ''),
        at: when(row.at),
        texte: read.texte,
        telephone: phone,
        prenom: person.prenom || read.prenom,
        nom: person.nom || read.nom,
        email: person.email || read.email
      };
    })
  };
}

module.exports = journalTelephone;
