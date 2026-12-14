/**
 * FICHIER : modules/prospect/backend/services/contactEtat.js
 * RÔLE : Change l'état et l'action d'un contact déjà enregistré.
 */

const crypto = require('crypto');
const { loadOwnedFiche, patchFiche } = require('./ficheStore');
const { STATUTS, ACTIONS, knownKey, needsRelance, relanceDate, personName } = require('./suiviRules');

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function fail(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function keysOf(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    statut: knownKey(STATUTS, src.statut),
    action: knownKey(ACTIONS, src.action)
  };
}

function currentPatch(doc, statut, action) {
  const patch = { statut: statut, action: action };
  if (needsRelance(action)) {
    if (!doc.relanceAt) patch.relanceAt = relanceDate(7);
    patch.relanceAction = action;
    patch.relanceSentAt = null;
  } else {
    patch.relanceAt = null;
    patch.relanceSentAt = null;
    patch.relanceAttemptAt = null;
  }
  return patch;
}

function contactLabel(contact) {
  return [personName(contact && contact.prenom), personName(contact && contact.nom)].filter(Boolean).join(' ') || 'Contact';
}

async function setSuiviEtat(db, entrepriseId, ficheId, suiviId, raw) {
  const doc = await loadOwnedFiche(db, entrepriseId, ficheId);
  if (!doc) throw fail('Fiche introuvable.', 404);
  const id = text(suiviId, 80);
  const suivis = (Array.isArray(doc.suivis) ? doc.suivis : []).map(function (item) { return { ...item }; });
  const index = suivis.findIndex(function (item) { return item.suiviId === id; });
  if (index < 0) throw fail('Contact introuvable.', 404);
  const next = keysOf(raw);
  suivis[index].statut = next.statut;
  suivis[index].action = next.action;
  const patch = { suivis: suivis };
  if (index === suivis.length - 1) Object.assign(patch, currentPatch(doc, next.statut, next.action));
  return patchFiche(db, doc, patch);
}

async function setCourrierEtat(db, entrepriseId, ficheId, raw) {
  const doc = await loadOwnedFiche(db, entrepriseId, ficheId);
  if (!doc) throw fail('Fiche introuvable.', 404);
  const src = raw && typeof raw === 'object' ? raw : {};
  const mailId = text(src.mailId, 80);
  if (!mailId) throw fail('Mail introuvable.', 400);
  const contact = (doc.contacts || []).find(function (item) { return item.contactId === text(src.contactId, 80); });
  if (!contact) throw fail('Choisissez un contact de la fiche.', 400);
  const suivis = (Array.isArray(doc.suivis) ? doc.suivis : []).map(function (item) { return { ...item }; });
  const next = keysOf(src);
  let index = suivis.findIndex(function (item) { return item.mailId === mailId; });
  if (index < 0) {
    const at = src.at ? new Date(src.at) : new Date();
    suivis.push({
      suiviId: crypto.randomUUID(),
      at: Number.isNaN(at.getTime()) ? new Date() : at,
      canal: 'mail',
      contactId: contact.contactId,
      contactNom: contactLabel(contact),
      resume: text(src.resume, 500) || 'Mail envoyé',
      statut: next.statut,
      action: next.action,
      envoi: 'ok',
      message: '',
      mailId: mailId
    });
    index = suivis.length - 1;
  } else {
    suivis[index].statut = next.statut;
    suivis[index].action = next.action;
  }
  const patch = { suivis: suivis };
  if (index === suivis.length - 1) Object.assign(patch, currentPatch(doc, next.statut, next.action));
  return patchFiche(db, doc, patch);
}

async function applyCurrentState(db, doc, statut, action) {
  if (!doc) return null;
  return patchFiche(db, doc, currentPatch(doc, statut, action));
}

module.exports = {
  keysOf,
  setSuiviEtat,
  setCourrierEtat,
  applyCurrentState
};
