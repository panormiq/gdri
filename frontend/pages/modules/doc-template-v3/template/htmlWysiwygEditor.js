/**
 * Canevas app (iframe) : même HTML/CSS que le run, pastilles {{slots}} éditables.
 */

import { isHtmlSlot, toVisualHtml, toTemplateHtml, readSlotInners, slotCss } from './htmlWysiwygSlots.js?v=wys-mail-4';
import { insertBlockHtml, insertPieceHtml } from './crudCanvas.js?v=7';
import { bindHtmlSelect, pickBlock } from './htmlWysiwygSelect.js?v=html-ed-14';
import { bindLayerClicks } from './htmlLayer.js?v=1';
import { themeCss } from './htmlTheme.js?v=1';
import {
  draggingInsert,
  hasInsertTransfer,
  insertIdFromTransfer,
  setDraggingInsert
} from './htmlInsertPlace.js?v=2';
import { dropPlaceOf, hideDropPlace, sameDropPlace, showDropPlace } from './htmlDropPlace.js?v=1';

let previewCss = '';

async function loadPreviewCss() {
  if (previewCss) return previewCss;
  const base = window.BASE_URL || '/';
  try {
    const res = await fetch(base + 'pages/modules/doc-template-v3/template/vizAppPreview.css?v=3', {
      credentials: 'same-origin'
    });
    if (res.ok) previewCss = await res.text();
  } catch (_) { /* ignore */ }
  if (!previewCss) {
    previewCss = 'html,body{margin:0;min-height:100%;background:#0f172a;color:#e2e8f0;}';
  }
  return previewCss;
}

function cmd(doc, name, value) {
  try {
    doc.execCommand(name, false, value == null ? undefined : value);
  } catch (_) { /* ignore */ }
}

function insertAt(doc, html, host) {
  if (!doc || !html) return;
  insertBlockHtml(doc, html, host);
}

