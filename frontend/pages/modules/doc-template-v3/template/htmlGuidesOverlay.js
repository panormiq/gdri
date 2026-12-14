/**
 * Guides HTML = chrome canvas A4 (règles, adv2-guide-static, Adv2Snap).
 * Glisser : capture pointer + iframe sans events, sans recréer le DOM à chaque pixel.
 */

import { addGuide, moveGuideWithPair, removeGuide, dragGuideAt, pairIndexOf } from './htmlGuides.js?v=html-ed-6';
import { snapPageOf } from './htmlAdv2.js?v=html-ed-1';
import { mountGuideLabel, fillGuideLabel, isGuideLabelTarget } from './htmlGuideLabel.js?v=1';
import { guideVisible } from './htmlLayer.js?v=1';

function pageBox(page) {
  return page ? page.getBoundingClientRect() : { left: 0, top: 0, width: 1, height: 1 };
}

function pxOnPage(ev, page) {
  const box = pageBox(page);
  return {
    x: ev.clientX - box.left,
    y: ev.clientY - box.top,
    w: box.width,
    h: box.height
  };
}

function paintRulerTicks(el, axis, size) {
  if (!el) return;
  const tickEvery = 10;
  const labelEvery = 50;
  const pos = axis === 'h' ? 'left' : 'top';
  let html = '';
  for (let px = 0; px <= size; px += tickEvery) {
    const pct = size ? (px / size) * 100 : 0;
    const major = px % labelEvery === 0;
    html += '<span class="adv2-ruler-tick' + (major ? ' is-major' : '') + '" style="' + pos + ':' + pct + '%"><i></i>'
      + (major ? '<em>' + px + '</em>' : '') + '</span>';
  }
  el.innerHTML = html;
}

function lineEl(page, axis, index) {
  if (!page) return null;
  return page.querySelector(
    '.adv2-guide-static[data-guide-axis="' + axis + '"][data-guide-index="' + String(index) + '"]'
  );
}

function paintLineAt(page, axis, index, at) {
  const el = lineEl(page, axis, index);
  if (!el || !Number.isFinite(at)) return;
  const px = Math.round(at);
  if (axis === 'v') el.style.left = px + 'px';
  else el.style.top = px + 'px';
  fillGuideLabel(el.querySelector('.adv2-guide-label'), px);
}

function paintGuides(page, guides, edit, selected, onDown, onType, isShown) {
  if (!page) return;
  page.querySelectorAll('.adv2-guide-static, .adv2-snap-lines').forEach((el) => el.remove());
  if (!guides || guides.enabled === false) return;
  const layer = document.createElement('div');
  layer.className = 'adv2-snap-lines';
  layer.id = 'html-snap-lines';
  page.appendChild(layer);

  function line(axis, at, index) {
    if (isShown && !isShown(axis, index)) return;
    const el = document.createElement('div');
    const on = selected && selected.axis === axis && selected.index === index;
    el.className = 'adv2-guide-static is-' + (axis === 'v' ? 'v' : 'h')
      + (on ? ' is-selected' : '')
      + (edit ? ' is-editable' : ' is-readonly');
    if (axis === 'v') el.style.left = at + 'px';
    else el.style.top = at + 'px';
    el.dataset.guideAxis = axis;
    el.dataset.guideIndex = String(index);
    if (edit && on) {
      el.appendChild(mountGuideLabel(at, (px) => {
        if (onType) onType(axis, index, px);
      }));
    }
    if (edit) {
      el.onpointerdown = (e) => {
        if (e.button != null && e.button !== 0) return;
        if (isGuideLabelTarget(e.target)) return;
        e.preventDefault();
        e.stopPropagation();
        if (onDown) onDown(axis, index, e);
      };
    }
    page.appendChild(el);
  }

  (guides.vertical || []).forEach((at, i) => line('v', at, i));
  (guides.horizontal || []).forEach((at, i) => line('h', at, i));
}

