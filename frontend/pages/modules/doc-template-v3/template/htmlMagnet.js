/**
 * Aimant : accrocher un guide à la page, un div, une intersection ou un milieu.
 * L’inverse (élément collé au guide) viendra plus tard.
 */

import {
  addGuide,
  guideIdOf,
  indexOfGuideId,
  moveGuideWithPair,
  normalizeGuides
} from './htmlGuides.js?v=html-ed-6';

export const PAGE_EL = '__page__';

export const MAGNET_TARGETS = [
  { id: 'page', label: 'Page' },
  { id: 'div', label: 'Div' },
  { id: 'intersection', label: 'Intersection' },
  { id: 'milieu', label: 'Milieu' }
];

export const MAGNET_EDGES = [
  { id: 'left', axes: ['v'], label: 'Gauche' },
  { id: 'center', axes: ['v'], label: 'Milieu' },
  { id: 'right', axes: ['v'], label: 'Droite' },
  { id: 'top', axes: ['h'], label: 'Haut' },
  { id: 'middle', axes: ['h'], label: 'Centre' },
  { id: 'bottom', axes: ['h'], label: 'Bas' }
];

const INTER_POINTS = [
  { id: 'tl', axes: ['v', 'h'], label: 'Haut gauche' },
  { id: 'tr', axes: ['v', 'h'], label: 'Haut droite' },
  { id: 'mc', axes: ['v', 'h'], label: 'Centre' },
  { id: 'bl', axes: ['v', 'h'], label: 'Bas gauche' },
  { id: 'br', axes: ['v', 'h'], label: 'Bas droite' }
];

const MID_POINTS = [
  { id: 'center', axes: ['v'], label: 'Vertical' },
  { id: 'middle', axes: ['h'], label: 'Horizontal' },
  { id: 'both', axes: ['v', 'h'], label: 'Croix' }
];

export function targetOf(id) {
  const want = String(id || '');
  return MAGNET_TARGETS.find((item) => item.id === want) || MAGNET_TARGETS[1];
}

export function magnetNeedsEl(targetId) {
  const t = targetOf(targetId).id;
  return t === 'div' || t === 'intersection';
}

export function pointsOf(targetId) {
  const t = targetOf(targetId).id;
  if (t === 'intersection') return INTER_POINTS;
  if (t === 'milieu') return MID_POINTS;
  return MAGNET_EDGES;
}

export function pointOf(targetId, pointId) {
  const list = pointsOf(targetId);
  const want = String(pointId || '');
  return list.find((item) => item.id === want) || list[0];
}

export function edgeOf(id) {
  const want = String(id || '');
  return MAGNET_EDGES.find((item) => item.id === want) || MAGNET_EDGES[0];
}

export function axesOf(point) {
  if (point && Array.isArray(point.axes) && point.axes.length) return point.axes;
  if (point && point.axis) return [point.axis];
  return ['v'];
}

export function newElId() {
  return 'e' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
}

export function ensureElId(el) {
  if (!el || !el.getAttribute) return '';
  let id = String(el.getAttribute('data-wys-el') || '').trim();
  if (!id) {
    id = newElId();
    if (el.setAttribute) el.setAttribute('data-wys-el', id);
  }
  return id;
}

export function normalizeMagnets(raw) {
  const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.items) ? raw.items : []);
  return list.map((row, i) => ({
    id: String((row && row.id) || ('m' + i)),
    elId: String((row && row.elId) || ''),
    guideId: String((row && row.guideId) || ''),
    edge: String((row && row.edge) || 'left'),
    target: targetOf(row && row.target).id
  })).filter((row) => row.elId && row.guideId);
}

export function attachMagnet(magnets, spec) {
  const s = spec || {};
  const next = normalizeMagnets(magnets).filter((row) => row.guideId !== String(s.guideId || ''));
  next.push({
    id: 'm' + Date.now().toString(36) + Math.floor(Math.random() * 36).toString(36),
    elId: String(s.elId || ''),
    guideId: String(s.guideId || ''),
    edge: String(s.edge || 'left'),
    target: targetOf(s.target).id
  });
  return normalizeMagnets(next);
}

export function detachMagnet(magnets, id) {
  return normalizeMagnets(magnets).filter((row) => row.id !== String(id || ''));
}

