/**
 * Modèle pur de l'inspecteur de placement (flex, grid et position).
 */

const FLEX = /^(inline-)?flex$/;
const GRID = /^(inline-)?grid$/;

export function inlineStyleOf(el, key) {
  if (!el || !el.style) return '';
  if (typeof el.style.getPropertyValue === 'function') {
    return String(el.style.getPropertyValue(key) || '').trim();
  }
  return String(el.style[key] || '').trim();
}

export function fullyComputed(el, key) {
  const doc = el && el.ownerDocument;
  const win = doc && doc.defaultView;
  if (!win || typeof win.getComputedStyle !== 'function') return inlineStyleOf(el, key);
  try {
    const style = win.getComputedStyle(el);
    return String((style.getPropertyValue && style.getPropertyValue(key)) || style[key] || '').trim();
  } catch (_) {
    return inlineStyleOf(el, key);
  }
}

export function computedValue(el, key) {
  const inline = inlineStyleOf(el, key);
  if (inline) return inline;
  return fullyComputed(el, key);
}

export function layoutKindOf(el) {
  const display = computedValue(el, 'display').toLowerCase();
  if (FLEX.test(display)) return 'flex';
  if (GRID.test(display)) return 'grid';
  return 'flow';
}

export function inspectorContextOf(el) {
  const parent = el && el.parentElement;
  return {
    self: layoutKindOf(el),
    parent: layoutKindOf(parent),
    parentEl: parent || null,
    position: (computedValue(el, 'position') || 'static').toLowerCase()
  };
}

function splitTracks(value) {
  const source = String(value || '').trim();
  if (!source || source === 'none') return [];
  const out = [];
  let token = '';
  let depth = 0;
  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (ch === '(') depth += 1;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (/\s/.test(ch) && depth === 0) {
      if (token) out.push(token);
      token = '';
    } else {
      token += ch;
    }
  }
  if (token) out.push(token);
  return out;
}

export function trackCount(value, fallback) {
  const source = String(value || '').trim();
  const repeated = source.match(/^repeat\(\s*(\d+)\s*,/i);
  if (repeated) return clampTrackCount(repeated[1], fallback);
  const tracks = splitTracks(source);
  return tracks.length ? clampTrackCount(tracks.length, fallback) : clampTrackCount(fallback, 1);
}

export function clampTrackCount(value, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return Math.max(1, Math.min(12, Number(fallback) || 1));
  return Math.max(1, Math.min(12, n));
}

export function equalTrackTemplate(count, axis) {
  const n = clampTrackCount(count, 1);
  return axis === 'rows'
    ? 'repeat(' + n + ', minmax(0, auto))'
    : 'repeat(' + n + ', minmax(0, 1fr))';
}

function positive(value, fallback) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n > 0 ? n : (fallback || 1);
}

export function gridPlacementOf(el) {
  const column = computedValue(el, 'grid-column');
  const row = computedValue(el, 'grid-row');
  function parse(value) {
    const parts = String(value || '').split('/').map((v) => v.trim());
    const start = positive(parts[0], 1);
    const spanMatch = String(parts[1] || '').match(/span\s+(\d+)/i);
    return { start, span: spanMatch ? positive(spanMatch[1], 1) : 1 };
  }
  const col = parse(column);
  const line = parse(row);
  return { column: col.start, columnSpan: col.span, row: line.start, rowSpan: line.span };
}

export function gridPlacementStyles(area) {
  const a = area || {};
  const column = positive(a.column, 1);
  const row = positive(a.row, 1);
  const columnSpan = positive(a.columnSpan, 1);
  const rowSpan = positive(a.rowSpan, 1);
  return {
    'grid-column': column + ' / span ' + columnSpan,
    'grid-row': row + ' / span ' + rowSpan
  };
}

export function parsePxTracks(value) {
  return splitTracks(value)
    .map((token) => parseFloat(token))
    .filter((n) => Number.isFinite(n) && n >= 0);
}

export function usedTrackCount(el, axis, fallback) {
  const key = axis === 'rows' ? 'grid-template-rows' : 'grid-template-columns';
  const px = parsePxTracks(fullyComputed(el, key));
  if (px.length) return clampTrackCount(px.length, fallback);
  return trackCount(inlineStyleOf(el, key) || fullyComputed(el, key), fallback);
}

