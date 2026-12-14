/**
 * FICHIER : modules/affaire/backend/services/fiches/lireTelephone.js
 * RÔLE : Extrait d'un texto le téléphone, l'email et le nom.
 */

const { parseSms } = require('../../metier');
const { phoneDigits } = require('../../../../prospect/frontend/assets/js/appel-commands');

function prettyPhone(value) {
  const digits = phoneDigits(value);
  if (digits.length === 10) return digits.replace(/(\d{2})(?=\d)/g, '$1 ').trim();
  return digits;
}

function findPhone(texte) {
  const raw = String(texte || '');
  const match = raw.match(/(?:\+|00)?33[\s.\-]*[1-9](?:[\s.\-]?\d{2}){4}|0[\s.\-]*[1-9](?:[\s.\-]?\d{2}){4}/);
  return match ? prettyPhone(match[0]) : '';
}

function lireTexte(texte) {
  const raw = String(texte == null ? '' : texte).trim();
  const parsed = parseSms(raw);
  return {
    prenom: parsed.prenom,
    nom: parsed.nom,
    email: parsed.email,
    telephone: findPhone(raw),
    texte: raw
  };
}

module.exports = { lireTexte, findPhone, prettyPhone };