export function pruneMagnets(magnets, guides) {
  const g = normalizeGuides(guides);
  const known = {};
  (g.vId || []).concat(g.hId || []).forEach((id) => {
    if (id) known[id] = true;
  });
  return normalizeMagnets(magnets).filter((row) => known[row.guideId]);
}

export function pointXY(rect, pointId) {
  const l = Number(rect && rect.left) || 0;
  const t = Number(rect && rect.top) || 0;
  const w = Number(rect && rect.width) || 0;
  const h = Number(rect && rect.height) || 0;
  const id = String(pointId || '');
  const x = (id === 'right' || id === 'tr' || id === 'br' || id === 'mr') ? l + w
    : (id === 'left' || id === 'tl' || id === 'bl' || id === 'ml') ? l
      : l + w / 2;
  const y = (id === 'bottom' || id === 'bl' || id === 'br' || id === 'bc') ? t + h
    : (id === 'top' || id === 'tl' || id === 'tr' || id === 'tc') ? t
      : t + h / 2;
  return { x, y };
}

export function edgePos(rect, edgeId) {
  const xy = pointXY(rect, edgeId);
  const axis = axesOf(edgeOf(edgeId))[0];
  return axis === 'h' ? xy.y : xy.x;
}

export function relativeRect(el, page) {
  if (!el || !el.getBoundingClientRect || !page || !page.getBoundingClientRect) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }
  const er = el.getBoundingClientRect();
  const pr = page.getBoundingClientRect();
  return {
    left: er.left - pr.left,
    top: er.top - pr.top,
    width: er.width,
    height: er.height
  };
}

export function snapGuideToEl(guides, guideId, el, page, edge, pageSize) {
  const found = indexOfGuideId(guides, guideId);
  if (!found) return normalizeGuides(guides);
  const at = Math.round(edgePos(relativeRect(el, page), edge));
  return moveGuideWithPair(guides, found.axis, found.index, at, pageSize);
}

export function followFromOrigin(originGuides, magnets, elId, dx, dy, pageSize) {
  const origin = normalizeGuides(originGuides);
  const want = String(elId || '');
  let next = origin;
  normalizeMagnets(magnets).forEach((row) => {
    if (row.elId !== want) return;
    const found = indexOfGuideId(origin, row.guideId);
    if (!found) return;
    const list = found.axis === 'h' ? origin.horizontal : origin.vertical;
    const originAt = list[found.index];
    const delta = found.axis === 'v' ? Number(dx) || 0 : Number(dy) || 0;
    next = moveGuideWithPair(next, found.axis, found.index, originAt + delta, pageSize);
  });
  return next;
}

function addOrSnapAxis(guides, axis, at, layerId, selected, pageSize) {
  const px = Math.round(at);
  if (selected && selected.axis === axis) {
    const gid = guideIdOf(guides, selected.axis, selected.index);
    return {
      guides: moveGuideWithPair(guides, selected.axis, selected.index, px, pageSize),
      guideId: gid
    };
  }
  const next = addGuide(guides, axis, px, layerId);
  const list = axis === 'h' ? next.horizontal : next.vertical;
  return { guides: next, guideId: guideIdOf(next, axis, list.length - 1) };
}

export function placeMagnet(guides, magnets, spec) {
  const s = spec || {};
  const target = targetOf(s.target).id;
  const point = pointOf(target, s.point);
  const xy = pointXY(s.rect, point.id);
  let nextG = normalizeGuides(guides);
  let nextM = normalizeMagnets(magnets);
  let lastId = '';
  axesOf(point).forEach((axis) => {
    const at = axis === 'h' ? xy.y : xy.x;
    if (!Number.isFinite(at)) return;
    const out = addOrSnapAxis(nextG, axis, at, s.layerId, s.selected, s.pageSize);
    nextG = out.guides;
    lastId = out.guideId;
    if (s.elId && lastId) {
      nextM = attachMagnet(nextM, {
        elId: s.elId,
        guideId: lastId,
        edge: point.id,
        target
      });
    }
  });
  return { guides: nextG, magnets: nextM, guideId: lastId };
}

export function addMagnetAtEdge(guides, magnets, el, page, edgeId, layerId, pageSize) {
  return placeMagnet(guides, magnets, {
    target: 'div',
    point: edgeId,
    rect: relativeRect(el, page),
    elId: ensureElId(el),
    pageSize,
    layerId
  });
}
