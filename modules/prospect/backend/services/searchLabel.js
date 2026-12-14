/**
 * FICHIER : modules/prospect/backend/services/searchLabel.js
 * RÔLE : Normalise une recherche Prospect et en fait un libellé court.
 */

function cleanQuery(query) {
  const params = new URLSearchParams(String(query || '').replace(/^\?/, ''));
  params.delete('page');
  params.delete('per_page');
  const entries = Array.from(params.entries()).filter((pair) => String(pair[1] || '').trim());
  entries.sort((left, right) => (left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0));
  return new URLSearchParams(entries).toString().slice(0, 2000);
}

function searchLabel(query) {
  const params = new URLSearchParams(cleanQuery(query));
  const parts = [];
  const text = params.get('q');
  const naf = params.get('activite') || params.get('activite_principale');
  const place = [params.get('code_postal'), params.get('departement'), params.get('region')].filter(Boolean);
  const person = [params.get('prenoms_personne'), params.get('nom_personne')].filter(Boolean).join(' ');
  if (text) parts.push(text);
  if (naf) parts.push(naf);
  if (place.length) parts.push(place.join(' '));
  if (person) parts.push(person);
  return parts.join(' · ').slice(0, 140) || 'Recherche';
}

module.exports = { cleanQuery, searchLabel };
