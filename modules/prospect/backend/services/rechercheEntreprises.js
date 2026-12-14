/**
 * FICHIER : modules/prospect/backend/services/rechercheEntreprises.js
 * RÔLE : Interroge l'API publique Recherche d'entreprises (Sirene).
 */

const { mapEntreprise } = require('./mapEntreprise');
const { getNafLabels } = require('./nafLabels');

const { FLAGS } = require('./searchQuery');

const API_URL = 'https://recherche-entreprises.api.gouv.fr/search';
const TIMEOUT_MS = 12000;
const FILTERS = [
  'q',
  'code_postal',
  'departement',
  'region',
  'code_commune',
  'epci',
  'code_collectivite_territoriale',
  'activite_principale',
  'section_activite_principale',
  'categorie_entreprise',
  'tranche_effectif_salarie',
  'ca_min',
  'ca_max',
  'resultat_net_min',
  'resultat_net_max',
  'nature_juridique',
  'etat_administratif',
  'nom_personne',
  'prenoms_personne',
  'type_personne',
  'date_naissance_personne_min',
  'date_naissance_personne_max',
  'id_convention_collective',
  'id_finess',
  'id_rge',
  'id_uai',
  'sort_by_size'
].concat(FLAGS);

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function sireneErrorMessage(status, detail) {
  const text = String(detail || '').trim();
  if (/3 caract/i.test(text)) {
    return 'Saisissez au moins 3 caractères, ou ajoutez un filtre (département, code postal, NAF…).';
  }
  if (/activite_principale/i.test(text)) {
    return 'Le code NAF est incomplet ou inconnu. Exemple : 10.71C.';
  }
  if (status === 429) return 'Trop de recherches. Réessayez dans un instant.';
  if (text && text.length <= 180 && !/valeurs valides/i.test(text)) return text;
  if (status === 400) {
    return 'La base Sirene a refusé cette recherche. Précisez le nom (3 caractères minimum) ou un code NAF complet, par exemple 10.71C.';
  }
  return 'La base Sirene a renvoyé une erreur (' + status + ').';
}

function buildUrl(query) {
  const params = new URLSearchParams();
  FILTERS.forEach((key) => {
    if (query[key]) params.set(key, String(query[key]));
  });
  params.set('page', String(query.page || 1));
  params.set('per_page', String(query.per_page || 20));
  params.set('limite_matching_etablissements', '1');
  return API_URL + '?' + params.toString();
}

async function searchSirene(query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(buildUrl(query), {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'GDRI-Prospect/0.1'
      },
      signal: controller.signal
    });
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw httpError(504, 'La recherche d\'entreprises n\'a pas répondu.');
    }
    throw httpError(502, 'Impossible de joindre la base Sirene.');
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 429) {
    throw httpError(429, sireneErrorMessage(429, ''));
  }
  if (!response.ok) {
    let detail = '';
    try {
      const raw = await response.text();
      const parsed = JSON.parse(raw);
      detail = parsed && (parsed.erreur || parsed.message) ? String(parsed.erreur || parsed.message) : '';
    } catch (error) {
      detail = '';
    }
    const status = response.status >= 400 && response.status < 500 ? 400 : 502;
    throw httpError(status, sireneErrorMessage(response.status, detail));
  }

  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    throw httpError(502, 'Réponse Sirene illisible.');
  }

  const labels = getNafLabels();
  const rows = Array.isArray(payload.results) ? payload.results : [];
  return {
    results: rows.map((row) => mapEntreprise(row, labels)),
    total: Number(payload.total_results) || 0,
    page: Number(payload.page) || query.page || 1,
    per_page: Number(payload.per_page) || query.per_page || 20,
    total_pages: Number(payload.total_pages) || 0
  };
}

module.exports = { searchSirene, sireneErrorMessage };