export function trackOffsets(sizes, gap, start) {
  const lines = [Number(start) || 0];
  let pos = Number(start) || 0;
  (sizes || []).forEach((size, i) => {
    pos += Number(size) || 0;
    lines.push(pos);
    if (i < sizes.length - 1) pos += Number(gap) || 0;
  });
  return lines;
}

export function cellRectsOf(columns, rows, columnGap, rowGap, originX, originY) {
  const cells = [];
  let y = Number(originY) || 0;
  (rows || []).forEach((height, row) => {
    let x = Number(originX) || 0;
    (columns || []).forEach((width, column) => {
      cells.push({
        column: column + 1,
        row: row + 1,
        x,
        y,
        w: Number(width) || 0,
        h: Number(height) || 0
      });
      x += (Number(width) || 0) + (Number(columnGap) || 0);
    });
    y += (Number(height) || 0) + (Number(rowGap) || 0);
  });
  return cells;
}

function overlaps(cell, box) {
  const left = box.left != null ? box.left : box.x;
  const top = box.top != null ? box.top : box.y;
  const right = box.right != null ? box.right : left + (box.w || box.width || 0);
  const bottom = box.bottom != null ? box.bottom : top + (box.h || box.height || 0);
  const cRight = cell.x + cell.w;
  const cBottom = cell.y + cell.h;
  const overlapX = Math.min(cRight, right) - Math.max(cell.x, left);
  const overlapY = Math.min(cBottom, bottom) - Math.max(cell.y, top);
  return overlapX > 2 && overlapY > 2;
}

export function areaFromChildRect(cells, box) {
  const hits = (cells || []).filter((cell) => overlaps(cell, box));
  if (!hits.length) return { column: 1, row: 1, columnSpan: 1, rowSpan: 1 };
  const col0 = Math.min.apply(null, hits.map((c) => c.column));
  const col1 = Math.max.apply(null, hits.map((c) => c.column));
  const row0 = Math.min.apply(null, hits.map((c) => c.row));
  const row1 = Math.max.apply(null, hits.map((c) => c.row));
  return {
    column: col0,
    row: row0,
    columnSpan: col1 - col0 + 1,
    rowSpan: row1 - row0 + 1
  };
}

export function gridMetricsFromStyle(style, box) {
  const src = style && typeof style === 'object' ? style : {};
  const columns = parsePxTracks(src.gridTemplateColumns || src['grid-template-columns']);
  const rows = parsePxTracks(src.gridTemplateRows || src['grid-template-rows']);
  const columnGap = parseFloat(src.columnGap || src['column-gap'] || src.gap) || 0;
  const rowGap = parseFloat(src.rowGap || src['row-gap'] || src.gap) || 0;
  const paddingLeft = parseFloat(src.paddingLeft || src['padding-left']) || 0;
  const paddingTop = parseFloat(src.paddingTop || src['padding-top']) || 0;
  return {
    columns,
    rows,
    columnGap,
    rowGap,
    paddingLeft,
    paddingTop,
    width: box && box.width != null ? box.width : 0,
    height: box && box.height != null ? box.height : 0
  };
}

export function normalizeFlexJustify(value) {
  const v = String(value || '').trim().toLowerCase();
  if (!v || v === 'normal' || v === 'start' || v === 'left' || v === 'flex-start') return 'flex-start';
  if (v === 'end' || v === 'right' || v === 'flex-end') return 'flex-end';
  if (v === 'space-between' || v === 'space-around' || v === 'space-evenly' || v === 'center' || v === 'stretch') {
    return v;
  }
  return v;
}

export function normalizeFlexAlign(value) {
  const v = String(value || '').trim().toLowerCase();
  if (!v || v === 'normal' || v === 'stretch') return 'stretch';
  if (v === 'start' || v === 'flex-start') return 'flex-start';
  if (v === 'end' || v === 'flex-end') return 'flex-end';
  if (v === 'center' || v === 'baseline') return v;
  return v;
}

export function flexJustifyOf(el) {
  return normalizeFlexJustify(computedValue(el, 'justify-content') || 'flex-start');
}

export function flexAlignOf(el) {
  return normalizeFlexAlign(computedValue(el, 'align-items') || 'stretch');
}

export function defaultGridStyles(el) {
  const styles = { display: 'grid' };
  if (!inlineStyleOf(el, 'grid-template-columns')) {
    styles['grid-template-columns'] = equalTrackTemplate(2, 'columns');
  }
  if (!inlineStyleOf(el, 'gap') && !inlineStyleOf(el, 'column-gap')) {
    styles.gap = '12px';
  }
  return styles;
}
