/**
 * Pose / retire les blocs item dans le canevas (hôte slot ou zone, pas au curseur).
 */

import { insertHtmlOf } from './htmlInsert.js?v=html-ed-16';
import { isItemRoot } from './htmlLayoutLock.js?v=3';
import { insertHtmlAt, placeHostOf } from './htmlInsertPlace.js?v=2';

const SLOT_PREF = ['items_html', 'form_html', 'data_html', 'cards_html', 'tabs_html'];

function attr(el, name) {
  if (!el || typeof el.getAttribute !== 'function') return '';
  return String(el.getAttribute(name) || '');
}

export function insertHostOf(doc) {
  if (!doc || !doc.querySelector) return null;
  for (let i = 0; i < SLOT_PREF.length; i += 1) {
    const slot = doc.querySelector('.wys-slot-html[data-slot="' + SLOT_PREF[i] + '"]');
    if (slot) return slot;
  }
  return doc.querySelector('.viz-zone-data, [data-zone="data"], .viz-collection, .viz-app-main, article')
    || doc.body;
}

export function insertBlockHtml(doc, html, host) {
  return insertHtmlAt({ host: host || insertHostOf(doc), before: null }, html);
}

export function insertPieceHtml(doc, id, extra) {
  const html = insertHtmlOf(id, extra);
  if (!html || !doc) return [];
  if (extra && extra.place && extra.place.host) return insertHtmlAt(extra.place, html);
  const target = extra && (extra.host || extra.target);
  const host = placeHostOf(doc, id, target) || insertHostOf(doc);
  const before = extra && extra.before;
  return insertHtmlAt({ host, before }, html);
}

function cssEscape(value) {
  return String(value || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

export function itemNodesOf(doc, itemId) {
  if (!doc || !doc.querySelectorAll) return [];
  const id = String(itemId || '');
  if (!id) return [];
  return Array.from(doc.querySelectorAll('[data-crud-item="' + cssEscape(id) + '"]'));
}

export function removeItemNodes(doc, itemId, kind) {
  if (!doc) return 0;
  const tagged = itemNodesOf(doc, itemId);
  tagged.forEach((el) => el.remove());
  const id = String(itemId || '');
  const sampleKind = id === 'fiche' || id === 'creer' ? id : '';
  if (!sampleKind) return tagged.length;
  const leftovers = Array.from(doc.querySelectorAll('.viz-item, .viz-form-sheet')).filter((el) => {
    if (attr(el, 'data-crud-item')) return false;
    const ck = attr(el, 'data-crud-kind');
    if (ck) return ck === sampleKind;
    const mode = attr(el, 'data-viz-mode');
    if (sampleKind === 'creer') return mode === 'create';
    return mode === 'edit' || !mode;
  });
  leftovers.forEach((el) => el.remove());
  return tagged.length + leftovers.length;
}

export function removeBlockEl(el) {
  if (!el || !el.parentNode) return null;
  const keep = isItemRoot(el);
  const itemId = keep ? attr(el, 'data-crud-item') : '';
  const kind = keep ? attr(el, 'data-crud-kind') : '';
  el.remove();
  return { itemId, kind, el };
}
