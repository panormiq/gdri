/**
 * Attributs HTML du bloc (balise h1…, id, name).
 */

import { isPageEl } from './htmlBlockStyle.js?v=html-ed-4';
import { fieldControl, labeledField, propGroup, propGrid } from './htmlPropFields.js?v=1';

export const TAG_OPTIONS = [
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'p', 'span', 'div', 'section', 'header',
  'button', 'a', 'label'
];

function tagOf(el) {
  return String((el && el.tagName) || '').toLowerCase();
}

function attr(el, name) {
  if (!el || typeof el.getAttribute !== 'function') return '';
  return String(el.getAttribute(name) || '');
}

export function canRetag(el) {
  if (!el || !el.tagName || !el.parentNode) return false;
  if (isPageEl(el)) return false;
  if (attr(el, 'data-hook')) return false;
  if (/\b(viz-app-nav|viz-app-body|agent-viz-layout)\b/.test(String(el.className || ''))) return false;
  return TAG_OPTIONS.indexOf(tagOf(el)) >= 0;
}

export function replaceTag(el, tag) {
  const want = String(tag || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!el || !want || !el.ownerDocument) return el;
  if (tagOf(el) === want) return el;
  if (TAG_OPTIONS.indexOf(want) < 0) return el;
  const next = el.ownerDocument.createElement(want);
  Array.from(el.attributes || []).forEach((a) => {
    next.setAttribute(a.name, a.value);
  });
  while (el.firstChild) next.appendChild(el.firstChild);
  if (el.parentNode) el.parentNode.replaceChild(next, el);
  return next;
}

function setAttr(el, name, value) {
  if (!el || typeof el.setAttribute !== 'function') return;
  const next = String(value == null ? '' : value).trim();
  if (!next) {
    if (typeof el.removeAttribute === 'function') el.removeAttribute(name);
    return;
  }
  el.setAttribute(name, next);
}

export function renderBlockAttrs(host, el, onChange) {
  if (!host || !el) return;
  const section = propGroup('Attributs');
  const grid = propGrid();
  const tag = tagOf(el);
  if (canRetag(el)) {
    grid.appendChild(labeledField('Balise', fieldControl({
      type: 'select',
      options: TAG_OPTIONS
    }, tag, (value) => {
      const next = replaceTag(el, value);
      if (onChange) onChange({ action: 'retag', el: next });
    }), true));
  }
  grid.appendChild(labeledField('Id', fieldControl({
    type: 'text',
    placeholder: 'optionnel'
  }, attr(el, 'id'), (value) => {
    setAttr(el, 'id', value);
    if (onChange) onChange({ action: 'config' });
  }), true));
  if (tag === 'button' || tag === 'input') {
    grid.appendChild(labeledField('Name', fieldControl({
      type: 'text'
    }, attr(el, 'name'), (value) => {
      setAttr(el, 'name', value);
      if (onChange) onChange({ action: 'config' });
    }), true));
  }
  if (tag === 'button') {
    grid.appendChild(labeledField('Type', fieldControl({
      type: 'select',
      options: ['button', 'submit']
    }, attr(el, 'type') || 'button', (value) => {
      setAttr(el, 'type', value || 'button');
      if (onChange) onChange({ action: 'config' });
    }), true));
  }
  section.appendChild(grid);
  host.appendChild(section);
}
