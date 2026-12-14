/**
 * Trous {{slot}} ↔ pastilles visuelles (le métier reste rempli à l’exécution).
 */

import { unwrapLayers } from './htmlLayer.js?v=1';

export const HTML_SLOTS = {
  cards_html: true,
  items_html: true,
  tabs_html: true,
  form_html: true,
  data_html: true,
  icon_html: true,
  stats_html: true,
  sections_html: true,
  attachments_html: true,
  response_html: true
};

export const SAMPLE_TEXT = {
  page_title: 'Titre de la page',
  zone_title: 'Titre de la zone',
  collection_name: 'Nom de la collection',
  name: 'Alpha',
  label: 'Alpha',
  kicker: 'Surtitre',
  lead: 'Texte d’introduction.',
  cta: 'Action',
  aside: 'Encadré',
  from: 'alice@exemple.test',
  subject: 'Exemple',
  text: 'Message d’exemple.',
  date: '15/09/2026',
  color: '#7c3aed',
  iconEmoji: '▣',
  greeting: '{{greeting}}',
  signature: '{{signature}}',
  destinataire: '{{prospect.nom}}',
  expediteur_prenom: '{{user.prenom}}',
  expediteur_nom: '{{user.nom}}',
  societe: '{{user.societe}}',
  telephone: '{{user.telephone}}',
  email: '{{user.email}}',
  'user.prenom': '{{user.prenom}}',
  'user.nom': '{{user.nom}}',
  'user.societe': '{{user.societe}}',
  'user.telephone': '{{user.telephone}}',
  'user.email': '{{user.email}}',
  'prospect.prenom': '{{prospect.prenom}}',
  'prospect.nom': '{{prospect.nom}}'
};

const CRUD_CREATE = '<div class="viz-crud-bar"><button type="button" class="viz-btn" data-viz-nav="page" data-viz-page="creer" data-viz-view="create">Créer</button></div>';
const CRUD_FICHE_BAR = '<div class="viz-crud-bar viz-crud-bar--form"><div class="viz-crud-start">'
  + '<button type="button" class="viz-btn viz-btn-ghost" data-viz-nav="page" data-viz-page="accueil" data-viz-view="list">Accueil</button></div>'
  + '<div class="viz-crud-end"><button type="button" class="viz-btn viz-btn-danger" data-viz-crud="delete">Supprimer</button>'
  + '<button type="button" class="viz-btn" data-viz-crud="save">Sauver</button></div></div>';
const CARDS = CRUD_CREATE
  + '<div class="viz-cards">'
  + '<button type="button" class="viz-card-hit"><span class="viz-card-mark">A</span><span class="viz-card-title">Alpha</span></button>'
  + '<button type="button" class="viz-card-hit"><span class="viz-card-mark">B</span><span class="viz-card-title">Beta</span></button>'
  + '<button type="button" class="viz-card-hit viz-card-hit-new"><span class="viz-card-mark">+</span><span class="viz-card-title">Nouveau</span></button>'
  + '</div>';

const SAMPLE_HTML = {
  icon_html: '<span class="pb-emoji">▣</span>',
  data_html: CARDS,
  cards_html: CARDS,
  items_html: '<div class="viz-item viz-form-sheet" data-crud-kind="fiche" data-viz-mode="edit"><p class="viz-form-kicker">Fiche</p>'
    + '<h2 class="viz-item-title">Alpha</h2>'
    + '<form data-viz-form="item" autocomplete="off"><label class="atelier-field"><span>Titre</span><input name="name" value="Alpha"></label></form>'
    + CRUD_FICHE_BAR + '</div>',
  tabs_html: CRUD_CREATE
    + '<nav class="viz-tabs"><button type="button" class="viz-tab is-active">Alpha</button>'
    + '<button type="button" class="viz-tab">Beta</button></nav>'
    + '<div class="viz-tab-panel"><div class="viz-item viz-form-sheet" data-crud-kind="fiche" data-viz-mode="edit"><p class="viz-form-kicker">Fiche</p>'
    + '<h2 class="viz-item-title">Alpha</h2>'
    + '<form data-viz-form="item" autocomplete="off"><label class="atelier-field"><span>Titre</span><input name="name" value="Alpha"></label></form>'
    + CRUD_FICHE_BAR + '</div></div>',
  form_html: '<div class="viz-item viz-form-sheet" data-crud-kind="creer" data-viz-mode="create"><p class="viz-form-kicker">Créer</p><h2 class="viz-item-title">Nouvel élément</h2>'
    + '<form data-viz-form="item" autocomplete="off"><label class="atelier-field"><span>Titre</span><input name="name" value=""></label></form>'
    + '<div class="viz-crud-bar viz-crud-bar--form"><div class="viz-crud-start">'
    + '<button type="button" class="viz-btn viz-btn-ghost" data-viz-nav="page" data-viz-page="accueil" data-viz-view="list">Accueil</button></div>'
    + '<div class="viz-crud-end"><button type="button" class="viz-btn" data-viz-crud="create" data-viz-then-page="focus">Enregistrer</button></div></div></div>',
  stats_html: '<div class="pw-stat"><span>Total</span><b>3</b></div>',
  sections_html: '<div class="pw-section"><h3>Contenu</h3><p>Exemple.</p></div>',
  attachments_html: '<p><em>Aucune pièce jointe</em></p>',
  response_html: '<p>Analyse d’exemple.</p>'
};

