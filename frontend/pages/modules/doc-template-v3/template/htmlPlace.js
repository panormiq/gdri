/**
 * Aligner un bloc sur la page : gauche, milieu, droite.
 */

import { applyOffset, readOffset } from './htmlMove.js?v=html-ed-3';

export const PAGE_PLACES = [
  { id: 'left', label: 'Gauche de la page' },
  { id: 'center', label: 'Milieu de la page' },
  { id: 'right', label: 'Droite de la page' }
];

export function pagePlaceLeft(pageWidth, elWidth, where) {
  const w = Number(pageWidth);
  const ew = Number(elWidth);
  if (!Number.isFinite(w) || w <= 0) return 0;
  const width = Number.isFinite(ew) && ew > 0 ? ew : 0;
  if (where === 'right') return Math.max(0, Math.round(w - width));
  if (where === 'center') return Math.max(0, Math.round((w - width) / 2));
  return 0;
}

export function placeOnPage(el, where, pageEl) {
  if (!el || !el.getBoundingClientRect) return false;
  const page = pageEl || (el.ownerDocument && el.ownerDocument.body);
  if (!page || !page.getBoundingClientRect) return false;
  const pageR = page.getBoundingClientRect();
  const elR = el.getBoundingClientRect();
  if (!pageR.width) return false;
  const current = readOffset(el);
  const pageLeft = elR.left - pageR.left;
  const nextLeft = pagePlaceLeft(pageR.width, elR.width, where);
  applyOffset(el, current.left + (nextLeft - pageLeft), current.top);
  return true;
}