export function mountHtmlGuides(wrap, iframe, getGuides, setGuides, onIdle, getView) {
  const grid = wrap && wrap.querySelector('.adv2-stage-grid');
  const page = wrap && wrap.querySelector('.adv2-page');
  const rulerH = wrap && wrap.querySelector('.adv2-ruler-h');
  const rulerV = wrap && wrap.querySelector('.adv2-ruler-v');
  let edit = false;
  let selected = null;
  let dragging = false;

  function idle() {
    if (onIdle) onIdle({ edit, selected });
  }

  function size() {
    const box = pageBox(page);
    return { w: box.width, h: box.height };
  }

  function snapGuide(axis, raw, index) {
    const root = typeof globalThis !== 'undefined' ? globalThis : {};
    const snap = root.Adv2Snap || (root.window && root.window.Adv2Snap);
    const dim = size();
    const guides = getGuides();
    if (!snap || !snap.applySnapGuide) return raw;
    const hit = snap.applySnapGuide(axis, raw, snapPageOf(dim.w, dim.h, true), guides, null, index);
    return hit && Number.isFinite(hit.mm) ? hit.mm : raw;
  }

  function startDrag(axis, index, ev) {
    const list = axis === 'h' ? getGuides().horizontal : getGuides().vertical;
    const origin = list && list[index];
    if (!Number.isFinite(origin)) return;
    dragging = true;
    wrap.classList.add('is-guide-dragging');
    const start = pxOnPage(ev, page);
    if (ev && ev.pointerId != null && ev.target && ev.target.setPointerCapture) {
      try { ev.target.setPointerCapture(ev.pointerId); } catch (_) { /* iframe / detached */ }
    }
    const move = (e) => {
      if (!dragging) return;
      const now = pxOnPage(e, page);
      const at = snapGuide(axis, dragGuideAt(origin, start, now, axis), index);
      setGuides(moveGuideWithPair(getGuides(), axis, index, at, size()), { quiet: true });
      const listNow = axis === 'h' ? getGuides().horizontal : getGuides().vertical;
      paintLineAt(page, axis, index, listNow && listNow[index]);
      const pair = pairIndexOf(getGuides(), axis, index);
      if (pair >= 0) paintLineAt(page, axis, pair, listNow && listNow[pair]);
    };
    const up = () => {
      if (!dragging) return;
      dragging = false;
      wrap.classList.remove('is-guide-dragging');
      document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerup', up, true);
      document.removeEventListener('pointercancel', up, true);
      window.removeEventListener('pointerup', up, true);
      refresh();
      idle();
    };
    document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    window.addEventListener('pointerup', up, true);
  }

  function bindRulers() {
    if (rulerH && !rulerH.dataset.bound) {
      rulerH.dataset.bound = '1';
      rulerH.addEventListener('pointerdown', (ev) => {
        if (!edit || (ev.button != null && ev.button !== 0)) return;
        const pt = pxOnPage(ev, page);
        const view = getView ? getView() : null;
        const next = addGuide(getGuides(), 'v', snapGuide('v', pt.x, -1), view && view.solo);
        selected = { axis: 'v', index: next.vertical.length - 1 };
        setGuides(next, { quiet: true });
        refresh();
        startDrag('v', selected.index, ev);
        ev.preventDefault();
      });
    }
    if (rulerV && !rulerV.dataset.bound) {
      rulerV.dataset.bound = '1';
      rulerV.addEventListener('pointerdown', (ev) => {
        if (!edit || (ev.button != null && ev.button !== 0)) return;
        const pt = pxOnPage(ev, page);
        const view = getView ? getView() : null;
        const next = addGuide(getGuides(), 'h', snapGuide('h', pt.y, -1), view && view.solo);
        selected = { axis: 'h', index: next.horizontal.length - 1 };
        setGuides(next, { quiet: true });
        refresh();
        startDrag('h', selected.index, ev);
        ev.preventDefault();
      });
    }
  }

  function refresh() {
    if (dragging) return;
    const guides = getGuides();
    const on = guides.enabled !== false;
    wrap.classList.toggle('is-guide-edit-active', edit && on);
    if (grid) grid.classList.toggle('is-guide-edit', edit && on);
    const dim = size();
    if (edit && on) {
      paintRulerTicks(rulerH, 'h', dim.w);
      paintRulerTicks(rulerV, 'v', dim.h);
    } else {
      if (rulerH) rulerH.innerHTML = '';
      if (rulerV) rulerV.innerHTML = '';
    }
    paintGuides(page, on ? guides : { enabled: false }, edit && on, selected, (axis, index, ev) => {
      selected = { axis, index };
      startDrag(axis, index, ev);
    }, (axis, index, px) => {
      const dim = size();
      const max = axis === 'h' ? dim.h : dim.w;
      const cap = Number.isFinite(max) && max > 0 ? max : px;
      const at = Math.max(0, Math.min(cap, px));
      selected = { axis, index };
      setGuides(moveGuideWithPair(getGuides(), axis, index, at, size()));
      refresh();
      idle();
    }, (axis, index) => guideVisible(guides, axis, index, getView && getView()));
  }

  bindRulers();

  return {
    refresh,
    size,
    selected: () => selected,
    setSelected(sel) {
      selected = sel && Number.isFinite(Number(sel.index))
        ? { axis: sel.axis === 'h' ? 'h' : 'v', index: Number(sel.index) }
        : null;
    },
    setEdit(on) {
      edit = !!on;
      if (!edit) selected = null;
      if (edit && getGuides().enabled === false) {
        setGuides(Object.assign({}, getGuides(), { enabled: true }));
      }
      refresh();
      idle();
    },
    isEdit: () => edit,
    syncLines() {
      const guides = getGuides();
      (guides.vertical || []).forEach((at, i) => paintLineAt(page, 'v', i, at));
      (guides.horizontal || []).forEach((at, i) => paintLineAt(page, 'h', i, at));
    },
    deleteSelected() {
      if (!selected) return;
      const axis = selected.axis;
      const index = selected.index;
      selected = null;
      setGuides(removeGuide(getGuides(), axis, index));
      idle();
    }
  };
}
