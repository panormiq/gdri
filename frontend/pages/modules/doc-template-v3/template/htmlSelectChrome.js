/**
 * Cadres de sélection / survol sur le canevas (hors du HTML métier).
 */

import { outlineLabel } from './htmlOutline.js?v=html-ed-9';

const SELECT_ID = 'wys-select-frame';
const HOVER_ID = 'wys-hover-frame';
const CSS_ID = 'wys-select-chrome-css';

const CSS = '#wys-select-frame,#wys-hover-frame{position:fixed;z-index:70;box-sizing:border-box;pointer-events:none;}'
  + '#wys-hover-frame{z-index:65;}'
  + '.wys-frame{border:2px solid #b9e821;box-shadow:0 0 0 1px #0f172a,0 0 0 3px rgba(185,232,33,.55),inset 0 0 0 1px rgba(15,23,42,.35);'
  + 'background:rgba(185,232,33,.08);}'
  + '.wys-frame.is-page{background:transparent;}'
  + '.wys-frame.is-hover{border:1px dashed #38bdf8;box-shadow:0 0 0 1px rgba(15,23,42,.8);background:rgba(56,189,248,.1);}'
  + '.wys-frame-tag{position:absolute;left:-2px;max-width:min(280px,70vw);padding:1px 7px;border-radius:4px 4px 4px 0;'
  + 'background:#b9e821;color:#14532d;font:750 .68rem Inter,system-ui,sans-serif;line-height:1.4;'
  + 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none;}'
  + '.wys-frame.is-hover .wys-frame-tag{background:#0e7490;color:#ecfeff;border-radius:4px;}'
  + '.wys-frame-corner{position:absolute;width:8px;height:8px;background:#b9e821;box-shadow:0 0 0 1px #0f172a;pointer-events:none;}'
  + '.wys-frame-corner.is-tl{top:-5px;left:-5px;}'
  + '.wys-frame-corner.is-tr{top:-5px;right:-5px;}'
  + '.wys-frame-corner.is-bl{bottom:-5px;left:-5px;}'
  + '.wys-frame-corner.is-br{bottom:-5px;right:-5px;}'
  + '.wys-frame.is-hover .wys-frame-corner{display:none;}'
  + '.wys-frame .wys-drag-handle{position:absolute;top:-12px;right:-12px;left:auto;z-index:2;pointer-events:auto;'
  + 'width:24px;height:24px;border:1px solid #0f172a;border-radius:7px;background:#b9e821;color:#14532d;'
  + 'cursor:grab;font:800 13px/24px sans-serif;box-shadow:0 1px 4px rgba(0,0,0,.35);}';

function ensureCss(doc) {
  if (!doc || !doc.head || doc.getElementById(CSS_ID)) return;
  const style = doc.createElement('style');
  style.id = CSS_ID;
  style.textContent = CSS;
  doc.head.appendChild(style);
}

export function chromeLabelOf(el, isPage) {
  if (!el) return '';
  if (isPage) return 'Page';
  return outlineLabel(el) || String((el.tagName || '').toLowerCase());
}

function placeFrame(frame, el) {
  if (!frame) return;
  if (!el || typeof el.getBoundingClientRect !== 'function') {
    frame.hidden = true;
    return;
  }
  const box = el.getBoundingClientRect();
  frame.hidden = false;
  frame.style.left = box.left + 'px';
  frame.style.top = box.top + 'px';
  frame.style.width = Math.max(4, box.width) + 'px';
  frame.style.height = Math.max(4, box.height) + 'px';
  const tag = frame.querySelector('.wys-frame-tag');
  if (tag) {
    const above = box.top >= 22;
    tag.style.top = above ? '-18px' : '2px';
    tag.style.left = above ? '-2px' : '2px';
  }
}

function makeFrame(doc, id, kind) {
  const frame = doc.createElement('div');
  frame.id = id;
  frame.className = 'wys-frame is-' + kind;
  frame.setAttribute('contenteditable', 'false');
  const tag = doc.createElement('span');
  tag.className = 'wys-frame-tag';
  frame.appendChild(tag);
  if (kind === 'select') {
    ['tl', 'tr', 'bl', 'br'].forEach((corner) => {
      const mark = doc.createElement('span');
      mark.className = 'wys-frame-corner is-' + corner;
      frame.appendChild(mark);
    });
  }
  doc.body.appendChild(frame);
  return frame;
}

function frameOf(doc, id, kind) {
  if (!doc || !doc.body) return null;
  ensureCss(doc);
  return doc.getElementById(id) || makeFrame(doc, id, kind);
}

export function paintSelectFrame(el, opts) {
  const doc = el && el.ownerDocument;
  if (!doc) return null;
  const frame = frameOf(doc, SELECT_ID, 'select');
  if (!frame) return null;
  frame.classList.toggle('is-page', !!(opts && opts.isPage));
  const tag = frame.querySelector('.wys-frame-tag');
  if (tag) tag.textContent = chromeLabelOf(el, opts && opts.isPage);
  placeFrame(frame, el);
  return frame;
}

export function paintHoverFrame(el, opts) {
  const doc = (el && el.ownerDocument) || (opts && opts.doc) || null;
  if (!doc) return null;
  if (!el || (el.classList && el.classList.contains('wys-selected'))) {
    const prev = doc.getElementById(HOVER_ID);
    if (prev) prev.hidden = true;
    return null;
  }
  const frame = frameOf(doc, HOVER_ID, 'hover');
  const tag = frame.querySelector('.wys-frame-tag');
  if (tag) tag.textContent = chromeLabelOf(el, opts && opts.isPage);
  placeFrame(frame, el);
  return frame;
}

export function syncSelectFrames(doc, selected, hover) {
  if (!doc) return;
  placeFrame(doc.getElementById(SELECT_ID), selected || null);
  const hoverFrame = doc.getElementById(HOVER_ID);
  if (!hoverFrame) return;
  if (!hover || hover === selected) hoverFrame.hidden = true;
  else placeFrame(hoverFrame, hover);
}

export function clearSelectFrames(doc) {
  if (!doc || !doc.getElementById) return;
  [SELECT_ID, HOVER_ID].forEach((id) => {
    const node = doc.getElementById(id);
    if (node && node.parentNode) node.parentNode.removeChild(node);
  });
}

export function selectFrameOf(doc) {
  return doc && doc.getElementById ? doc.getElementById(SELECT_ID) : null;
}
