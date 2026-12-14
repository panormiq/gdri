/**
 * Guides d’alignement (même idée que le canvas A4) : px dans la page HTML.
 */

export function normalizeGuides(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const nums = (list) => (Array.isArray(list) ? list : [])
    .map(Number)
    .filter((n) => Number.isFinite(n));
  const vertical = nums(src.vertical);
  const horizontal = nums(src.horizontal);
  return {
    enabled: src.enabled !== false,
    vertical,
    horizontal,
    vLayer: padLayerIds(vertical, src.vLayer),
    hLayer: padLayerIds(horizontal, src.hLayer),
    vId: padIds(vertical, src.vId),
    hId: padIds(horizontal, src.hId),
    vPair: padLayerIds(vertical, src.vPair),
    hPair: padLayerIds(horizontal, src.hPair)
  };
}

function listOf(guides, axis) {
  return axis === 'h' ? guides.horizontal : guides.vertical;
}

function layersOf(guides, axis) {
  return axis === 'h' ? guides.hLayer : guides.vLayer;
}

function padLayerIds(list, ids) {
  const n = (list || []).length;
  const src = Array.isArray(ids) ? ids : [];
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(String(src[i] || ''));
  return out;
}

function newGuideId() {
  return 'g' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
}

function newPairId() {
  return 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
}

function padIds(list, ids) {
  const n = (list || []).length;
  const src = Array.isArray(ids) ? ids : [];
  const out = [];
  for (let i = 0; i < n; i += 1) out.push(String(src[i] || newGuideId()));
  return out;
}

function idsOf(guides, axis) {
  return axis === 'h' ? guides.hId : guides.vId;
}

function pairsOf(guides, axis) {
  return axis === 'h' ? guides.hPair : guides.vPair;
}

function clampPx(n, max) {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v)) return 0;
  if (!Number.isFinite(max) || max <= 0) return v;
  return Math.max(0, Math.min(Math.round(max), v));
}

function axisOf(axis) {
  return axis === 'h' ? 'h' : 'v';
}

function hasIndex(list, index) {
  return index >= 0 && index < list.length && Number.isFinite(list[index]);
}

function pushed(guides, axis, index, at, max) {
  const next = normalizeGuides(guides);
  const list = listOf(next, axis);
  if (!hasIndex(list, index)) return { guides: next, selected: null };
  const layer = layersOf(next, axis)[index] || '';
  list.push(clampPx(at, max));
  layersOf(next, axis).push(layer);
  idsOf(next, axis).push(newGuideId());
  pairsOf(next, axis).push('');
  return { guides: next, selected: { axis, index: list.length - 1 } };
}

export function addGuide(guides, axis, at, layerId) {
  const next = normalizeGuides(guides);
  const n = Number(at);
  if (!Number.isFinite(n)) return next;
  listOf(next, axis).push(Math.round(n));
  layersOf(next, axis).push(String(layerId || ''));
  idsOf(next, axis).push(newGuideId());
  pairsOf(next, axis).push('');
  return next;
}

export function moveGuide(guides, axis, index, at) {
  const next = normalizeGuides(guides);
  const list = listOf(next, axis);
  if (!hasIndex(list, index)) return next;
  const n = Number(at);
  if (!Number.isFinite(n)) return next;
  list[index] = Math.round(n);
  return next;
}

/** Position d’un guide pendant un glisser (origine + delta souris). */
export function dragGuideAt(origin, from, to, axis) {
  const o = Number(origin);
  if (!Number.isFinite(o) || !from || !to) return o;
  const dx = Number(to.x) - Number(from.x);
  const dy = Number(to.y) - Number(from.y);
  if (axis === 'h') return Number.isFinite(dy) ? o + dy : o;
  return Number.isFinite(dx) ? o + dx : o;
}

export function removeGuide(guides, axis, index) {
  const next = normalizeGuides(guides);
  const list = listOf(next, axis);
  list.splice(index, 1);
  layersOf(next, axis).splice(index, 1);
  idsOf(next, axis).splice(index, 1);
  pairsOf(next, axis).splice(index, 1);
  return next;
}

export function duplicateGuide(guides, axis, index, offset, max) {
  const next = normalizeGuides(guides);
  const list = listOf(next, axisOf(axis));
  if (!hasIndex(list, index)) return { guides: next, selected: null };
  const n = Number(offset);
  if (!Number.isFinite(n) || n === 0) return { guides: next, selected: { axis: axisOf(axis), index } };
  return pushed(next, axisOf(axis), index, list[index] + n, max);
}

export function copyGuide(guides, axis, index, max) {
  return duplicateGuide(guides, axis, index, 16, max);
}

