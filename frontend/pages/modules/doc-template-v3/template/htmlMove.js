/**
 * Déplacement d’un bloc (left/top) + aimantation aux guides.
 */

import { snapEdge } from './htmlGuides.js?v=html-ed-2';

function num(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

export function readOffset(el) {
  if (!el || !el.style) return { left: 0, top: 0 };
  return { left: num(el.style.left), top: num(el.style.top) };
}

export function applyOffset(el, left, top) {
  if (!el || !el.style) return;
  const pos = String(el.style.position || '').trim();
  if (!pos || pos === 'static') el.style.position = 'relative';
  el.style.left = Math.round(left) + 'px';
  el.style.top = Math.round(top) + 'px';
}

export function snapMove(pageLeft, pageTop, width, height, guides, threshold) {
  const g = guides || {};
  const t = threshold == null ? 8 : threshold;
  const left = snapEdge(pageLeft, g.vertical, t);
  const right = snapEdge(pageLeft + width, g.vertical, t);
  const top = snapEdge(pageTop, g.horizontal, t);
  const bottom = snapEdge(pageTop + height, g.horizontal, t);
  let x = pageLeft;
  let y = pageTop;
  if (left.snapped) x = left.value;
  else if (right.snapped) x = right.value - width;
  if (top.snapped) y = top.value;
  else if (bottom.snapped) y = bottom.value - height;
  return { x, y, snapped: !!(left.snapped || right.snapped || top.snapped || bottom.snapped) };
}

export function snapWithAdv2(pageLeft, pageTop, width, height, guides, pageSize) {
  const root = typeof globalThis !== 'undefined' ? globalThis : {};
  const snap = root.Adv2Snap || (root.window && root.window.Adv2Snap);
  if (!snap || !snap.applySnapRect) {
    return snapMove(pageLeft, pageTop, width, height, guides, 8);
  }
  const page = {
    widthMm: (pageSize && pageSize.w) || 1,
    heightMm: (pageSize && pageSize.h) || 1,
    margins: { top: 0, right: 0, bottom: 0, left: 0 },
    snap: {
      enabled: !guides || guides.enabled !== false,
      thresholdMm: 8,
      snapToPage: true,
      snapToGuides: true,
      snapToNodes: false
    }
  };
  const hit = snap.applySnapRect(
    { x: pageLeft, y: pageTop, w: width, h: height },
    page,
    [],
    guides || { vertical: [], horizontal: [] },
    null
  );
  const rect = (hit && hit.rect) || { x: pageLeft, y: pageTop };
  return {
    x: rect.x,
    y: rect.y,
    snapped: !!(hit && hit.lines && hit.lines.length),
    lines: (hit && hit.lines) || []
  };
}

export function pageRectOf(el) {
  if (!el || !el.getBoundingClientRect) return { left: 0, top: 0, width: 0, height: 0 };
  const r = el.getBoundingClientRect();
  const win = el.ownerDocument && el.ownerDocument.defaultView;
  const sx = win ? win.scrollX : 0;
  const sy = win ? win.scrollY : 0;
  return { left: r.left + sx, top: r.top + sy, width: r.width, height: r.height };
}
