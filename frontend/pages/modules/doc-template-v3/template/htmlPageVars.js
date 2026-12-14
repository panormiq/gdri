/**
 * Contrat de base d’une page : titres, zones, collections attachées et leurs champs.
 */

import { fieldTypeLabel as typeLabelOf, fieldTypeOfField } from './htmlFieldTypes.js?v=1';

export const TEXT_VARS = [
  { key: 'page_title', label: 'Titre de la page', kind: 'text' },
  { key: 'zone_title', label: 'Titre de la zone', kind: 'text' },
  { key: 'collection_name', label: 'Nom de la collection', kind: 'text' },
  { key: 'name', label: 'Nom d’un élément', kind: 'text' },
  { key: 'label', label: 'Libellé', kind: 'text' },
  { key: 'kicker', label: 'Surtitre', kind: 'text' },
  { key: 'lead', label: 'Chapô', kind: 'text' },
  { key: 'cta', label: 'Bouton', kind: 'text' },
  { key: 'aside', label: 'Encadré', kind: 'text' },
  { key: 'logoUrl', label: 'Logo (URL)', kind: 'text' }
];

export const HTML_VARS = [
  { key: 'data_html', label: 'Zone données', kind: 'html' },
  { key: 'cards_html', label: 'Cards', kind: 'html' },
  { key: 'items_html', label: 'Fiche', kind: 'html' },
  { key: 'tabs_html', label: 'Onglets', kind: 'html' },
  { key: 'form_html', label: 'Formulaire créer', kind: 'html' },
  { key: 'icon_html', label: 'Icône', kind: 'html' }
];

const ALWAYS_TEXT = {
  page_title: 1,
  zone_title: 1
};

const SLOT_RE = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;

export function slugify(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'collection';
}

export function fieldTypeOf(field) {
  return fieldTypeOfField(field);
}

export function fieldTypeLabel(field) {
  return typeLabelOf(fieldTypeOf(field));
}

export function isTextTarget(el) {
  if (!el || !el.tagName) return false;
  const tag = String(el.tagName).toLowerCase();
  if (/^(h1|h2|h3|h4|h5|p|span|a|strong|em|label)$/.test(tag)) return true;
  const cls = String((el.className && el.className.baseVal != null) ? el.className.baseVal : (el.className || ''));
  return /\b(viz-brand|viz-item-title|pw-brand|viz-card-title)\b/.test(cls);
}

export function boundSlotOf(el) {
  if (!el) return '';
  if (el.getAttribute) {
    const own = String(el.getAttribute('data-slot') || '').trim();
    if (own) return own;
  }
  const inner = el.querySelector && el.querySelector('[data-slot]');
  return inner ? String(inner.getAttribute('data-slot') || '').trim() : '';
}

export function slotsFromHtml(html) {
  const keys = [];
  const seen = {};
  String(html || '').replace(SLOT_RE, (_, key) => {
    if (!seen[key]) {
      seen[key] = true;
      keys.push(key);
    }
    return _;
  });
  return keys;
}

export function slotsFromProd(prod) {
  const out = [];
  const fields = prod && Array.isArray(prod.fields) ? prod.fields : [];
  fields.forEach((key) => {
    const k = String((key && key.key) || key || '').trim();
    if (k) out.push({ key: k, label: k, kind: /_html$/.test(k) ? 'html' : 'text' });
  });
  const map = prod && Array.isArray(prod.map) ? prod.map : [];
  map.forEach((slot) => {
    const k = String((slot && slot.key) || '').trim();
    if (k) out.push({ key: k, label: String(slot.label || k), kind: 'text' });
  });
  return out;
}

export function collectionFieldKey(alias, field) {
  const name = String((field && (field.name || field.key)) || '').trim();
  const a = slugify(alias);
  return name ? a + '.' + name : '';
}

