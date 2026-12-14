/**
 * Onglet Configuration : texte, titre, action d’un bouton.
 */

import { LINK_KINDS, isLinkable, pagesOf, readLink, applyLink } from './htmlButtonLink.js?v=2';
import { selectField, textField, propGroup, propGrid } from './htmlPropFields.js?v=1';

function tagOf(el) {
  return String((el && el.tagName) || '').toLowerCase();
}

export function canEditText(el) {
  const tag = tagOf(el);
  if (tag === 'input' || tag === 'textarea') return true;
  if (tag === 'button' || tag === 'a' || tag === 'label') return true;
  if (/^h[1-6]$/.test(tag) || tag === 'p' || tag === 'span') return true;
  return false;
}

export function textOf(el) {
  if (!el) return '';
  const tag = tagOf(el);
  if (tag === 'input' || tag === 'textarea') return String(el.value || '');
  return String(el.textContent || '').replace(/\s+/g, ' ').trim();
}

export function setText(el, value) {
  if (!el) return;
  const next = String(value == null ? '' : value);
  const tag = tagOf(el);
  if (tag === 'input' || tag === 'textarea') {
    el.value = next;
    if (typeof el.setAttribute === 'function') el.setAttribute('value', next);
    return;
  }
  el.textContent = next;
}

export function titleOf(el) {
  if (!el || typeof el.getAttribute !== 'function') return '';
  return String(el.getAttribute('title') || '');
}

export function setTitle(el, value) {
  if (!el || typeof el.setAttribute !== 'function') return;
  const next = String(value == null ? '' : value).trim();
  if (!next) {
    if (typeof el.removeAttribute === 'function') el.removeAttribute('title');
    return;
  }
  el.setAttribute('title', next);
}

function renderLinkProps(host, el, pages, onChange) {
  if (!isLinkable(el)) return;
  const catalog = pagesOf(pages);
  const spec = readLink(el);
  const section = propGroup('Action');
  const hint = document.createElement('p');
  hint.className = 'html-side-muted';
  hint.textContent = 'Ouvrir une page, ou écrire : Enregistrer / Sauver / Supprimer.';
  section.appendChild(hint);
  const pageOpts = catalog.map((p) => ({ id: p.id, label: p.label }));
  const thenOpts = [{ id: '', label: '— (défaut)' }].concat(pageOpts);
  const grid = propGrid();
  const pageCell = selectField('Page à ouvrir', spec.page || (catalog[0] && catalog[0].id) || '', pageOpts, (value) => {
    applyLink(el, { kind: 'page', page: value }, catalog);
    if (onChange) onChange({ action: 'link' });
  });
  const thenCell = selectField('Ensuite ouvrir', spec.thenPage || '', thenOpts, (value) => {
    applyLink(el, { kind: spec.kind, thenPage: value }, catalog);
    if (onChange) onChange({ action: 'link' });
  });
  function sync() {
    const kind = readLink(el).kind;
    pageCell.style.display = kind === 'page' ? '' : 'none';
    thenCell.style.display = (kind === 'save' || kind === 'delete' || kind === 'create') ? '' : 'none';
  }
  grid.appendChild(selectField('Au clic', spec.kind, LINK_KINDS, (value) => {
    const next = { kind: value };
    if (value === 'page') next.page = spec.page || (catalog.find((p) => p.id === 'accueil') || catalog[0] || {}).id;
    if (value === 'create') next.thenPage = spec.thenPage || 'focus';
    if (value === 'save' || value === 'delete') next.thenPage = spec.thenPage;
    applyLink(el, next, catalog);
    Object.assign(spec, readLink(el));
    sync();
    if (onChange) onChange({ action: 'link' });
  }));
  grid.appendChild(pageCell);
  grid.appendChild(thenCell);
  section.appendChild(grid);
  host.appendChild(section);
  sync();
}

export function renderBlockConfig(host, el, pages, onChange) {
  if (!host || !el) return;
  const section = propGroup('Configuration');
  const grid = propGrid();
  if (canEditText(el)) {
    grid.appendChild(textField('Texte', textOf(el), (value) => {
      setText(el, value);
      if (onChange) onChange({ action: 'config' });
    }, 'Libellé affiché'));
  }
  grid.appendChild(textField('Titre', titleOf(el), (value) => {
    setTitle(el, value);
    if (onChange) onChange({ action: 'config' });
  }, 'Infobulle au survol'));
  section.appendChild(grid);
  host.appendChild(section);
  renderLinkProps(host, el, pages, onChange);
}