export async function mountHtmlWysiwyg(host, html, opts) {
  const onSelect = opts && opts.onSelect;
  const getGuides = opts && opts.getGuides;
  const slotInner = opts && opts.slotInner;
  host.innerHTML = '';
  host.className = 'html-editor-center';
  const wrap = document.createElement('div');
  wrap.className = 'html-wys-wrap adv2-canvas-wrap is-desktop';
  const grid = document.createElement('div');
  grid.className = 'adv2-stage-grid';
  grid.innerHTML = '<div class="adv2-ruler-corner" aria-hidden="true"></div>'
    + '<div class="adv2-ruler adv2-ruler-h" title="Glisser pour créer un guide vertical"></div>'
    + '<div class="adv2-ruler adv2-ruler-v" title="Glisser pour créer un guide horizontal"></div>'
    + '<div class="adv2-page" id="html-wys-page"></div>';
  const page = grid.querySelector('.adv2-page');
  const iframe = document.createElement('iframe');
  iframe.className = 'html-wys-frame';
  iframe.setAttribute('title', 'Aperçu app');
  page.appendChild(iframe);
  wrap.appendChild(grid);
  host.appendChild(wrap);

  let selectApi = null;
  let lastPlace = null;

  function docOf() {
    return iframe.contentDocument;
  }

  function focusDoc() {
    const win = iframe.contentWindow;
    if (win) win.focus();
  }

  function insertVariable(key, sample) {
    const doc = docOf();
    if (!doc) return;
    focusDoc();
    const k = String(key || '').trim();
    if (!k) return;
    const label = sample == null || sample === '' ? k : String(sample);
    const piece = isHtmlSlot(k)
      ? '<div class="wys-slot wys-slot-html" data-slot="' + k + '" contenteditable="false">'
        + '<span class="wys-slot-lab">' + k + '</span></div>'
      : '<span class="wys-slot" data-slot="' + k + '">' + label + '</span>';
    insertAt(doc, piece);
  }

  function currentHost() {
    return selectApi && selectApi.current ? selectApi.current() : null;
  }

  function placePiece(id, extra) {
    const doc = docOf();
    if (!doc) return [];
    focusDoc();
    const payload = Object.assign({}, extra || {});
    if (!payload.place && !payload.host) payload.host = currentHost();
    const added = insertPieceHtml(doc, id, payload);
    if (added[0] && selectApi && selectApi.select) selectApi.select(added[0]);
    return added;
  }

  function hoverInsert(e, doc) {
    const id = draggingInsert() || insertIdFromTransfer(e.dataTransfer);
    const hit = pickBlock(e.target, doc.body);
    const place = dropPlaceOf(doc, id, hit, e.clientX, e.clientY);
    if (sameDropPlace(lastPlace, place)) return;
    lastPlace = place;
    showDropPlace(doc, place);
    if (opts && opts.onDropHover) opts.onDropHover(place);
  }

  function endHover(doc) {
    lastPlace = null;
    hideDropPlace(doc);
    if (opts && opts.onDropHover) opts.onDropHover(null);
  }

  function bindDoc() {
    const doc = docOf();
    if (!doc || !doc.body) return;
    doc.body.contentEditable = 'false';
    doc.body.spellcheck = false;
    doc.addEventListener('submit', (e) => e.preventDefault(), true);
    doc.querySelectorAll('.wys-slot-html').forEach((el) => {
      el.setAttribute('contenteditable', 'false');
    });
    if (selectApi && selectApi.destroy) selectApi.destroy();
    selectApi = bindHtmlSelect(doc, onSelect, getGuides, opts && opts.onDrag, {
      onRemove: opts && opts.onRemove,
      onEditEnd: opts && opts.onEditEnd
    });
    if (opts && opts.onLayerAct) bindLayerClicks(doc, opts.onLayerAct);
    doc.addEventListener('dragover', (e) => {
      const dt = e.dataTransfer;
      const types = dt && dt.types;
      const insert = hasInsertTransfer(dt);
      const plain = types && types.indexOf && types.indexOf('text/plain') >= 0;
      if (!insert && !plain) return;
      e.preventDefault();
      if (dt) dt.dropEffect = 'copy';
      if (insert) hoverInsert(e, doc);
    });
    doc.addEventListener('dragleave', (e) => {
      if (e.target === doc.documentElement || e.target === doc.body) endHover(doc);
    });
    doc.addEventListener('dragend', () => endHover(doc));
    doc.addEventListener('drop', (e) => {
      const insertId = insertIdFromTransfer(e.dataTransfer);
      if (insertId) {
        e.preventDefault();
        const hit = pickBlock(e.target, doc.body);
        const place = dropPlaceOf(doc, insertId, hit, e.clientX, e.clientY);
        endHover(doc);
        placePiece(insertId, { place: place });
        setDraggingInsert('');
        if (opts && opts.onEditEnd) opts.onEditEnd();
        if (opts && opts.onDropInsert) opts.onDropInsert(insertId, hit);
        return;
      }
      endHover(doc);
      const path = String((e.dataTransfer && e.dataTransfer.getData('text/plain')) || '').trim();
      if (!/^[a-zA-Z][\w-]*\.[a-zA-Z][\w.]*$/.test(path)) return;
      e.preventDefault();
      insertVariable(path);
    });
  }

  iframe.onload = () => {
    bindDoc();
    if (opts && opts.onReady) opts.onReady(iframe);
  };

  const css = await loadPreviewCss();
  const visual = toVisualHtml(html, slotInner);
  iframe.srcdoc = '<!DOCTYPE html><html><head><meta charset="utf-8">'
    + '<style>' + css + '</style>'
    + '<style id="wys-slot-css">' + slotCss() + '</style></head>'
    + '<body class="agent-run-viz">'
    + visual
    + '</body></html>';

  return {
    iframe,
    wrap,
    applyFormat(command, value) {
      const doc = docOf();
      if (!doc) return;
      focusDoc();
      const name = String(command || '');
      if (name === 'insertButton') {
        placePiece('button');
        if (opts && opts.onEditEnd) opts.onEditEnd();
        return;
      }
      if (name === 'insertForm') {
        placePiece('form');
        if (opts && opts.onEditEnd) opts.onEditEnd();
        return;
      }
      if (name === 'insertField') {
        placePiece('field');
        if (opts && opts.onEditEnd) opts.onEditEnd();
        return;
      }
      if (name === 'insertSection') {
        placePiece('section');
        if (opts && opts.onEditEnd) opts.onEditEnd();
        return;
      }
      let val = value;
      if (name === 'formatBlock' && val && String(val).charAt(0) !== '<') {
        val = '<' + val + '>';
      }
      if (name === 'insertTable') {
        insertAt(doc,
          '<table class="viz-table"><thead><tr><th>Col 1</th><th>Col 2</th></tr></thead>'
          + '<tbody><tr><td></td><td></td></tr></tbody></table>');
        return;
      }
      if (name === 'createLink') {
        const url = window.prompt('URL du lien', 'https://');
        if (url) cmd(doc, 'createLink', url);
        return;
      }
      if (name === 'insertImage') {
        const url = window.prompt('URL de l’image', '');
        if (url) cmd(doc, 'insertImage', url);
        return;
      }
      cmd(doc, name, val);
    },
    insertPiece(id, extra) {
      return placePiece(id, extra);
    },
    insertVariable,
    getSlotInners() {
      const doc = docOf();
      if (!doc || !doc.body) return {};
      return readSlotInners(doc.body);
    },
    getTemplateHtml() {
      const doc = docOf();
      if (!doc || !doc.body) return String(html || '');
      const article = doc.body.querySelector('article');
      return toTemplateHtml(article || doc.body);
    },
    selection() {
      return selectApi;
    },
    applyTheme(theme) {
      const doc = docOf();
      if (!doc) return;
      let el = doc.getElementById('wys-theme');
      if (!el) {
        el = doc.createElement('style');
        el.id = 'wys-theme';
        el.setAttribute('data-viz-theme', '1');
        (doc.body || doc.head).appendChild(el);
      }
      el.textContent = themeCss(theme);
    }
  };
}
