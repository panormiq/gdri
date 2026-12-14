/**
 * Clic → un niveau (parent, puis enfant). Double-clic → édition du texte.
 * Clic page (fond / body) → racine article, pour padding / marge / fond.
 */

import { applyOffset, readOffset, snapWithAdv2 } from './htmlMove.js?v=html-ed-3';
import { moveLockOf } from './htmlLayoutLock.js?v=2';
import { drillSelect, isSelectChrome } from './htmlSelectPath.js?v=3';
import { clearLayoutOverlay, paintLayoutOverlay } from './htmlLayoutOverlay.js?v=1';
import {
  clearSelectFrames,
  paintHoverFrame,
  paintSelectFrame,
  selectFrameOf,
  syncSelectFrames
} from './htmlSelectChrome.js?v=1';

const BLOCK_SEL = [
  'article', 'section', 'header', 'nav', 'form', 'table', 'button',
  'div', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'label',
  'aside', 'footer', 'figure', 'hr', 'input', 'textarea', 'select'
].join(',');

export function pageRootOf(body) {
  if (!body) return null;
  if (body.querySelector) {
    const article = body.querySelector('article');
    if (article) return article;
  }
  return body;
}

export function isPageRoot(el, body) {
  if (!el) return false;
  if (el === body || el === (body && body.documentElement)) return true;
  const tag = String(el.tagName || '').toLowerCase();
  if (tag === 'body' || tag === 'html') return true;
  return el === pageRootOf(body);
}

export function pickBlock(el, body) {
  const page = pageRootOf(body);
  if (!el) return page;
  if (el === body || el === (body && body.documentElement)) return page;
  let node = el.nodeType === 3 ? el.parentElement : el;
  if (!node) return page;
  if (node.closest && node.closest('.wys-drag-handle, .wys-layout-tip, #wys-guides, .wys-guide, #wys-layout-overlay, #wys-select-frame, #wys-hover-frame, [data-wys-layer-act]')) {
    return null;
  }
  if (node.closest && node.closest('.wys-slot-lab')) {
    const slot = node.closest('[data-slot]');
    return slot && slot !== body ? slot : page;
  }
  const hit = node.closest ? node.closest(BLOCK_SEL) : node;
  if (hit && hit !== body) return hit;
  const slot = node.closest ? node.closest('[data-slot]') : null;
  if (slot && slot !== body) return slot;
  return page;
}

function stageRectOf(el) {
  const r = el.getBoundingClientRect();
  const doc = el.ownerDocument;
  const root = doc && doc.documentElement;
  return {
    left: r.left,
    top: r.top,
    width: r.width,
    height: r.height,
    pageW: (root && root.clientWidth) || r.width,
    pageH: (root && root.clientHeight) || r.height
  };
}

function clearHandles(doc) {
  doc.querySelectorAll('.wys-drag-handle').forEach((el) => el.remove());
}

function attachHandle(doc, el, getGuides, onDrag) {
  clearHandles(doc);
  if (!el) return;
  if (moveLockOf(el).locked) return;
  const handle = doc.createElement('button');
  handle.type = 'button';
  handle.className = 'wys-drag-handle';
  handle.setAttribute('contenteditable', 'false');
  handle.title = 'Déplacer';
  handle.textContent = '✥';
  const host = selectFrameOf(doc) || el;
  handle.onmousedown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const start = readOffset(el);
    const origin = { x: e.clientX, y: e.clientY };
    const startPage = stageRectOf(el);
    let last = { dx: 0, dy: 0 };
    const move = (ev) => {
      const dx = ev.clientX - origin.x;
      const dy = ev.clientY - origin.y;
      const guides = getGuides ? getGuides() : { vertical: [], horizontal: [] };
      const rawL = startPage.left + dx;
      const rawT = startPage.top + dy;
      const snapped = snapWithAdv2(rawL, rawT, startPage.width, startPage.height, guides, {
        w: startPage.pageW,
        h: startPage.pageH
      });
      last = { dx: snapped.x - startPage.left, dy: snapped.y - startPage.top };
      applyOffset(el, start.left + last.dx, start.top + last.dy);
      syncSelectFrames(doc, el, null);
      if (onDrag) onDrag(el, { dx: last.dx, dy: last.dy, live: true });
    };
    const up = () => {
      doc.removeEventListener('mousemove', move);
      doc.removeEventListener('mouseup', up);
      if (onDrag) onDrag(el, { dx: last.dx, dy: last.dy, live: false });
    };
    doc.addEventListener('mousemove', move);
    doc.addEventListener('mouseup', up);
  };
  host.appendChild(handle);
}

