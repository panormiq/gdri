/**
 * FICHIER : modules/prospect/backend/services/searchQuery.js
 * RÔLE : Valide les critères de recherche d'entreprises (API Sirene).
 */

const DEPARTEMENT = /^(0[1-9]|[1-8]\d|9[0-5]|2A|2B|97[1-6])$/;
const CODE_POSTAL = /^\d{5}$/;
const COMMUNE = /^[0-9]{2}[0-9AB][0-9]{2}$/;
const EFFECTIFS = new Set(['NN', '00', '01', '02', '03', '11', '12', '21', '22', '31', '32', '41', '42', '51', '52', '53']);
const CATEGORIES = new Set(['PME', 'ETI', 'GE']);
const SECTIONS = new Set('ABCDEFGHIJKLMNOPQRSTU'.split(''));
const REGIONS = new Set(['01', '02', '03', '04', '06', '11', '24', '27', '28', '32', '44', '52', '53', '75', '76', '84', '93', '94']);
const NATURES = new Set(Object.keys(require('../data/natures-juridiques.json')));
const { alignRegion, isOnlyPlace } = require('./places');
const { activiteFromText, completeNafList } = require('./nafLabels');
const FLAGS = [
  'convention_collective_renseignee',
  'egapro_renseignee',
  'est_achats_responsables',
  'est_alim_confiance',
  'est_association',
  'est_bio',
  'est_collectivite_territoriale',
  'est_entrepreneur_individuel',
  'est_entrepreneur_spectacle',
  'est_ess',
  'est_finess',
  'est_organisme_formation',
  'est_patrimoine_vivant',
  'est_qualiopi',
  'est_rge',
  'est_siae',
  'est_administration',
  'est_societe_mission',
  'est_uai'
];

function fail(message) {
  return { error: message };
}

function keywordBeside(text, code) {
  const parts = String(text || '').trim().split(/\s+/).filter(Boolean);
  const kept = parts.filter((part) => {
    const word = part.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const singular = word.endsWith('s') && word.length > 5 ? word.slice(0, -1) : word;
    const hit = activiteFromText(word) || (singular !== word ? activiteFromText(singular) : null);
    return !(hit && hit.code === code);
  });
  const left = kept.join(' ');
  if (!left || isOnlyPlace(left)) return '';
  return left;
}

function normalizeNaf(raw) {
  const text = String(raw || '').trim();
  if (!text) return '';
  const parts = text.split(',').map((part) => part.trim()).filter(Boolean);
  const codes = parts.map((part) => {
    const compact = part.toUpperCase().replace(/\s+/g, '').replace(/\./g, '');
    const match = compact.match(/^(\d{2})(\d{2})([A-Z])?$/);
    if (!match) return null;
    return match[1] + '.' + match[2] + (match[3] || '');
  });
  if (codes.some((code) => !code)) return null;
  return [...new Set(codes)].join(',');
}

function readText(raw, label, options) {
  const opts = options || {};
  const text = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!text) return { value: '' };
  const value = opts.upper ? text.toUpperCase() : text;
  if (opts.min && value.length < opts.min) {
    return { error: label + ' doit contenir au moins ' + opts.min + ' caractères.' };
  }
  if (opts.max && value.length > opts.max) return { error: label + ' est trop long.' };
  if (opts.pattern && !opts.pattern.test(value)) return { error: label + ' est invalide.' };
  return { value };
}

function readInt(raw, label, min, max) {
  const text = String(raw == null ? '' : raw).trim().replace(/\s+/g, '');
  if (!text) return { value: '' };
  if (!/^-?\d+$/.test(text)) return { error: label + ' doit être un nombre entier.' };
  const number = Number(text);
  if (!Number.isSafeInteger(number)) return { error: label + ' est trop grand.' };
  if (number < min || number > max) return { error: label + ' est hors limites.' };
  return { value: String(number) };
}