const SLOT_CSS = '.wys-slot{outline:1px dashed #a78bfa;border-radius:6px;padding:0 4px;}'
  + '.wys-slot-html{position:relative;outline:1px dashed #7c3aed;border-radius:10px;min-height:48px;}'
  + '.wys-slot-lab{position:absolute;top:6px;right:8px;z-index:2;font:600 .65rem Inter,sans-serif;'
  + 'letter-spacing:.04em;text-transform:uppercase;color:#c4b5fd;background:#1e1b4b;border-radius:999px;padding:2px 7px;}'
  + '.wys-selected{outline:none;}'
  + '.wys-drop-host{outline:2px dashed #7c3aed!important;outline-offset:3px;background:rgba(124,58,237,.08);}'
  + '.wys-drop-caret{position:fixed;z-index:80;pointer-events:none;background:#7c3aed;border-radius:1px;'
  + 'box-shadow:0 0 0 1px #fff,0 0 10px rgba(124,58,237,.7);}'
  + '.wys-editing{outline:2px solid #22c55e!important;outline-offset:2px;}'
  + 'body{user-select:none;}'
  + '.wys-editing,.wys-editing *{user-select:text;}'
  + '.wys-drag-handle{position:absolute;top:4px;left:4px;z-index:50;width:22px;height:22px;padding:0;'
  + 'border:0;border-radius:6px;background:#7c3aed;color:#fff;cursor:grab;font:700 12px/22px sans-serif;}'
  + '.wys-layer{position:relative;outline:1px dashed #0891b2;border-radius:10px;min-height:56px;'
  + 'padding:28px 10px 10px;margin:8px 0;}'
  + '.wys-layer-lab{position:absolute;top:4px;left:8px;z-index:6;display:flex;align-items:center;gap:4px;'
  + 'font:700 .65rem Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#a5f3fc;}'
  + '.wys-layer-lab button{appearance:none;min-height:20px;padding:0 6px;border:1px solid #22d3ee;border-radius:5px;'
  + 'background:#164e63;color:#ecfeff;font:650 .62rem Inter,sans-serif;cursor:pointer;text-transform:none;letter-spacing:0;}'
  + '.wys-layer.is-layer-off,.is-layer-dim{display:none!important;}';

export function slotCss() {
  return SLOT_CSS;
}

/** HTML A4 / Word → on reprend le gabarit app du catalogue. */
export function editorSourceHtml(stored, catalog) {
  const s = String(stored || '');
  const c = String(catalog || '');
  if (/page-wrapper|rich-text-editor/.test(s) && c) return c;
  if (/agent-viz-layout/.test(s) && /data-viz-crud="save"/.test(c) && !/data-viz-crud="save"/.test(s)) return c;
  if (/agent-viz-layout/.test(s) && /data-viz-crud="create"/.test(c) && !/data-viz-crud="create"/.test(s)) return c;
  if (/agent-viz-layout/.test(s) && !/viz-app-nav/.test(s) && /viz-app-nav/.test(c)) return c;
  if (/agent-viz-layout|agent-prod-palette/.test(s)) return s;
  if (/<!doctype html/i.test(s) || /\{\{greeting\}\}/.test(s) || /ATV320U15N4B/.test(s)) return s;
  return c || s;
}

export function isHtmlSlot(key) {
  const k = String(key || '').trim();
  if (HTML_SLOTS[k]) return true;
  return /\.items$/.test(k);
}

export function sampleTextOf(key) {
  const k = String(key || '').trim();
  if (SAMPLE_TEXT[k] != null) return SAMPLE_TEXT[k];
  if (/\.name$/.test(k)) return SAMPLE_TEXT.collection_name;
  if (/\.items$/.test(k)) return 'Liste des éléments';
  const tail = k.indexOf('.') >= 0 ? k.slice(k.lastIndexOf('.') + 1) : k;
  return tail || k;
}

