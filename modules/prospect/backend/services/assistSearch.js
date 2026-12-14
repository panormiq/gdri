/**
 * FICHIER : modules/prospect/backend/services/assistSearch.js
 * RÔLE : Traduit un besoin en critères de recherche Sirene, via l'IA de l'entité.
 * Le modèle décide des critères. Ce fichier vérifie seulement que la réponse est un filtre Sirene valide.
 */

const path = require('path');
const iaModule = require(path.join(__dirname, '../../../ia/backend'));
const { searchNaf, getNafLabels } = require('./nafLabels');
const { parseSearchQuery, normalizeNaf } = require('./searchQuery');
const { findPlace } = require('./places');

const EFFECTIFS = new Set(['NN', '00', '01', '02', '03', '11', '12', '21', '22', '31', '32', '41', '42', '51', '52', '53']);
const DEPARTEMENT = /^(0[1-9]|[1-8]\d|9[0-5]|2A|2B|97[1-6])$/;
const REGIONS = new Set(['01', '02', '03', '04', '06', '11', '24', '27', '28', '32', '44', '52', '53', '75', '76', '84', '93', '94']);

function fail(message, status) {
  return { error: message, status: status || 400 };
}

function fold(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function asText(raw) {
  if (Array.isArray(raw)) return raw.map((item) => String(item)).join(',');
  return raw == null ? '' : String(raw);
}

function extractJson(text) {
  const raw = String(text || '').trim();
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : raw;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(body.slice(start, end + 1));
  } catch (error) {
    return null;
  }
}

function readDepartement(raw) {
  const compact = fold(raw).toUpperCase().replace(/\s+/g, '');
  if (DEPARTEMENT.test(compact)) return compact;
  const place = findPlace(raw);
  return place && place.departement ? place.departement : '';
}

function readRegion(raw) {
  const compact = String(raw || '').trim();
  if (REGIONS.has(compact)) return compact;
  const place = findPlace(raw);
  return place && !place.departement ? place.region : '';
}

function readEffectif(raw) {
  const parts = asText(raw).split(',').map((part) => part.trim().toUpperCase()).filter((part) => EFFECTIFS.has(part));
  return [...new Set(parts)].join(',');
}

function readSection(raw) {
  const text = asText(raw).trim().toUpperCase();
  return /^[A-U]$/.test(text) ? text : '';
}

function readCategorie(raw) {
  const text = asText(raw).trim().toUpperCase();
  if (text === 'PME' || text === 'ETI' || text === 'GE') return text;
  return '';
}

function readEtat(raw) {
  const text = fold(raw);
  if (!text) return 'A';
  if (text === 'c' || text === 'cessees' || text === 'cesse') return 'C';
  if (text === 'all' || text === 'toutes') return 'all';
  if (text === 'a' || text === 'actives' || text === 'active') return 'A';
  return 'A';
}

function readMoney(raw) {
  return asText(raw).replace(/[^\d]/g, '');
}

function readActivite(raw) {
  const text = asText(raw).trim();
  if (!text) return { code: '', label: '' };
  const code = normalizeNaf(text);
  const labels = getNafLabels();
  if (code && code.split(',').every((item) => labels[item])) return { code, label: labels[code.split(',')[0]] };
  const found = searchNaf(text, 1)[0];
  return found ? { code: found.code, label: found.label } : { code: '', label: '' };
}

function nafHints(besoin) {
  const words = [...new Set(fold(besoin).split(/[^a-z0-9]+/).filter((word) => word.length >= 4))];
  const seen = new Set();
  const lines = [];
  words.forEach((word) => {
    searchNaf(word, 3).forEach((item) => {
      if (seen.has(item.code) || lines.length >= 12) return;
      seen.add(item.code);
      lines.push(item.code + ' — ' + item.label);
    });
  });
  return lines.join('\n');
}

