/**
 * FICHIER : modules/prospect/backend/services/contactSearch.js
 * RÔLE : Liens de recherche Google et LinkedIn pour un contact d'entreprise.
 *
 * Google et LinkedIn n'offrent pas d'API de contacts utilisable ici.
 * Ces URL s'ouvrent dans le navigateur. Aucune page n'est téléchargée.
 */

const ROLES = [
  { id: 'dirigeant', label: 'Dirigeant', terms: 'dirigeant gérant président' },
  { id: 'rh', label: 'RH', terms: 'responsable ressources humaines' },
  { id: 'acheteur', label: 'Acheteur', terms: 'acheteur responsable achats' }
];

function contactSearches(company) {
  const src = company && typeof company === 'object' ? company : {};
  const name = String(src.raisonSociale || src.nom || '').trim();
  const city = String(src.ville || '').trim();
  return ROLES.map((role) => {
    const googleQ = [name, city, 'linkedin', 'email', 'téléphone', role.terms].filter(Boolean).join(' ');
    const linkedinQ = [name, role.terms].filter(Boolean).join(' ');
    return {
      id: role.id,
      label: role.label,
      google: 'https://www.google.com/search?q=' + encodeURIComponent(googleQ),
      linkedin: 'https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent(linkedinQ)
    };
  });
}

module.exports = { contactSearches, ROLES };