export function slotInnerOf(slotInner, key) {
  const bag = slotInner && typeof slotInner === 'object' ? slotInner : {};
  if (Object.prototype.hasOwnProperty.call(bag, key) && bag[key] != null) {
    return String(bag[key]);
  }
  if (/\.items$/.test(String(key || ''))) return SAMPLE_HTML.cards_html;
  return SAMPLE_HTML[key] || '';
}

function siteRoot() {
  if (typeof window === 'undefined' || !window.BASE_URL) return '';
  return String(window.BASE_URL).replace(/\/frontend\/?$/i, '').replace(/\/$/, '');
}

export function mailPreviewSrc(key) {
  const custom = (typeof window !== 'undefined' && window.__PROSPECT_MAIL_IMAGES) || {};
  if (custom[key]) return String(custom[key]);
  const root = siteRoot();
  if (key === 'logo') return root + '/frontend/assets/images/logo-gdri.png';
  if (key === 'photo') return root + '/modules/prospect/frontend/assets/img/atv320u15n4b.jpg';
  return '';
}

export function toVisualHtml(raw, slotInner) {
  const withImages = String(raw || '').replace(
    /(\ssrc\s*=\s*)(["'])\{\{\s*(logo|photo)\s*\}\}\2/gi,
    (_, attr, quote, key) => attr + quote + mailPreviewSrc(key) + quote + ' data-mail-src=' + quote + key + quote
  );
  return withImages.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, key) => {
    if (isHtmlSlot(key)) {
      const inner = slotInnerOf(slotInner, key);
      return `<div class="wys-slot wys-slot-html" data-slot="${key}" contenteditable="false">${inner}<span class="wys-slot-lab">${key}</span></div>`;
    }
    const text = sampleTextOf(key);
    return `<span class="wys-slot" data-slot="${key}">${text}</span>`;
  });
}

export function readSlotInners(root) {
  const out = {};
  if (!root || !root.querySelectorAll) return out;
  root.querySelectorAll('.wys-slot-html[data-slot]').forEach((el) => {
    const key = String(el.getAttribute('data-slot') || '').trim();
    if (!key || !isHtmlSlot(key)) return;
    const clone = el.cloneNode(true);
    clone.querySelectorAll('.wys-slot-lab, .wys-drag-handle, .wys-layout-tip').forEach((n) => n.remove());
    unwrapLayers(clone);
    clone.querySelectorAll('.wys-selected, .wys-editing, .wys-drop-host, .wys-drop-caret').forEach((n) => {
      if (n.classList.contains('wys-drop-caret')) n.remove();
      else n.classList.remove('wys-selected', 'wys-editing', 'wys-drop-host');
    });
    clone.querySelectorAll('[contenteditable]').forEach((n) => n.removeAttribute('contenteditable'));
    out[key] = clone.innerHTML;
  });
  return out;
}

export function stripEditorChrome(root) {
  if (!root) return root;
  unwrapLayers(root);
  const css = root.querySelector('#wys-slot-css, #wys-guide-css');
  if (css) css.remove();
  const guides = root.querySelector('#wys-guides');
  if (guides) guides.remove();
  root.querySelectorAll('#wys-slot-css, #wys-guide-css, #wys-guides, #wys-layout-overlay, #wys-layout-overlay-css, #wys-select-frame, #wys-hover-frame, #wys-select-chrome-css').forEach((el) => el.remove());
  root.querySelectorAll('.wys-drop-caret').forEach((el) => el.remove());
  root.querySelectorAll('.wys-selected, .wys-editing, .wys-drop-host').forEach((el) => {
    el.classList.remove('wys-selected', 'wys-editing', 'wys-drop-host');
  });
  root.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
  root.querySelectorAll('.wys-drag-handle, .wys-layout-tip').forEach((el) => el.remove());
  return root;
}

export function toTemplateHtml(root) {
  if (!root) return '';
  const clone = root.cloneNode(true);
  stripEditorChrome(clone);
  clone.querySelectorAll('[data-mail-src]').forEach((el) => {
    const key = String(el.getAttribute('data-mail-src') || '').trim();
    if (key) el.setAttribute('src', '{{' + key + '}}');
    el.removeAttribute('data-mail-src');
  });
  clone.querySelectorAll('[data-slot]').forEach((el) => {
    const key = String(el.getAttribute('data-slot') || '').trim();
    if (!key) return;
    el.replaceWith(clone.ownerDocument.createTextNode('{{' + key + '}}'));
  });
  const article = clone.querySelector('article') || (clone.tagName && String(clone.tagName).toLowerCase() === 'article' ? clone : null);
  if (article && article !== clone) return article.outerHTML;
  if (clone.tagName && String(clone.tagName).toLowerCase() === 'article') return clone.outerHTML;
  return clone.innerHTML || clone.outerHTML || '';
}