function collectionMetaVars(alias, col, collectionId) {
  const a = slugify(alias);
  const name = String((col && (col.label || col.name)) || a);
  return [
    {
      key: a + '.name',
      label: 'Nom de la collection',
      kind: 'collection',
      meta: 'name',
      type: 'text',
      typeLabel: typeLabelOf('text'),
      alias: a,
      collectionId
    },
    {
      key: a + '.items',
      label: 'Liste des éléments',
      kind: 'collection',
      meta: 'items',
      type: 'array',
      typeLabel: typeLabelOf('array'),
      alias: a,
      collectionId
    }
  ].map((row) => Object.assign(row, { collectionLabel: name }));
}

export function slotsFromCollections(attached) {
  const out = [];
  (Array.isArray(attached) ? attached : []).forEach((row) => {
    const col = row && (row.collection || row);
    const alias = slugify((row && row.alias) || (col && (col.label || col.name)) || 'collection');
    const collectionId = (col && (col._id || col.id)) || (row && row.collectionId) || '';
    const fields = (col && Array.isArray(col.fields)) ? col.fields : [];
    collectionMetaVars(alias, col, collectionId).forEach((item) => out.push(item));
    fields.forEach((field) => {
      const key = collectionFieldKey(alias, field);
      if (!key) return;
      const type = fieldTypeOf(field);
      const typeLabel = fieldTypeLabel(field);
      const fieldLabel = String((field && (field.label || field.name || field.key)) || key);
      out.push({
        key,
        label: fieldLabel + ' (' + typeLabel + ')',
        kind: 'collection',
        type,
        typeLabel,
        alias,
        collectionId,
        collectionLabel: String((col && (col.label || col.name)) || alias)
      });
    });
  });
  return out;
}

function usedTextKeys(prod, html) {
  const used = Object.assign({}, ALWAYS_TEXT);
  slotsFromProd(prod).forEach((item) => {
    if (item && item.kind !== 'html' && item.key) used[item.key] = true;
  });
  slotsFromHtml(html).forEach((key) => {
    if (!/_html$/.test(key) && key.indexOf('.') < 0) used[key] = true;
  });
  return used;
}

export function pageContractVars({ prod, html, collections }) {
  const out = [];
  const seen = {};
  function add(item) {
    const key = String((item && item.key) || '').trim();
    if (!key || seen[key]) return;
    seen[key] = true;
    out.push({
      key,
      label: String((item && item.label) || key),
      kind: String((item && item.kind) || 'text'),
      alias: item && item.alias ? String(item.alias) : '',
      collectionId: item && item.collectionId ? String(item.collectionId) : '',
      collectionLabel: item && item.collectionLabel ? String(item.collectionLabel) : '',
      type: item && item.type ? String(item.type) : '',
      typeLabel: item && item.typeLabel ? String(item.typeLabel) : '',
      meta: item && item.meta ? String(item.meta) : ''
    });
  }
  const used = usedTextKeys(prod, html);
  TEXT_VARS.forEach((item) => {
    if (used[item.key]) add(item);
  });
  slotsFromProd(prod).forEach(add);
  HTML_VARS.forEach((item) => {
    if (used[item.key] || slotsFromHtml(html).indexOf(item.key) >= 0) add(item);
  });
  slotsFromCollections(collections).forEach(add);
  slotsFromHtml(html).forEach((key) => add({
    key,
    label: key,
    kind: /_html$/.test(key) || /\.items$/.test(key) ? 'html' : (key.indexOf('.') >= 0 ? 'collection' : 'text')
  }));
  return out;
}

export function applyVarToEl(el, key, sample) {
  const k = String(key || '').trim();
  if (!k || !el) return 'insert';
  const text = sample == null || sample === '' ? k : String(sample);
  if (el.getAttribute && el.getAttribute('data-slot')) {
    el.setAttribute('data-slot', k);
    el.textContent = text;
    if (el.classList) el.classList.add('wys-slot');
    return 'replace';
  }
  const inner = el.querySelector && el.querySelector('[data-slot]');
  if (inner) {
    inner.setAttribute('data-slot', k);
    inner.textContent = text;
    return 'replace';
  }
  if (isTextTarget(el) && el.innerHTML != null) {
    el.innerHTML = '<span class="wys-slot" data-slot="' + k + '">' + text + '</span>';
    return 'replace';
  }
  return 'insert';
}