function isFieldTag(el) {
  const tag = String((el && el.tagName) || '').toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select';
}

export function bindHtmlSelect(doc, onSelect, getGuides, onDrag, hooks) {
  const onRemove = hooks && hooks.onRemove;
  const onEditEnd = hooks && hooks.onEditEnd;
  let editing = null;
  let hoverEl = null;
  let hoverRaf = 0;

  function clear() {
    doc.querySelectorAll('.wys-selected').forEach((node) => node.classList.remove('wys-selected'));
    clearHandles(doc);
    clearLayoutOverlay(doc);
  }

  function stopEdit() {
    if (!editing) return;
    editing.removeAttribute('contenteditable');
    if (editing.classList) editing.classList.remove('wys-editing');
    editing = null;
    if (onEditEnd) onEditEnd();
  }

  function startEdit(el) {
    if (!el || isPageRoot(el, doc.body) || isFieldTag(el)) return;
    if (editing === el) {
      try { el.focus(); } catch (_) { /* ignore */ }
      return;
    }
    stopEdit();
    editing = el;
    el.setAttribute('contenteditable', 'true');
    if (el.classList) el.classList.add('wys-editing');
    try { el.focus(); } catch (_) { /* ignore */ }
  }

  function select(el) {
    clear();
    const page = pageRootOf(doc.body);
    let next = el;
    if (!next || next === doc.body || next === doc.documentElement) next = page;
    if (!next) {
      clearSelectFrames(doc);
      paintHoverFrame(null, { doc: doc });
      hoverEl = null;
      if (onSelect) onSelect(null);
      return null;
    }
    next.classList.add('wys-selected');
    paintSelectFrame(next, { isPage: isPageRoot(next, doc.body) });
    attachHandle(doc, next, getGuides, onDrag);
    paintLayoutOverlay(next);
    paintHoverFrame(null, { doc: doc });
    hoverEl = null;
    if (onSelect) onSelect(next);
    return next;
  }

  function current() {
    return doc.querySelector('.wys-selected');
  }

  function onClick(e) {
    if (e.target && e.target.closest && e.target.closest('.wys-drag-handle, .wys-layout-tip, #wys-guides, .wys-guide, #wys-layout-overlay, #wys-select-frame, #wys-hover-frame, [data-wys-layer-act]')) {
      return;
    }
    if (editing && editing.contains && editing.contains(e.target)) return;
    stopEdit();
    const page = pageRootOf(doc.body);
    if (e.altKey && current() && current().parentElement && current().parentElement !== doc.body) {
      select(current().parentElement);
      return;
    }
    const next = drillSelect(e.target, current(), doc.body, page);
    if (next == null) return;
    select(next);
  }

  function onDblClick(e) {
    if (e.target && isSelectChrome(e.target)) return;
    if (e.target && e.target.closest && e.target.closest('.wys-drag-handle, .wys-layout-tip, #wys-guides, .wys-guide')) {
      return;
    }
    e.preventDefault();
    if (isFieldTag(e.target)) {
      try { e.target.focus(); } catch (_) { /* ignore */ }
      return;
    }
    const hit = pickBlock(e.target, doc.body);
    if (!hit || isPageRoot(hit, doc.body)) return;
    select(hit);
    startEdit(hit);
  }

  function onMouseDown(e) {
    if (e.target && e.target.closest && e.target.closest('.wys-drag-handle')) return;
    if (editing && editing.contains && editing.contains(e.target)) return;
    if (isFieldTag(e.target) || String((e.target && e.target.tagName) || '').toLowerCase() === 'button') {
      e.preventDefault();
    }
  }

  function onMove(e) {
    if (editing || e.buttons) return;
    if (e.target && isSelectChrome(e.target)) return;
    const target = e.target;
    const win = doc.defaultView;
    if (!win || !win.requestAnimationFrame) {
      hoverFromEvent(target);
      return;
    }
    if (hoverRaf) {
      onMove.last = target;
      return;
    }
    hoverRaf = win.requestAnimationFrame(() => {
      hoverRaf = 0;
      hoverFromEvent(onMove.last || target);
      onMove.last = null;
    });
    onMove.last = target;
  }

  function hoverFromEvent(target) {
    const page = pageRootOf(doc.body);
    const cur = current();
    const next = drillSelect(target, cur, doc.body, page);
    hoverEl = next && next !== cur ? next : null;
    paintHoverFrame(hoverEl, { doc: doc, isPage: isPageRoot(hoverEl, doc.body) });
  }

  function onLeave() {
    hoverEl = null;
    paintHoverFrame(null, { doc: doc });
  }

  function onSync() {
    syncSelectFrames(doc, current(), hoverEl);
    const cur = current();
    if (!cur) return;
    const win = doc.defaultView;
    if (onSync.raf) return;
    const tick = () => {
      onSync.raf = 0;
      const now = current();
      if (now) paintLayoutOverlay(now);
    };
    onSync.raf = win && win.requestAnimationFrame ? win.requestAnimationFrame(tick) : (tick(), 0);
  }

  function onKey(e) {
    if (e.key === 'Escape' && editing) {
      e.preventDefault();
      stopEdit();
      return;
    }
    if (editing) return;
    if (e.key !== 'Delete') return;
    const cur = current();
    if (!cur || isPageRoot(cur, doc.body)) return;
    e.preventDefault();
    if (onRemove) onRemove(cur);
  }

  doc.addEventListener('click', onClick, true);
  doc.addEventListener('dblclick', onDblClick, true);
  doc.addEventListener('mousedown', onMouseDown, true);
  doc.addEventListener('mousemove', onMove, true);
  doc.addEventListener('mouseleave', onLeave, true);
  doc.addEventListener('scroll', onSync, true);
  doc.addEventListener('keydown', onKey, true);
  if (doc.defaultView) doc.defaultView.addEventListener('resize', onSync);

  return {
    select,
    clear: () => select(null),
    current,
    editing: () => editing,
    stopEdit,
    parent: () => {
      const cur = current();
      const page = pageRootOf(doc.body);
      if (!cur || cur === page || !cur.parentElement || cur.parentElement === doc.body) {
        return select(page);
      }
      return select(cur.parentElement);
    },
    destroy: () => {
      if (editing) {
        editing.removeAttribute('contenteditable');
        if (editing.classList) editing.classList.remove('wys-editing');
        editing = null;
      }
      doc.removeEventListener('click', onClick, true);
      doc.removeEventListener('dblclick', onDblClick, true);
      doc.removeEventListener('mousedown', onMouseDown, true);
      doc.removeEventListener('mousemove', onMove, true);
      doc.removeEventListener('mouseleave', onLeave, true);
      doc.removeEventListener('scroll', onSync, true);
      doc.removeEventListener('keydown', onKey, true);
      if (doc.defaultView) {
        doc.defaultView.removeEventListener('resize', onSync);
        if (onSync.raf && doc.defaultView.cancelAnimationFrame) {
          doc.defaultView.cancelAnimationFrame(onSync.raf);
        }
      }
      clearSelectFrames(doc);
    }
  };
}
