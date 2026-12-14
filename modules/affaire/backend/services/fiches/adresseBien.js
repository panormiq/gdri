/**
 * FICHIER : modules/affaire/backend/services/fiches/adresseBien.js
 * RÔLE : Adresse du bien, même forme que l'adresse d'une fiche client GDERPI.
 */

const normalizeClientAddress = require('../../../../gderpi/backend/services/clients/normalizeClientAddress');

function adresseOf(row) {
  const src = row && typeof row === 'object' ? row : {};
  if (src.adresse && typeof src.adresse === 'object') return normalizeClientAddress(src.adresse);
  const line = typeof src.adresse === 'string' ? src.adresse : '';
  return normalizeClientAddress({ adresse: line, pays: line ? 'France' : '' });
}

function adresseLigne(adresse) {
  const a = adresse && typeof adresse === 'object' ? adresse : {};
  const city = [a.codePostal, a.ville].filter(Boolean).join(' ');
  const bits = [a.adresse, a.complement, city].filter(Boolean);
  if (!bits.length) return '';
  if (a.pays) bits.push(a.pays);
  return bits.join(', ');
}

module.exports = { adresseOf, adresseLigne };
