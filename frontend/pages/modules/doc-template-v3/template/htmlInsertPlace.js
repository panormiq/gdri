/**
 * Où poser une pièce : sélection, drop canevas, drop arbre.
 * Champ → le formulaire en cours. Autre → le conteneur visé.
 */

export const INSERT_MIME = 'application/x-gdri-insert';
export const INSERT_PREFIX = 'insert:';

const HOLD = {
  DIV: 1, SECTION: 1, ARTICLE: 1, HEADER: 1, MAIN: 1, NAV: 1, ASIDE: 1,
  FORM: 1, FOOTER: 1, FIELDSET: 1, UL: 1, OL: 1, LI: 1, FIGURE: 1
};

const SHEET = '.viz-form-sheet, .viz-item, [data-viz-mode]';

let dragging = '';

export function setDraggingInsert(id) {
  dragging = String(id || '').trim();
}

export function draggingInsert() {
  return dragging;
}

export function insertIdOf(value) {
  const s = String(value || '').trim();
  if (s.indexOf(INSERT_PREFIX) === 0) return s.slice(INSERT_PREFIX.length);
  return '';
}

export function hasInsertTransfer(dt) {
  if (dragging) return true;
  const types = dt && dt.types;
  if (!types) return false;
  if (typeof types.contains === 'function' && types.contains(INSERT_MIME)) return true;
  if (typeof types.indexOf === 'function' && types.indexOf(INSERT_MIME) >= 0) return true;
  if (typeof types.includes === 'function' && types.includes(INSERT_MIME)) return true;
  return false;
}

export function insertIdFromTransfer(dt) {
  if (dragging) return dragging;
  if (!dt || typeof dt.getData !== 'function') return '';
  try {
    const mime = String(dt.getData(INSERT_MIME) || '').trim();
    if (mime) return mime;
  } catch (_) { /* ignore */ }
  try {
    return insertIdOf(dt.getData('text/plain'));
  } catch (_) {
    return '';
  }
}

export function isHolder(el) {
  if (!el || el.nodeType !== 1) return false;
  return !!HOLD[String(el.tagName || '').toUpperCase()];
}

function tagOf(el) {
  return String((el && el.tagName) || '').toLowerCase();
}

export function formOf(el, doc) {
  const start = el && el.nodeType === 1 ? el : null;
  if (start) {
    if (tagOf(start) === 'form') return start;
    const near = start.closest ? start.closest('form') : null;
    if (near) return near;
    const sheet = start.closest ? start.closest(SHEET) : null;
    const inner = sheet && sheet.querySelector ? sheet.querySelector('form') : null;
    if (inner) return inner;
  }
  if (!doc || !doc.querySelectorAll) return null;
  const list = doc.querySelectorAll('form[data-viz-form], .viz-form-sheet form, form');
  return list.length ? list[list.length - 1] : null;
}

export function holderOf(el, doc) {
  if (el && isHolder(el)) return el;
  let node = el && el.parentElement;
  const body = doc && doc.body;
  while (node && node !== body && node !== (doc && doc.documentElement)) {
    if (isHolder(node)) return node;
    node = node.parentElement;
  }
  return null;
}

export function placeHostOf(doc, id, target) {
  const kind = String(id || '');
  if (kind === 'field') return formOf(target, doc);
  let host = holderOf(target, doc);
  if ((kind === 'form' || kind === 'fiche' || kind === 'creer') && host && tagOf(host) === 'form') {
    host = holderOf(host.parentElement, doc);
  }
  return host;
}

export function insertHtmlAt(place, html) {
  if (!place || !place.host || !html) return [];
  const host = place.host;
  const doc = host.ownerDocument || host;
  if (!doc || typeof doc.createElement !== 'function') return [];
  const wrap = doc.createElement('div');
  wrap.innerHTML = String(html);
  const added = [];
  const before = place.before && place.before.parentNode === host ? place.before : null;
  while (wrap.firstChild) {
    const node = wrap.firstChild;
    if (before) host.insertBefore(node, before);
    else host.appendChild(node);
    if (node.nodeType === 1) added.push(node);
  }
  return added;
}

export function appendHtml(host, html) {
  return insertHtmlAt({ host, before: null }, html);
}

export function clearDropMark(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('.wys-drop-host').forEach((el) => el.classList.remove('wys-drop-host'));
}

export function markDropHost(doc, id, target) {
  clearDropMark(doc);
  const host = placeHostOf(doc, id, target);
  if (host && host.classList) host.classList.add('wys-drop-host');
  return host;
}

export function bindInsertDrop(el, onDrop) {
  if (!el || !onDrop) return;
  el.addEventListener('dragover', (ev) => {
    if (!hasInsertTransfer(ev.dataTransfer)) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
    el.classList.add('is-drop');
  });
  el.addEventListener('dragleave', () => {
    el.classList.remove('is-drop');
  });
  el.addEventListener('drop', (ev) => {
    el.classList.remove('is-drop');
    const id = insertIdFromTransfer(ev.dataTransfer);
    if (!id) return;
    ev.preventDefault();
    ev.stopPropagation();
    setDraggingInsert('');
    onDrop(id);
  });
}
