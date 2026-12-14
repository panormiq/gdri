/**
 * FICHIER : modules/prospect/backend/services/places.js
 * RÔLE : Repère un département ou une région dans une phrase.
 */

const DEPARTMENTS = [
  ['01', 'ain'],
  ['02', 'aisne'],
  ['03', 'allier'],
  ['04', 'alpes de haute provence'],
  ['05', 'hautes alpes'],
  ['06', 'alpes maritimes'],
  ['07', 'ardeche'],
  ['08', 'ardennes'],
  ['09', 'ariege'],
  ['10', 'aube'],
  ['11', 'aude'],
  ['12', 'aveyron'],
  ['13', 'bouches du rhone'],
  ['14', 'calvados'],
  ['15', 'cantal'],
  ['16', 'charente'],
  ['17', 'charente maritime'],
  ['18', 'cher'],
  ['19', 'correze'],
  ['21', 'cote d or'],
  ['22', 'cotes d armor'],
  ['23', 'creuse'],
  ['24', 'dordogne'],
  ['25', 'doubs'],
  ['26', 'drome'],
  ['27', 'eure'],
  ['28', 'eure et loir'],
  ['29', 'finistere'],
  ['2A', 'corse du sud'],
  ['2B', 'haute corse'],
  ['30', 'gard'],
  ['31', 'haute garonne'],
  ['32', 'gers'],
  ['33', 'gironde'],
  ['34', 'herault'],
  ['35', 'ille et vilaine'],
  ['36', 'indre'],
  ['37', 'indre et loire'],
  ['38', 'isere'],
  ['39', 'jura'],
  ['40', 'landes'],
  ['41', 'loir et cher'],
  ['42', 'loire'],
  ['43', 'haute loire'],
  ['44', 'loire atlantique'],
  ['45', 'loiret'],
  ['46', 'lot'],
  ['47', 'lot et garonne'],
  ['48', 'lozere'],
  ['49', 'maine et loire'],
  ['50', 'manche'],
  ['51', 'marne'],
  ['52', 'haute marne'],
  ['53', 'mayenne'],
  ['54', 'meurthe et moselle'],
  ['55', 'meuse'],
  ['56', 'morbihan'],
  ['57', 'moselle'],
  ['58', 'nievre'],
  ['59', 'nord'],
  ['60', 'oise'],
  ['61', 'orne'],
  ['62', 'pas de calais'],
  ['63', 'puy de dome'],
  ['64', 'pyrenees atlantiques'],
  ['65', 'hautes pyrenees'],
  ['66', 'pyrenees orientales'],
  ['67', 'bas rhin'],
  ['68', 'haut rhin'],
  ['69', 'rhone'],
  ['70', 'haute saone'],
  ['71', 'saone et loire'],
  ['72', 'sarthe'],
  ['73', 'savoie'],
  ['74', 'haute savoie'],
  ['75', 'paris'],
  ['76', 'seine maritime'],
  ['77', 'seine et marne'],
  ['78', 'yvelines'],
  ['79', 'deux sevres'],
  ['80', 'somme'],
  ['81', 'tarn'],
  ['82', 'tarn et garonne'],
  ['83', 'var'],
  ['84', 'vaucluse'],
  ['85', 'vendee'],
  ['86', 'vienne'],
  ['87', 'haute vienne'],
  ['88', 'vosges'],
  ['89', 'yonne'],
  ['90', 'territoire de belfort'],
  ['91', 'essonne'],
  ['92', 'hauts de seine'],
  ['93', 'seine saint denis'],
  ['94', 'val de marne'],
  ['95', 'val d oise'],
  ['971', 'guadeloupe'],
  ['972', 'martinique'],
  ['973', 'guyane'],
  ['974', 'la reunion'],
  ['976', 'mayotte'],
  ['69', 'lyon'],
  ['13', 'marseille'],
  ['31', 'toulouse'],
  ['06', 'nice'],
  ['44', 'nantes'],
  ['33', 'bordeaux'],
  ['59', 'lille'],
  ['35', 'rennes'],
  ['67', 'strasbourg'],
  ['34', 'montpellier'],
  ['38', 'grenoble'],
  ['76', 'rouen'],
  ['21', 'dijon'],
  ['83', 'toulon'],
  ['51', 'reims'],
  ['29', 'brest'],
  ['49', 'angers'],
  ['30', 'nimes'],
  ['72', 'le mans'],
  ['76', 'le havre'],
  ['42', 'saint etienne']
];

