/**
 * Liste cliquable de l’arbre DOM, dépliable.
 */

import {
  ancestorKeys,
  childElements,
  explorerChildren,
  explorerLabel,
  explorerAnchor,
  isOutlineChrome,
  isOutlineOpen,
  isOutlineZone,
  outlineLabel,
  outlinePath
} from './htmlOutline.js?v=html-ed-9';
import {
  explorerPath,
  variantLabel,
  wrapPageVariants,
  zoneVariants
} from './htmlExplorerZone.js?v=4';
import { bindInsertDrop } from './htmlInsertPlace.js?v=2';

function seedOpen(expanded, key) {
  if (expanded && expanded[key] == null) expanded[key] = true;
}

function kidsOf(el, explorer) {
  return explorer ? explorerChildren(el) : childElements(el);
}

function rowOpen(expanded, key) {
  return isOutlineOpen(expanded, key);
}

export function addOutlineRow(host, spec) {
  const row = document.createElement('div');
  row.className = 'html-outline-row';
  row.dataset.depth = String(spec.depth || 0);
  row.style.setProperty('--d', String(spec.depth || 0));
  if (spec.hasKids) {
    const chev = document.createElement('button');
    chev.type = 'button';
    chev.className = 'html-outline-chev';
    chev.setAttribute('aria-expanded', spec.open ? 'true' : 'false');
    chev.textContent = spec.open ? '▼' : '▶';
    chev.onclick = (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (spec.onToggle) spec.onToggle(spec.key);
    };
    row.appendChild(chev);
  } else {
    const pad = document.createElement('span');
    pad.className = 'html-outline-chev-pad';
    row.appendChild(pad);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'html-outline-item' + (spec.active ? ' is-active' : '') + (spec.extraClass ? ' ' + spec.extraClass : '');
  btn.textContent = spec.label;
  btn.onclick = () => {
    if (spec.onClick) spec.onClick();
  };
  row.appendChild(btn);
  if (spec.el) row._outlineEl = spec.el;
  if (spec.onDrop) bindInsertDrop(row, spec.onDrop);
  host.appendChild(row);
}

export function markOutlineDrop(host, place) {
  if (!host || !host.querySelectorAll) return;
  host.querySelectorAll('.html-outline-row').forEach((row) => {
    row.classList.remove('is-drop', 'is-drop-inside', 'is-drop-before', 'is-drop-after');
    const el = row._outlineEl;
    if (!place || !el) return;
    if (el === place.host) row.classList.add('is-drop-inside');
    if (place.before && el === place.before) row.classList.add('is-drop-before');
    if (!place.before && place.mode === 'after' && el === place.anchor) {
      row.classList.add('is-drop-after');
    }
  });
}

function addRow(host, spec) {
  addOutlineRow(host, spec);
}

function paintVariants(host, el, kids, selected, onPick, depth, opts, zoneKey) {
  const list = opts.variants || [];
  list.forEach((variant, i) => {
    const vKey = zoneKey + '/v' + i;
    const on = variant.id === opts.activeVariant;
    if (on) seedOpen(opts.expanded, vKey);
    const open = rowOpen(opts.expanded, vKey);
    addRow(host, {
      key: vKey,
      el,
      depth: depth + 1,
      label: variantLabel(variant),
      active: false,
      extraClass: 'is-variant' + (on ? ' is-variant-on' : ''),
      hasKids: on && !!kids.length,
      open,
      onToggle: opts.onToggle,
      onClick: () => {
        if (opts.onPickVariant) opts.onPickVariant(variant);
        if (on && onPick) onPick(el);
      },
      onDrop: on && opts.onInsert ? (id) => opts.onInsert(el, id) : null
    });
    if (!on || !open) return;
    kids.forEach((child, j) => {
      walk(child, host, selected, onPick, depth + 2, opts, vKey + '/' + j);
    });
  });
}

function walk(el, host, selected, onPick, depth, opts, key, skipSelf) {
  if (!el || isOutlineChrome(el)) return;
  const kids = kidsOf(el, opts.explorer);
  const wrap = opts.explorer && wrapPageVariants(el, depth, opts);
  const variants = opts.explorer ? zoneVariants(el, opts) : [];
  const branched = wrap || variants.length > 0;
  const hasKids = branched || !!kids.length;
  if (branched && !skipSelf) seedOpen(opts.expanded, key);
  const open = skipSelf || !hasKids || rowOpen(opts.expanded, key);
  if (!skipSelf) {
    const extra = opts.explorer && isOutlineZone(el) ? 'is-zone' : '';
    addRow(host, {
      key,
      el,
      depth,
      label: opts.explorer ? explorerLabel(el, depth === (opts.depth || 0)) : outlineLabel(el),
      active: el === selected,
      extraClass: extra,
      hasKids,
      open,
      onToggle: opts.onToggle,
      onClick: () => {
        if (onPick) onPick(el);
      },
      onDrop: opts.onInsert ? (id) => opts.onInsert(el, id) : null
    });
    if (!open) return;
  }
  if (wrap) {
    const zoneKey = key + '/z';
    seedOpen(opts.expanded, zoneKey);
    const zoneOpen = rowOpen(opts.expanded, zoneKey);
    addRow(host, {
      key: zoneKey,
      el,
      depth: depth + 1,
      label: 'zone data',
      active: false,
      extraClass: 'is-zone',
      hasKids: true,
      open: zoneOpen,
      onToggle: opts.onToggle,
      onClick: () => {
        if (onPick) onPick(el);
      },
      onDrop: opts.onInsert ? (id) => opts.onInsert(el, id) : null
    });
    if (zoneOpen) paintVariants(host, el, kids, selected, onPick, depth + 1, opts, zoneKey);
    return;
  }
  if (variants.length) {
    paintVariants(host, el, kids, selected, onPick, depth, opts, key);
    return;
  }
  kids.forEach((child, i) => walk(child, host, selected, onPick, depth + 1, opts, key + '/' + i));
}

export function renderOutline(host, root, selected, onPick, opts) {
  const options = opts || {};
  if (!options.append) {
    host.innerHTML = '';
    host.className = 'html-outline';
  }
  if (!options.skipHint) {
    const hint = document.createElement('p');
    hint.className = 'html-side-muted';
    hint.textContent = options.hint || 'Cliquez une ligne pour surligner le bloc dans la page.';
    host.appendChild(hint);
  }
  if (!root) {
    const empty = document.createElement('p');
    empty.className = 'html-side-muted';
    empty.textContent = options.emptyText || 'Page vide.';
    host.appendChild(empty);
    return;
  }
  const expanded = options.expanded;
  const highlight = options.explorer ? explorerAnchor(root, selected) : selected;
  if (expanded && selected) {
    const path = options.explorer && options.variants && options.variants.length
      ? explorerPath(root, selected, options.keyPrefix || '0', options)
      : outlinePath(
        root,
        selected,
        options.keyPrefix || '0',
        options.explorer ? explorerChildren : null
      );
    if (path) {
      ancestorKeys(path).forEach((k) => {
        if (expanded[k] == null) expanded[k] = true;
      });
    }
  }
  walk(root, host, highlight, onPick, options.depth || 0, options, options.keyPrefix || '0', !!options.skipRoot);
}
