/**
 * Dessine les colonnes / lignes de grille sur le canevas (iframe).
 * Visible quand le bloc sélectionné est une grille, ou un enfant de grille.
 */

import {
  areaFromChildRect,
  cellRectsOf,
  gridMetricsFromStyle,
  layoutKindOf
} from './htmlInspectorLayout.js?v=2';

const OVERLAY_ID = 'wys-layout-overlay';

const OVERLAY_CSS = '#wys-layout-overlay{position:fixed;z-index:45;pointer-events:none;box-sizing:border-box;}'
  + '.wys-layout-cell{position:absolute;box-sizing:border-box;border:1px dashed rgba(124,58,237,.55);'
  + 'background:rgba(124,58,237,.07);}'
  + '.wys-layout-cell.is-hit{border-style:solid;border-color:#7c3aed;background:rgba(124,58,237,.18);}'
  + '.wys-layout-line{position:absolute;background:rgba(167,139,250,.85);}'
  + '.wys-layout-line.is-v{top:0;bottom:0;width:1px;}'
  + '.wys-layout-line.is-h{left:0;right:0;height:1px;}'
  + '.wys-layout-label{position:absolute;top:4px;left:6px;padding:1px 6px;border-radius:999px;'
  + 'background:#4c1d95;color:#ede9fe;font:700 .62rem Inter,sans-serif;letter-spacing:.04em;}';

export function clearLayoutOverlay(doc) {
  if (!doc || !doc.getElementById) return;
  const el = doc.getElementById(OVERLAY_ID);
  if (el && el.parentNode) el.parentNode.removeChild(el);
}

function ensureCss(doc) {
  if (!doc || !doc.head || doc.getElementById('wys-layout-overlay-css')) return;
  const style = doc.createElement('style');
  style.id = 'wys-layout-overlay-css';
  style.textContent = OVERLAY_CSS;
  doc.head.appendChild(style);
}

function readStyleMap(el) {
  const win = el && el.ownerDocument && el.ownerDocument.defaultView;
  if (!win || typeof win.getComputedStyle !== 'function') return {};
  const s = win.getComputedStyle(el);
  return {
    gridTemplateColumns: s.gridTemplateColumns || s.getPropertyValue('grid-template-columns'),
    gridTemplateRows: s.gridTemplateRows || s.getPropertyValue('grid-template-rows'),
    columnGap: s.columnGap || s.getPropertyValue('column-gap'),
    rowGap: s.rowGap || s.getPropertyValue('row-gap'),
    gap: s.gap || s.getPropertyValue('gap'),
    paddingLeft: s.paddingLeft || s.getPropertyValue('padding-left'),
    paddingTop: s.paddingTop || s.getPropertyValue('padding-top')
  };
}

export function overlayModelOf(gridEl, childEl) {
  if (!gridEl || typeof gridEl.getBoundingClientRect !== 'function') return null;
  const box = gridEl.getBoundingClientRect();
  const metrics = gridMetricsFromStyle(readStyleMap(gridEl), box);
  if (!metrics.columns.length) return null;
  const cells = cellRectsOf(
    metrics.columns,
    metrics.rows.length ? metrics.rows : [Math.max(8, box.height - metrics.paddingTop)],
    metrics.columnGap,
    metrics.rowGap,
    metrics.paddingLeft,
    metrics.paddingTop
  );
  let area = null;
  if (childEl && childEl !== gridEl && typeof childEl.getBoundingClientRect === 'function') {
    const child = childEl.getBoundingClientRect();
    area = areaFromChildRect(cells.map((cell) => ({
      column: cell.column,
      row: cell.row,
      x: box.left + cell.x,
      y: box.top + cell.y,
      w: cell.w,
      h: cell.h
    })), child);
  }
  return {
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    columns: metrics.columns.length,
    rows: metrics.rows.length || 1,
    cells,
    area
  };
}

function gridHostOf(el) {
  if (!el) return null;
  if (layoutKindOf(el) === 'grid') return { grid: el, child: null };
  const parent = el.parentElement;
  if (parent && layoutKindOf(parent) === 'grid') return { grid: parent, child: el };
  return null;
}

export function paintLayoutOverlay(el) {
  const doc = el && el.ownerDocument;
  clearLayoutOverlay(doc);
  const host = gridHostOf(el);
  if (!host || !doc || !doc.body) return null;
  const model = overlayModelOf(host.grid, host.child);
  if (!model) return null;
  ensureCss(doc);
  const overlay = doc.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.className = 'wys-layout-overlay';
  overlay.setAttribute('contenteditable', 'false');
  overlay.style.left = model.left + 'px';
  overlay.style.top = model.top + 'px';
  overlay.style.width = model.width + 'px';
  overlay.style.height = model.height + 'px';
  model.cells.forEach((cell) => {
    const hit = model.area
      && cell.column >= model.area.column
      && cell.column < model.area.column + model.area.columnSpan
      && cell.row >= model.area.row
      && cell.row < model.area.row + model.area.rowSpan;
    const box = doc.createElement('div');
    box.className = 'wys-layout-cell' + (hit ? ' is-hit' : '');
    box.style.left = cell.x + 'px';
    box.style.top = cell.y + 'px';
    box.style.width = cell.w + 'px';
    box.style.height = cell.h + 'px';
    overlay.appendChild(box);
  });
  const label = doc.createElement('span');
  label.className = 'wys-layout-label';
  label.textContent = model.columns + ' col. × ' + model.rows + ' lig.';
  overlay.appendChild(label);
  doc.body.appendChild(overlay);
  return model;
}
