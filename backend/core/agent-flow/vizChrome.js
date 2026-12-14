/**
 * Variables de chrome (titre de page, nom d’élément…) :
 * l’Action les prépare, la Visualisation les lit — elle n’invente pas le métier.
 */

const { readFromBag } = require('./nodeNamespace');

const SUGGESTED = [
  {
    key: 'page_title',
    aliases: ['page_title', 'pageTitle'],
    label: 'Titre de la page',
    default: ''
  },
  {
    key: 'zone_title',
    aliases: ['zone_title', 'zoneTitle'],
    label: 'Titre de la zone',
    default: ''
  },
  {
    key: 'collection_name',
    aliases: ['collection_name', 'collectionName', 'modelName'],
    label: 'Nom de la collection',
    default: ''
  },
  {
    key: 'item_name',
    aliases: ['item_name', 'itemName', 'element_name', 'elementName'],
    label: 'Nom d’un élément',
    default: 'élément'
  },
  {
    key: 'item_name_plural',
    aliases: ['item_name_plural', 'itemNamePlural', 'elements_name'],
    label: 'Nom des éléments',
    default: 'Éléments'
  },
  {
    key: 'new_item_title',
    aliases: ['new_item_title', 'newItemTitle'],
    label: 'Titre d’un nouvel élément',
    default: ''
  }
];

const SKIP_EXTRA = {
  title: 1,
  logo: 1,
  collection: 1,
  value: 1,
  labelField: 1,
  logoField: 1
};

function scalar(value) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value).trim();
  }
  return '';
}

function fromPrev(prev, path) {
  const key = String(path || '').trim();
  if (!key || key === '__literal__') return '';
  const bag = prev && typeof prev === 'object' ? prev : {};
  const direct = readFromBag(bag, key);
  const hit = scalar(direct);
  if (hit) return hit;
  const ns = bag.__ns && typeof bag.__ns === 'object' ? bag.__ns : null;
  if (!ns) return '';
  if (key.indexOf('.') >= 0) {
    const nested = readFromBag(ns, key);
    const fromNs = scalar(nested);
    if (fromNs) return fromNs;
  }
  const slugs = Object.keys(ns);
  for (let i = 0; i < slugs.length; i += 1) {
    const row = ns[slugs[i]];
    if (!row || typeof row !== 'object') continue;
    const v = scalar(row[key]);
    if (v) return v;
  }
  return '';
}

function mappedPath(config, key) {
  const cfg = config && typeof config === 'object' ? config : {};
  const map = cfg.map && typeof cfg.map === 'object' ? cfg.map : {};
  if (key === 'page_title') return '';
  const raw = map[key];
  return raw != null ? String(raw).trim() : '';
}

function extraRows(config) {
  const cfg = config && typeof config === 'object' ? config : {};
  const rows = Array.isArray(cfg.vars) ? cfg.vars : [];
  return rows.filter((v) => v && v.key && !SKIP_EXTRA[v.key]);
}

function literalOf(config, key) {
  const cfg = config && typeof config === 'object' ? config : {};
  if (key === 'page_title' || key === 'title') return String(cfg.label || '').trim();
  const vals = cfg.varValues && typeof cfg.varValues === 'object' ? cfg.varValues : {};
  if (vals[key] != null && String(vals[key]).trim()) return scalar(vals[key]);
  const hit = extraRows(cfg).find((v) => v && v.key === key);
  return hit ? scalar(hit.value) : '';
}

function lookup(config, context, aliases, fallback) {
  const prev = (context && context.previous) || {};
  const keys = Array.isArray(aliases) ? aliases : [aliases];
  for (let i = 0; i < keys.length; i += 1) {
    const path = mappedPath(config, keys[i]);
    if (!path) continue;
    const v = fromPrev(prev, path);
    if (v) return v;
  }
  for (let i = 0; i < keys.length; i += 1) {
    const v = fromPrev(prev, keys[i]) || literalOf(config, keys[i]);
    if (v) return v;
  }
  return fallback != null ? String(fallback) : '';
}

function chromeOf(config, context) {
  const out = {};
  SUGGESTED.forEach((row) => {
    out[row.key] = lookup(config, context, row.aliases, row.default);
  });
  if (!out.page_title) {
    const prev = (context && context.previous) || {};
    out.page_title = fromPrev(prev, 'title')
      || String((config && config.label) || '').trim();
  }
  if (!out.zone_title) {
    out.zone_title = lookup(config, context, ['modelName'], '')
      || String((config && config.modelName) || out.item_name_plural || '').trim();
  }
  if (!out.collection_name) {
    out.collection_name = lookup(config, context, ['modelName'], '')
      || String((config && config.modelName) || '').trim();
  }
  extraRows(config).forEach((row) => {
    const k = String(row.key || '').trim();
    if (!k || (out[k] != null && String(out[k]).trim())) return;
    out[k] = lookup(config, context, [k], scalar(row.value));
  });
  return out;
}

function extraLocals(config, context) {
  return chromeOf(config, context);
}

function newItemTitle(chrome) {
  const bag = chrome && typeof chrome === 'object' ? chrome : {};
  const explicit = String(bag.new_item_title || '').trim();
  if (explicit) return explicit;
  const name = String(bag.item_name || '').trim();
  if (!name || /^éléments?$/i.test(name)) return 'Nouvel élément';
  const c = name.charAt(0).toLowerCase();
  const article = 'aeiouyàâäéèêëïîôùûü'.indexOf(c) >= 0 ? 'Nouvel' : 'Nouveau';
  return article + ' ' + name;
}

function noneLabel(chrome) {
  const name = String((chrome && chrome.item_name) || 'élément').trim() || 'élément';
  return 'Aucun ' + name + '.';
}

function unnamedItem(chrome, index) {
  const name = String((chrome && chrome.item_name) || 'élément').trim() || 'élément';
  const cap = name.charAt(0).toUpperCase() + name.slice(1);
  const n = Number(index);
  return cap + ' ' + (Number.isFinite(n) ? n + 1 : 1);
}

function pluralLabel(chrome) {
  return String((chrome && chrome.item_name_plural) || 'Éléments').trim() || 'Éléments';
}

module.exports = {
  SUGGESTED,
  chromeOf,
  extraLocals,
  extraRows,
  newItemTitle,
  noneLabel,
  unnamedItem,
  pluralLabel
};