function promptFor(besoin) {
  const hints = nafHints(besoin);
  return [
    'Tu remplis un formulaire de recherche d\'entreprises Sirene.',
    'Réponds uniquement avec un objet JSON, sans texte autour.',
    'N\'invente aucun critère. Si le besoin ne le dit pas, le champ est une chaîne vide.',
    'Champs : q, code_postal, departement, region, activite, section, effectif, categorie, ca_min, ca_max, etat, resume.',
    'q : nom d\'une société précise, seulement s\'il ne reste aucun autre critère. Si un métier, un lieu, un effectif, une catégorie ou un chiffre d\'affaires est retenu, q reste vide : un mot-clé en plus réduit fortement les résultats. Ne recopie pas la phrase.',
    'activite : codes NAF de sous-classe séparés par des virgules, choisis seulement parmi les libellés proposés, et seulement si le besoin cite ce métier. Sinon vide. Un profil de client (« susceptible d\'utiliser », « services ») n\'est pas un métier : laisse vide. Ne prends pas un code seulement parce que son libellé contient « services ».',
    'departement : numéro INSEE du département cité, sinon vide. Sarthe = 72. N\'en déduis pas un autre département.',
    'region : code seulement si la région est écrite. Pays de la Loire = 52, Bretagne = 53, Île-de-France = 11. Sinon vide. Ne déduis pas la région depuis le département.',
    'effectif : vide, sauf si un nombre de salariés est écrit. Codes : 00=0, 01=1 ou 2, 02=3 à 5, 03=6 à 9, 11=10 à 19, 12=20 à 49, 21=50 à 99, 22=100 à 199, 31=200 à 249, 32=250 à 499, 41=500 à 999, 42=1000 à 1999, 51=2000 à 4999, 52=5000 à 9999, 53=10000 et plus.',
    'Pour « plus de N salariés », prends la tranche qui contient N et toutes celles au-dessus. « plus de 20 » = 12,21,22,31,32,41,42,51,52,53. « 10-30 » ou « 10 à 30 » = 11,12. Le code 53 seul signifie 10 000 salariés et plus. Le code 53 n\'est pas un numéro de région.',
    'categorie : PME, ETI ou GE, seulement si c\'est écrit.',
    'ca_min et ca_max : entiers en euros, seulement si un montant est écrit.',
    'section : laisse vide.',
    'etat : A, C ou all. A si le besoin ne dit rien.',
    'code_postal : 5 chiffres seulement s\'ils sont écrits.',
    'resume : une phrase courte qui reprend les critères retenus.',
    hints ? 'Libellés NAF officiels proches des mots du besoin :\n' + hints : '',
    'Besoin : ' + besoin
  ].filter(Boolean).join('\n');
}

function buildCriteria(model) {
  const src = model && typeof model === 'object' ? model : {};
  const activite = readActivite(src.activite);
  const parsed = parseSearchQuery({
    q: asText(src.q).trim().slice(0, 120),
    code_postal: /^\d{5}$/.test(asText(src.code_postal).trim()) ? asText(src.code_postal).trim() : '',
    departement: readDepartement(src.departement),
    region: readRegion(src.region),
    activite: activite.code,
    section_activite_principale: readSection(src.section),
    tranche_effectif_salarie: readEffectif(src.effectif),
    categorie_entreprise: readCategorie(src.categorie),
    ca_min: readMoney(src.ca_min),
    ca_max: readMoney(src.ca_max),
    etat: readEtat(src.etat)
  });
  if (parsed.error) return fail(parsed.error);
  const value = parsed.value;
  const structured = [
    value.activite_principale,
    value.code_postal,
    value.departement,
    value.region,
    value.section_activite_principale,
    value.tranche_effectif_salarie,
    value.categorie_entreprise,
    value.ca_min,
    value.ca_max
  ].some(Boolean);
  const summary = asText(src.resume).trim().replace(/\s+/g, ' ').slice(0, 240);
  return {
    value: {
      summary,
      criteria: {
        q: structured ? '' : value.q,
        code_postal: value.code_postal,
        departement: value.departement,
        region: value.region,
        activite: value.activite_principale,
        activite_label: value.activite_principale ? activite.label : '',
        section_activite_principale: value.section_activite_principale,
        tranche_effectif_salarie: value.tranche_effectif_salarie,
        categorie_entreprise: value.categorie_entreprise,
        ca_min: value.ca_min,
        ca_max: value.ca_max,
        etat: value.etat_administratif === '' ? 'all' : (value.etat_administratif || 'A')
      }
    }
  };
}

async function assistSearch(entityId, besoin) {
  const text = String(besoin || '').trim().replace(/\s+/g, ' ');
  if (text.length < 8) return fail('Décrivez le besoin en quelques mots.');
  if (text.length > 500) return fail('Le besoin est trop long.');

  let client = null;
  if (entityId) client = await iaModule.getIAClientForEntity(String(entityId));
  if (!client) client = iaModule.getIAClient();
  const result = await client.generate(promptFor(text), { temperature: 0, max_tokens: 800 });
  const response = result && result.data && result.data.response;
  if (!result || result.success === false || !response) {
    return fail('L\'assistant n\'a pas répondu.', 502);
  }
  const model = extractJson(response);
  if (!model) return fail('L\'assistant n\'a pas renvoyé de critères lisibles.', 502);
  return buildCriteria(model);
}

module.exports = { assistSearch, buildCriteria, extractJson, promptFor };