export function mirrorGuide(guides, axis, index, size) {
  const next = normalizeGuides(guides);
  const a = axisOf(axis);
  const list = listOf(next, a);
  if (!hasIndex(list, index)) return { guides: next, selected: null };
  const dim = Number(size);
  if (!Number.isFinite(dim) || dim <= 0) return { guides: next, selected: { axis: a, index } };
  const out = pushed(next, a, index, dim - list[index], dim);
  const pairId = newPairId();
  const pairs = pairsOf(out.guides, a);
  const old = pairs[index];
  if (old) {
    for (let i = 0; i < pairs.length; i += 1) {
      if (pairs[i] === old) pairs[i] = '';
    }
  }
  pairs[index] = pairId;
  if (out.selected) pairs[out.selected.index] = pairId;
  return out;
}

export function applyGuideAction(guides, action, size) {
  const act = action || {};
  const axis = axisOf(act.axis);
  const index = Number(act.index);
  const dim = size && typeof size === 'object' ? size : {};
  const max = axis === 'h' ? Number(dim.h) : Number(dim.w);
  if (act.type === 'add') {
    const next = addGuide(guides, axis, (Number.isFinite(max) ? max : 0) / 2, act.layer);
    const list = listOf(next, axis);
    return { guides: next, selected: { axis, index: list.length - 1 } };
  }
  if (act.type === 'layer') {
    return { guides: setGuideLayer(guides, axis, index, act.layer), selected: { axis, index } };
  }
  if (act.type === 'move') {
    return { guides: moveGuideWithPair(guides, axis, index, act.at, dim), selected: { axis, index } };
  }
  if (act.type === 'remove') {
    return { guides: removeGuide(guides, axis, index), selected: null };
  }
  if (act.type === 'duplicate') return duplicateGuide(guides, axis, index, act.offset, max);
  if (act.type === 'copy') return copyGuide(guides, axis, index, max);
  if (act.type === 'mirror') return mirrorGuide(guides, axis, index, max);
  if (act.type === 'select' && hasIndex(listOf(normalizeGuides(guides), axis), index)) {
    return { guides: normalizeGuides(guides), selected: { axis, index } };
  }
  return { guides: normalizeGuides(guides), selected: null };
}

export function guideLayerId(guides, axis, index) {
  const g = normalizeGuides(guides);
  return layersOf(g, axis)[index] || '';
}

export function setGuideLayer(guides, axis, index, layerId) {
  const next = normalizeGuides(guides);
  if (!hasIndex(listOf(next, axis), index)) return next;
  layersOf(next, axis)[index] = String(layerId || '');
  return next;
}

export function guideIdOf(guides, axis, index) {
  const g = normalizeGuides(guides);
  return idsOf(g, axis)[index] || '';
}

export function indexOfGuideId(guides, id) {
  const g = normalizeGuides(guides);
  const want = String(id || '');
  if (!want) return null;
  const vi = (g.vId || []).indexOf(want);
  if (vi >= 0) return { axis: 'v', index: vi };
  const hi = (g.hId || []).indexOf(want);
  if (hi >= 0) return { axis: 'h', index: hi };
  return null;
}

export function pairIndexOf(guides, axis, index) {
  const g = normalizeGuides(guides);
  const pairs = pairsOf(g, axis);
  const id = pairs && pairs[index];
  if (!id) return -1;
  for (let i = 0; i < pairs.length; i += 1) {
    if (i !== index && pairs[i] === id) return i;
  }
  return -1;
}

export function moveGuideWithPair(guides, axis, index, at, size) {
  const next = moveGuide(guides, axis, index, at);
  const pair = pairIndexOf(next, axis, index);
  if (pair < 0) return next;
  const dim = axis === 'h' ? Number(size && size.h) : Number(size && size.w);
  if (!Number.isFinite(dim) || dim <= 0) return next;
  return moveGuide(next, axis, pair, dim - Number(at));
}

/** Valeur tapée sur le badge ( « 120 », « 120 px » ). */
export function parseGuidePx(raw) {
  const n = parseFloat(String(raw == null ? '' : raw).replace(/px/gi, '').replace(',', '.').trim());
  return Number.isFinite(n) ? Math.round(n) : null;
}

/** Snap d’un bord (px) vers le guide le plus proche. */
export function snapEdge(value, targets, threshold) {
  const v = Number(value);
  const t = Number(threshold);
  if (!Number.isFinite(v) || !Number.isFinite(t) || t < 0) return { value: v, snapped: false, target: null };
  let best = null;
  (targets || []).forEach((raw) => {
    const target = Number(raw);
    if (!Number.isFinite(target)) return;
    const delta = Math.abs(target - v);
    if (delta <= t && (best == null || delta < best.delta)) {
      best = { target, delta };
    }
  });
  if (!best) return { value: v, snapped: false, target: null };
  return { value: best.target, snapped: true, target: best.target };
}
