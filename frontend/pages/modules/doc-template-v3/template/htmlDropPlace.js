/**
 * Drop canevas : entre, au-dessus, ou dans un bloc (caret).
 */

import { childElements, isOutlineChrome } from './htmlOutline.js?v=html-ed-9';
import { clearDropMark, formOf, isHolder, placeHostOf } from './htmlInsertPlace.js?v=2';
import { isPageRoot, pageRootOf } from './htmlWysiwygSelect.js?v=html-ed-14';

const MIN_NEST = 40;

function tagOf(el) {
  return String((el && el.tagName) || '').toLowerCase();
}

function rectOf(el, opts) {
  if (opts && typeof opts.rect === 'function') return opts.rect(el);
  if (!el || typeof el.getBoundingClientRect !== 'function') {
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  }
  return el.getBoundingClientRect();
}

function isRowLayout(el, opts) {
  if (opts && opts.row != null) return !!opts.row;
  if (!el) return false;
  try {
    const win = el.ownerDocument && el.ownerDocument.defaultView;
    if (!win || typeof win.getComputedStyle !== 'function') return false;
    const cs = win.getComputedStyle(el);
    const display = String(cs.display || '');
    if (display === 'flex' || display === 'inline-flex') {
      const dir = String(cs.flexDirection || 'row');
      return dir === 'row' || dir === 'row-reverse';
    }
  } catch (_) { /* ignore */ }
  return false;
}

function along(rect, row) {
  return row
    ? { start: rect.left, end: rect.right, size: rect.width }
    : { start: rect.top, end: rect.bottom, size: rect.height };
}

function nextContent(el) {
  let n = el && el.nextElementSibling;
  while (n && isOutlineChrome(n)) n = n.nextElementSibling;
  return n;
}

function canNest(id, el) {
  if (!isHolder(el)) return false;
  const kind = String(id || '');
  if ((kind === 'form' || kind === 'fiche' || kind === 'creer') && tagOf(el) === 'form') return false;
  return true;
}

function siblingPlace(el, before) {
  const parent = el && el.parentElement;
  if (!parent || !el) return null;
  return {
    host: parent,
    before: before ? el : nextContent(el),
    mode: before ? 'before' : 'after',
    anchor: el
  };
}

export function placeInHost(host, x, y, opts) {
  if (!host) return null;
  const kids = childElements(host);
  const row = isRowLayout(host, opts);
  const c = row ? x : y;
  if (!kids.length) {
    return { host, before: null, mode: 'inside', anchor: host };
  }
  for (let i = 0; i < kids.length; i += 1) {
    const kid = kids[i];
    const a = along(rectOf(kid, opts), row);
    if (c < (a.start + a.end) / 2) {
      return {
        host,
        before: kid,
        mode: 'before',
        anchor: i === 0 ? host : kid
      };
    }
  }
  return { host, before: null, mode: 'after', anchor: kids[kids.length - 1] };
}

export function dropPlaceOf(doc, id, target, x, y, opts) {
  const o = opts || {};
  const body = doc && doc.body;
  const page = pageRootOf(body) || body;
  let hit = target;
  if (hit && hit.nodeType === 3) hit = hit.parentElement;
  if (hit && isOutlineChrome(hit)) hit = hit.parentElement;

  if (String(id || '') === 'field') {
    const form = formOf(hit, doc);
    if (form) return placeInHost(form, x, y, o);
  }

  const fallback = placeHostOf(doc, id, hit) || page;
  if (!hit || hit === body || hit === (doc && doc.documentElement) || isPageRoot(hit, body)) {
    return placeInHost(fallback, x, y, o);
  }

  const nest = canNest(id, hit);
  const kids = nest ? childElements(hit) : [];
  const row = isRowLayout(hit, o);
  const a = along(rectOf(hit, o), row);
  const c = row ? x : y;
  const band = Math.max(8, Math.min(28, a.size * 0.22));

  if (nest && a.size >= MIN_NEST) {
    if (c < a.start + band) return siblingPlace(hit, true) || placeInHost(fallback, x, y, o);
    if (c > a.end - band) return siblingPlace(hit, false) || placeInHost(fallback, x, y, o);
    if (!kids.length) {
      return { host: hit, before: null, mode: 'inside', anchor: hit };
    }
    return placeInHost(hit, x, y, o);
  }

  if (nest && !kids.length) {
    return { host: hit, before: null, mode: 'inside', anchor: hit };
  }

  const sib = siblingPlace(hit, c < (a.start + a.end) / 2);
  return sib || placeInHost(fallback, x, y, o);
}

export function caretBox(place, opts) {
  if (!place || !place.host) return null;
  const o = opts || {};
  const row = isRowLayout(place.host, o);
  const hr = rectOf(place.host, o);
  const pad = 4;
  const thick = 3;
  if (place.before) {
    const r = rectOf(place.before, o);
    if (row) return { left: r.left, top: r.top, width: thick, height: Math.max(16, r.height) };
    return { left: hr.left + pad, top: r.top, width: Math.max(16, hr.width - pad * 2), height: thick };
  }
  const kids = childElements(place.host);
  if (kids.length) {
    const r = rectOf(kids[kids.length - 1], o);
    if (row) return { left: r.right, top: r.top, width: thick, height: Math.max(16, r.height) };
    return { left: hr.left + pad, top: r.bottom, width: Math.max(16, hr.width - pad * 2), height: thick };
  }
  if (row) {
    return { left: hr.left + pad, top: hr.top + pad, width: thick, height: Math.max(16, hr.height - pad * 2) };
  }
  return { left: hr.left + pad, top: hr.top + pad, width: Math.max(16, hr.width - pad * 2), height: thick };
}

export function sameDropPlace(a, b) {
  return !!(a && b && a.host === b.host && a.before === b.before && a.mode === b.mode);
}

export function clearDropCaret(doc) {
  if (!doc || !doc.querySelectorAll) return;
  doc.querySelectorAll('.wys-drop-caret').forEach((el) => el.remove());
}

export function paintDropCaret(doc, place, opts) {
  clearDropCaret(doc);
  const box = caretBox(place, opts);
  if (!doc || !box || typeof doc.createElement !== 'function') return null;
  const bar = doc.createElement('div');
  bar.className = 'wys-drop-caret';
  bar.setAttribute('contenteditable', 'false');
  bar.setAttribute('data-wys-chrome', '1');
  bar.style.left = box.left + 'px';
  bar.style.top = box.top + 'px';
  bar.style.width = box.width + 'px';
  bar.style.height = box.height + 'px';
  const root = doc.body || doc.documentElement;
  if (root && root.appendChild) root.appendChild(bar);
  return bar;
}

export function showDropPlace(doc, place, opts) {
  clearDropMark(doc);
  clearDropCaret(doc);
  if (!place || !place.host) return;
  if (place.host.classList) place.host.classList.add('wys-drop-host');
  paintDropCaret(doc, place, opts);
}

export function hideDropPlace(doc) {
  showDropPlace(doc, null);
}