const REGIONS = [
  ['11', 'ile de france'],
  ['11', 'idf'],
  ['24', 'centre val de loire'],
  ['27', 'bourgogne franche comte'],
  ['28', 'normandie'],
  ['32', 'hauts de france'],
  ['44', 'grand est'],
  ['52', 'pays de la loire'],
  ['53', 'bretagne'],
  ['75', 'nouvelle aquitaine'],
  ['76', 'occitanie'],
  ['84', 'auvergne rhone alpes'],
  ['93', 'provence alpes cote d azur'],
  ['93', 'paca'],
  ['94', 'corse'],
  ['01', 'guadeloupe'],
  ['02', 'martinique'],
  ['03', 'guyane'],
  ['04', 'la reunion'],
  ['06', 'mayotte']
];

const STOP = new Set(['dans', 'la', 'le', 'les', 'en', 'au', 'aux', 'de', 'du', 'des', 'a', 'et', 'sur', 'pour', 'l', 'd']);
const DEP_REGION = require('../data/departement-region.json');

function fold(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function normalize(text) {
  return fold(text).replace(/['’.-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function containsPhrase(haystack, needle) {
  const words = haystack.split(' ').filter(Boolean);
  const piece = needle.split(' ').filter(Boolean);
  if (!piece.length || piece.length > words.length) return false;
  for (let i = 0; i <= words.length - piece.length; i += 1) {
    if (piece.every((word, index) => words[i + index] === word)) return true;
  }
  return false;
}

function hits(list, norm) {
  return list
    .filter((item) => containsPhrase(norm, item[1]))
    .map((item) => ({ code: item[0], phrase: item[1] }));
}

function longest(list) {
  return list.slice().sort((a, b) => b.phrase.length - a.phrase.length)[0];
}

function withoutNested(list) {
  return list.filter((item) => !list.some((other) => other.phrase !== item.phrase && containsPhrase(other.phrase, item.phrase)));
}

function findPlace(text) {
  const norm = normalize(text);
  if (!norm) return null;
  const regions = withoutNested(hits(REGIONS, norm));
  const departments = withoutNested(hits(DEPARTMENTS, norm)).filter((item) => {
    return !regions.some((region) => region.phrase !== item.phrase && containsPhrase(region.phrase, item.phrase));
  });
  if (departments.length) {
    const found = longest(departments);
    return { departement: found.code, region: regionOfDepartement(found.code), phrase: found.phrase };
  }
  if (regions.length) {
    const found = longest(regions);
    return { departement: '', region: found.code, phrase: found.phrase };
  }
  return null;
}

function isOnlyPlace(text) {
  const place = findPlace(text);
  if (!place) return false;
  const rest = normalize(text)
    .replace(place.phrase, ' ')
    .split(' ')
    .filter((word) => word && !STOP.has(word));
  return rest.length === 0;
}

function regionOfDepartement(code) {
  return DEP_REGION[String(code || '').trim().toUpperCase()] || '';
}

function departementFromCode(raw) {
  const code = String(raw || '').replace(/\s/g, '').toUpperCase();
  if (/^2[AB]\d{3}$/.test(code)) return code.slice(0, 2);
  if (/^97[1-6]\d{2}$/.test(code)) return code.slice(0, 3);
  if (!/^\d{5}$/.test(code)) return '';
  if (code.startsWith('20')) return code[2] === '0' || code[2] === '1' ? '2A' : '2B';
  if (code.startsWith('97')) {
    const dom = code.slice(0, 3);
    return DEP_REGION[dom] ? dom : '';
  }
  const dep = code.slice(0, 2);
  return DEP_REGION[dep] ? dep : '';
}

function alignRegion(departement, region, codePostal, codeCommune) {
  const typed = String(departement || '').trim().toUpperCase();
  const dep = DEP_REGION[typed] ? typed : (departementFromCode(codePostal) || departementFromCode(codeCommune) || '');
  if (!dep) return String(region || '');
  return DEP_REGION[dep];
}

module.exports = { findPlace, isOnlyPlace, normalize, regionOfDepartement, alignRegion, departementFromCode };