function readList(raw, allowed, label) {
  const text = String(raw || '').trim();
  if (!text) return { value: '' };
  const parts = [...new Set(text.split(',').map((part) => part.trim().toUpperCase()).filter(Boolean))];
  if (!parts.length) return { value: '' };
  if (parts.some((part) => !allowed.has(part))) return { error: label + ' contient une valeur inconnue.' };
  return { value: parts.join(',') };
}

function readDate(raw, label) {
  const text = String(raw || '').trim();
  if (!text) return { value: '' };
  if (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(text)) return { error: label + ' : date attendue (AAAA-MM-JJ).' };
  return { value: text };
}

function readFlag(raw) {
  const text = String(raw || '').trim().toLowerCase();
  return text === 'true' || text === '1' || text === 'on' ? 'true' : '';
}

function take(result) {
  return result.error ? result : result.value;
}

function parseSearchQuery(query) {
  const src = query || {};
  const q = readText(src.q, 'Le nom', { min: 2, max: 120 });
  const codePostal = readText(src.code_postal, 'Le code postal', { pattern: CODE_POSTAL });
  const departement = readText(src.departement, 'Le département', { pattern: DEPARTEMENT, upper: true });
  const region = readList(src.region, REGIONS, 'La région');
  const commune = readText(src.code_commune, 'Le code commune', { pattern: COMMUNE, upper: true });
  const epci = readText(src.epci, 'Le numéro EPCI', { pattern: /^\d{9}$/ });
  const collectivite = readText(src.code_collectivite_territoriale, 'Le code collectivité', { pattern: /^[0-9A-Z]{2,12}$/i, upper: true });
  let naf = normalizeNaf(src.activite || src.activite_principale);
  if (naf === null) {
    const fromLabel = activiteFromText(src.activite || src.activite_principale);
    naf = fromLabel ? fromLabel.code : null;
  }
  const section = readList(src.section_activite_principale, SECTIONS, 'La section d\'activité');
  const categorie = readList(src.categorie_entreprise, CATEGORIES, 'La catégorie');
  const effectif = readList(src.tranche_effectif_salarie, EFFECTIFS, 'L\'effectif');
  const caMin = readInt(src.ca_min, 'Le CA minimum', 0, 999999999999999);
  const caMax = readInt(src.ca_max, 'Le CA maximum', 0, 999999999999999);
  const resultatMin = readInt(src.resultat_net_min, 'Le résultat net minimum', -999999999999999, 999999999999999);
  const resultatMax = readInt(src.resultat_net_max, 'Le résultat net maximum', -999999999999999, 999999999999999);
  const nature = readList(src.nature_juridique, NATURES, 'La forme juridique');
  const nom = readText(src.nom_personne, 'Le nom du dirigeant', { min: 2, max: 80 });
  const prenoms = readText(src.prenoms_personne, 'Le prénom du dirigeant', { min: 2, max: 80 });
  const typePersonne = readList(src.type_personne, new Set(['DIRIGEANT', 'ELU']), 'Le type de personne');
  const naissanceMin = readDate(src.date_naissance_personne_min, 'La date de naissance minimum');
  const naissanceMax = readDate(src.date_naissance_personne_max, 'La date de naissance maximum');
  const convention = readText(src.id_convention_collective, 'La convention collective', { pattern: /^\d{3,5}$/ });
  const finess = readText(src.id_finess, 'Le numéro FINESS', { pattern: /^\d{9}$/ });
  const rge = readText(src.id_rge, 'L\'identifiant RGE', { max: 40, pattern: /^[0-9A-Za-z-]{1,40}$/ });
  const uai = readText(src.id_uai, 'L\'identifiant UAI', { max: 20, pattern: /^[0-9A-Za-z]{1,20}$/ });

  const checked = [
    q, codePostal, departement, region, commune, epci, collectivite, section, categorie, effectif,
    caMin, caMax, resultatMin, resultatMax, nature, nom, prenoms, typePersonne, naissanceMin,
    naissanceMax, convention, finess, rge, uai
  ];
  const invalid = checked.find((item) => item && item.error);
  if (invalid) return fail(invalid.error);
  if (naf === null) return fail('Code NAF attendu, par exemple 10.71C.');
  let text = q.value;
  if (!naf && text) {
    const fromQuery = activiteFromText(text);
    if (fromQuery && keywordBeside(text, fromQuery.code) !== text) {
      naf = fromQuery.code;
      text = keywordBeside(text, fromQuery.code);
    }
  } else if (naf && text) {
    text = keywordBeside(text, naf);
  }
  if (naf) {
    const completed = completeNafList(naf);
    if (!completed) return fail('Le code NAF est incomplet ou inconnu. Exemple : 10.71C.');
    naf = completed;
  }
  if (caMin.value && caMax.value && Number(caMin.value) > Number(caMax.value)) {
    return fail('Le CA minimum dépasse le CA maximum.');
  }
  if (resultatMin.value && resultatMax.value && Number(resultatMin.value) > Number(resultatMax.value)) {
    return fail('Le résultat net minimum dépasse le maximum.');
  }
  if (naissanceMin.value && naissanceMax.value && naissanceMin.value > naissanceMax.value) {
    return fail('La date de naissance minimum dépasse la date maximum.');
  }

  const etatRaw = String(src.etat == null ? 'A' : src.etat).trim().toUpperCase();
  let etat = 'A';
  if (etatRaw === 'ALL' || etatRaw === '') etat = '';
  else if (etatRaw === 'C') etat = 'C';
  else if (etatRaw !== 'A') return fail('Statut invalide.');

  const value = {
    q: text,
    code_postal: codePostal.value,
    departement: departement.value,
    region: alignRegion(departement.value, region.value, codePostal.value, commune.value),
    code_commune: commune.value,
    epci: epci.value,
    code_collectivite_territoriale: collectivite.value,
    activite_principale: naf || '',
    section_activite_principale: section.value,
    categorie_entreprise: categorie.value,
    tranche_effectif_salarie: effectif.value,
    ca_min: caMin.value,
    ca_max: caMax.value,
    resultat_net_min: resultatMin.value,
    resultat_net_max: resultatMax.value,
    nature_juridique: nature.value,
    etat_administratif: etat,
    nom_personne: nom.value,
    prenoms_personne: prenoms.value,
    type_personne: typePersonne.value ? typePersonne.value.toLowerCase() : '',
    date_naissance_personne_min: naissanceMin.value,
    date_naissance_personne_max: naissanceMax.value,
    id_convention_collective: convention.value,
    id_finess: finess.value,
    id_rge: rge.value,
    id_uai: uai.value,
    sort_by_size: readFlag(src.sort_by_size)
  };

  FLAGS.forEach((key) => {
    value[key] = readFlag(src[key]);
  });

  const hasCriterion = Object.entries(value).some(([key, item]) => {
    if (!item || key === 'etat_administratif' || key === 'sort_by_size') return false;
    return true;
  });
  if (!hasCriterion) {
    return fail('Indiquez au moins un critère de recherche.');
  }
  const hasFilter = Object.entries(value).some(([key, item]) => {
    if (!item || key === 'q' || key === 'etat_administratif' || key === 'sort_by_size') return false;
    return true;
  });
  if (value.q && value.q.length < 3 && !hasFilter) {
    return fail('Saisissez au moins 3 caractères, ou ajoutez un filtre (département, code postal, NAF…).');
  }

  let page = parseInt(src.page, 10);
  if (!Number.isFinite(page) || page < 1) page = 1;
  if (page > 400) page = 400;
  let perPage = parseInt(src.per_page, 10);
  if (!Number.isFinite(perPage) || perPage < 1) perPage = 20;
  if (perPage > 25) perPage = 25;
  value.page = page;
  value.per_page = perPage;
  return { value };
}

module.exports = { parseSearchQuery, normalizeNaf, FLAGS };
