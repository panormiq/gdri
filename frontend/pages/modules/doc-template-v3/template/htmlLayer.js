/**
 * Calque d’éditeur : groupe guides / blocs, absent du HTML final.
 */

import { guideLayerId } from './htmlGuides.js?v=html-ed-6';

export const LAYER_CLASS = 'wys-layer';
export const LAYER_ATTR = 'data-wys-layer';
export const LAYER_LAB = 'wys-layer-lab';

export function newLayerId() {
  return 'l' + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36);
}

export function isLayerEl(el) {
  if (!el) return false;
  const cls = String((el.className && el.className.baseVal != null) ? el.className.baseVal : (el.className || ''));
  return /\bwys-layer\b/.test(cls);
}

export function layerIdOf(el) {
  if (!el || !el.getAttribute) return '';
  if (isLayerEl(el)) return String(el.getAttribute(LAYER_ATTR) || '');
  const wrap = el.closest && el.closest('.' + LAYER_CLASS);
  return wrap ? String(wrap.getAttribute(LAYER_ATTR) || '') : '';
}

export function layerNameOf(el) {
  const lab = el && el.querySelector && el.querySelector('.' + LAYER_LAB + ' .wys-layer-title');
  if (lab) return String(lab.textContent || '').trim();
  const raw = el && el.querySelector && el.querySelector('.' + LAYER_LAB);
  return raw ? String(raw.textContent || '').replace(/\s+/g, ' ').trim() : '';
}

export function setLayerName(el, name) {
  if (!el) return;
  const title = el.querySelector && el.querySelector('.wys-layer-title');
  const next = String(name || '').trim() || 'Calque';
  if (title) title.textContent = next;
}

export function layerMarkup(id, name) {
  const lid = id || newLayerId();
  const label = name || 'Calque';
  return '<div class="wys-layer" data-wys-layer="' + lid + '">'
    + '<span class="wys-layer-lab" contenteditable="false">'
    + '<span class="wys-layer-title">' + label + '</span>'
    + '<button type="button" data-wys-layer-act="solo">Isoler</button>'
    + '<button type="button" data-wys-layer-act="hide">Masquer</button>'
    + '</span></div>';
}

export function layersOfDoc(doc) {
  if (!doc || !doc.querySelectorAll) return [];
  return Array.from(doc.querySelectorAll('.' + LAYER_CLASS)).map((el, i) => ({
    id: String(el.getAttribute(LAYER_ATTR) || ''),
    name: layerNameOf(el) || ('Calque ' + (i + 1)),
    el
  })).filter((row) => row.id);
}

export function normalizeLayerView(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const hidden = {};
  const bag = src.hidden && typeof src.hidden === 'object' ? src.hidden : {};
  Object.keys(bag).forEach((key) => {
    if (bag[key]) hidden[key] = true;
  });
  return { solo: String(src.solo || ''), hidden };
}

export function guideVisible(guides, axis, index, view) {
  const v = normalizeLayerView(view);
  const id = guideLayerId(guides, axis, index);
  if (v.solo) return id === v.solo;
  if (id && v.hidden[id]) return false;
  return true;
}

export function snapGuideLists(guides, view) {
  const g = guides || { vertical: [], horizontal: [] };
  return {
    enabled: g.enabled !== false,
    vertical: (g.vertical || []).filter((_, i) => guideVisible(g, 'v', i, view)),
    horizontal: (g.horizontal || []).filter((_, i) => guideVisible(g, 'h', i, view))
  };
}

export function unwrapLayers(root) {
  if (!root || !root.querySelectorAll) return root;
  root.querySelectorAll('.' + LAYER_LAB).forEach((el) => {
    if (el.parentNode) el.parentNode.removeChild(el);
  });
  Array.from(root.querySelectorAll('.' + LAYER_CLASS)).forEach((el) => {
    const parent = el.parentNode;
    if (!parent) return;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  });
  return root;
}

export function applyLayerView(doc, view) {
  const root = doc && doc.body;
  if (!root) return;
  root.querySelectorAll('.is-layer-off, .is-layer-dim').forEach((el) => {
    el.classList.remove('is-layer-off', 'is-layer-dim');
  });
  const v = normalizeLayerView(view);
  root.classList.toggle('is-layer-solo', !!v.solo);
  Array.from(root.querySelectorAll('.' + LAYER_CLASS)).forEach((el) => {
    const id = String(el.getAttribute(LAYER_ATTR) || '');
    if (v.hidden[id] || (v.solo && id !== v.solo)) el.classList.add('is-layer-off');
  });
  if (!v.solo) return;
  const keep = root.querySelector('.' + LAYER_CLASS + '[' + LAYER_ATTR + '="' + v.solo + '"]');
  if (!keep) return;
  let node = keep;
  while (node && node.parentElement && node !== root) {
    Array.from(node.parentElement.children).forEach((sib) => {
      if (sib !== node) sib.classList.add('is-layer-dim');
    });
    node = node.parentElement;
  }
}

export function bindLayerClicks(doc, onAct) {
  if (!doc || !doc.body || doc.body.dataset.layerBound) return;
  doc.body.dataset.layerBound = '1';
  doc.addEventListener('click', (ev) => {
    const btn = ev.target && ev.target.closest && ev.target.closest('[data-wys-layer-act]');
    if (!btn) return;
    ev.preventDefault();
    ev.stopPropagation();
    const layer = btn.closest('.' + LAYER_CLASS);
    const id = layer ? String(layer.getAttribute(LAYER_ATTR) || '') : '';
    if (onAct) onAct({ type: String(btn.getAttribute('data-wys-layer-act') || ''), id });
  }, true);
}

export function toggleHidden(view, id) {
  const v = normalizeLayerView(view);
  const key = String(id || '');
  if (!key) return v;
  const hidden = Object.assign({}, v.hidden);
  if (hidden[key]) delete hidden[key];
  else hidden[key] = true;
  const solo = v.solo === key && hidden[key] ? '' : v.solo;
  return { solo, hidden };
}
