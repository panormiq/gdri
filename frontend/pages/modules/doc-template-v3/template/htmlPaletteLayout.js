/**
 * Quelle palette est ouverte dans chaque dock, et lesquelles sont masquées.
 */

import {
  DEFAULT_ACTIVE,
  DEFAULT_HIDDEN,
  fallbackActive,
  paletteOf,
  palettesOfDock
} from './htmlPalettes.js?v=8';

export const LAYOUT_KEY = 'gdri-html-editor-palettes';

function readStore(storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store || typeof store.getItem !== 'function') return null;
  try {
    const raw = JSON.parse(store.getItem(LAYOUT_KEY) || 'null');
    return raw && typeof raw === 'object' ? raw : null;
  } catch (_) {
    return null;
  }
}

function writeStore(layout, storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store || typeof store.setItem !== 'function') return;
  try {
    store.setItem(LAYOUT_KEY, JSON.stringify({
      top: layout.top,
      left: layout.left,
      right: layout.right,
      hidden: layout.hidden
    }));
  } catch (_) { /* ignore */ }
}

export function normalizeHidden(raw, crud) {
  const src = Array.isArray(raw) ? raw : DEFAULT_HIDDEN.slice();
  const allowed = palettesOfDock('top', { crud })
    .concat(palettesOfDock('left', { crud }))
    .concat(palettesOfDock('right', { crud }))
    .map((p) => p.id);
  return src.filter((id) => allowed.indexOf(id) >= 0);
}

export function normalizeLayout(raw, crud) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const hidden = normalizeHidden(src.hidden, crud);
  const opts = { crud: !!crud };
  const leftPrefer = src.left || DEFAULT_ACTIVE.left;
  return {
    top: fallbackActive('top', hidden, opts, src.top || DEFAULT_ACTIVE.top),
    left: fallbackActive('left', hidden, opts, leftPrefer),
    right: fallbackActive('right', hidden, opts, src.right || DEFAULT_ACTIVE.right),
    hidden
  };
}

export function loadLayout(crud, storage) {
  return normalizeLayout(readStore(storage), crud);
}

export function saveLayout(layout, storage) {
  writeStore({
    top: layout && layout.top,
    left: layout && layout.left,
    right: layout && layout.right,
    hidden: layout && layout.hidden
  }, storage);
}

export function setDockActive(layout, dock, id, crud) {
  const next = normalizeLayout(layout, crud);
  const pal = paletteOf(id);
  if (!pal || pal.dock !== dock) return next;
  if (pal.crud && !crud) return next;
  next[dock] = fallbackActive(dock, next.hidden, { crud: !!crud }, pal.id);
  return next;
}

export function togglePalette(layout, id, crud) {
  const pal = paletteOf(id);
  const next = normalizeLayout(layout, crud);
  if (!pal) return next;
  if (pal.crud && !crud) return next;
  const i = next.hidden.indexOf(pal.id);
  if (i >= 0) next.hidden.splice(i, 1);
  else next.hidden.push(pal.id);
  next.top = fallbackActive('top', next.hidden, { crud: !!crud }, next.top);
  next.left = fallbackActive('left', next.hidden, { crud: !!crud }, next.left);
  next.right = fallbackActive('right', next.hidden, { crud: !!crud }, next.right);
  return next;
}

export function dockIsOpen(layout, dock) {
  return !!(layout && layout[dock]);
}
