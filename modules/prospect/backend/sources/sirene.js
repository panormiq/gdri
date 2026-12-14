/**
 * FICHIER : modules/prospect/backend/sources/sirene.js
 * RÔLE : Source Sirene. Les prochaines sources s'ajoutent à côté de ce fichier.
 */

const { searchSirene } = require('../services/rechercheEntreprises');

module.exports = {
  id: 'sirene',
  label: 'Sirene — Recherche d\'entreprises',
  search: searchSirene
};
