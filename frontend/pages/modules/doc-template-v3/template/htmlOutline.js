/**
 * Arbre DOM de la page (sans chrome d’édition).
 */

const SKIP_TAGS = {
  SCRIPT: 1,
  STYLE: 1,
  LINK: 1,
  META: 1,
  BR: 1
};

const SKIP_CLASS = /\b(wys-drag-handle|wys-slot-lab|wys-layout-tip|wys-layer-lab|wys-drop-caret|wys-frame|wys-frame-tag|wys-frame-corner)\b/;

export function classNameOf(el) {
  if (!el) return '';
  const c = el.className;
  if (c && c.baseVal != null) return String(c.baseVal);
  return String(c || '');
}

export function hasClass(el, name) {
  const want = String(name || '');
  if (!want) return false;
  return classNameOf(el).split(/\s+/).indexOf(want) >= 0;
}

export function isOutlineChrome(el) {
  if (!el) return true;
  const tag = String(el.tagName || '').toUpperCase();
  if (SKIP_TAGS[tag]) return true;
  const id = String((el.id || (el.getAttribute && el.getAttribute('id'))) || '');
  if (id === 'wys-guides' || id === 'wys-slot-css' || id === 'wys-guide-css' || id === 'wys-select-frame' || id === 'wys-hover-frame' || id === 'wys-layout-overlay') return true;
  return SKIP_CLASS.test(classNameOf(el));
}

export function childElements(el) {
  const list = el && el.children ? Array.from(el.children) : [];
  return list.filter((node) => node && !isOutlineChrome(node));
}

export function outlineLabel(el) {
  if (!el || !el.tagName) return '';
  const tag = String(el.tagName).toLowerCase();
  const cls = classNameOf(el).split(/\s+/).filter((c) => c && c !== 'wys-selected' && c.indexOf('wys-') !== 0)[0];
  const slot = el.getAttribute ? String(el.getAttribute('data-slot') || '').trim() : '';
  let text = '';
  if (/^h[1-6]$/.test(tag) || tag === 'p' || tag === 'button' || tag === 'span' || tag === 'a') {
    text = String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
  }
  let label = tag;
  if (cls) label += '.' + cls;
  if (slot) label += ' {{' + slot + '}}';
  else if (text) label += ' "' + text + '"';
  return label;
}

const BOX_TAGS = {
  DIV: 1,
  ARTICLE: 1,
  SECTION: 1,
  HEADER: 1,
  MAIN: 1,
  NAV: 1,
  ASIDE: 1,
  FORM: 1,
  FOOTER: 1,
  FIELDSET: 1
};

const LEAF_TAGS = {
  P: 1,
  H1: 1,
  H2: 1,
  H3: 1,
  H4: 1,
  H5: 1,
  H6: 1,
  BUTTON: 1,
  A: 1,
  LABEL: 1,
  IMG: 1,
  UL: 1,
  OL: 1,
  TABLE: 1,
  INPUT: 1,
  TEXTAREA: 1,
  SELECT: 1
};

export function isOutlinePage(el) {
  if (!el) return false;
  const kind = el.getAttribute ? String(el.getAttribute('data-crud-kind') || '').trim() : '';
  if (kind === 'page') return true;
  const tag = String(el.tagName || '').toLowerCase();
  const cls = classNameOf(el);
  return tag === 'article' && /\b(pw-page|agent-viz-page|agent-viz-layout)\b/.test(cls);
}

export function isOutlineItem(el) {
  if (!el || isOutlinePage(el)) return false;
  if (hasClass(el, 'viz-item')) return true;
  if (!el.getAttribute) return false;
  if (el.getAttribute('data-crud-item')) return true;
  const kind = String(el.getAttribute('data-crud-kind') || '').trim();
  if (kind && kind !== 'page') return true;
  return !!el.getAttribute('data-viz-mode');
}

export function isExplorerBox(el) {
  if (!el || isOutlineItem(el)) return false;
  return !!BOX_TAGS[String(el.tagName || '').toUpperCase()];
}

export function isExplorerLeaf(el) {
  if (!el || isOutlinePage(el) || isOutlineItem(el) || isExplorerBox(el)) return false;
  return !!LEAF_TAGS[String(el.tagName || '').toUpperCase()];
}

export function isExplorerNode(el) {
  return isOutlineItem(el) || isExplorerBox(el) || isExplorerLeaf(el);
}

export function explorerChildren(el) {
  if (!el) return [];
  const out = [];
  childElements(el).forEach((child) => {
    if (isExplorerNode(child)) out.push(child);
    else explorerChildren(child).forEach((node) => out.push(node));
  });
  return out;
}

export function containsNode(root, target) {
  if (!root || !target) return false;
  if (root === target) return true;
  return childElements(root).some((child) => containsNode(child, target));
}

export function zoneNameOf(el) {
  if (!el) return '';
  const zone = el.getAttribute ? String(el.getAttribute('data-zone') || '').trim() : '';
  if (zone) return zone;
  const hook = el.getAttribute ? String(el.getAttribute('data-hook') || '').trim() : '';
  if (hook) return hook;
  const m = /\bviz-zone-([a-z0-9_-]+)\b/i.exec(classNameOf(el));
  return m ? m[1] : '';
}

export function isOutlineZone(el) {
  if (!el || isOutlinePage(el) || isOutlineItem(el)) return false;
  if (zoneNameOf(el)) return true;
  return /\bviz-zone\b/.test(classNameOf(el));
}

export function isListZone(el) {
  if (!isOutlineZone(el)) return false;
  const name = zoneNameOf(el);
  return !name || name === 'data';
}

export function hasListZone(el) {
  if (!el) return false;
  if (isListZone(el)) return true;
  return explorerChildren(el).some(hasListZone);
}

export function explorerAnchor(root, target) {
  if (!root) return null;
  if (!target || root === target) return root;
  if (!containsNode(root, target)) return root;
  const kids = explorerChildren(root);
  for (let i = 0; i < kids.length; i += 1) {
    const child = kids[i];
    if (child === target || containsNode(child, target)) {
      return explorerAnchor(child, target);
    }
  }
  return root;
}

function itemTitleOf(el) {
  const kids = el && el.children ? Array.from(el.children) : [];
  const title = kids.find((node) => {
    const tag = String(node.tagName || '').toLowerCase();
    return /^h[1-6]$/.test(tag) || /\bviz-item-title\b/.test(classNameOf(node));
  });
  const raw = title
    ? String(title.textContent || '')
    : String((el.getAttribute && el.getAttribute('data-crud-kind')) || '');
  return raw.replace(/\s+/g, ' ').trim().slice(0, 28);
}

export function explorerLabel(el, isRoot) {
  if (isRoot || isOutlinePage(el)) return 'Page';
  if (!el || !el.tagName) return '';
  if (hasClass(el, 'wys-layer')) {
    const lab = el.querySelector && el.querySelector('.wys-layer-title');
    const name = lab ? String(lab.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28) : '';
    return name ? 'calque "' + name + '"' : 'calque';
  }
  if (isOutlineItem(el)) {
    const title = itemTitleOf(el);
    return title ? 'item "' + title + '"' : 'item';
  }
  if (isOutlineZone(el)) {
    const name = zoneNameOf(el);
    return name ? 'zone ' + name : 'zone';
  }
  const tag = String(el.tagName).toLowerCase();
  const cls = classNameOf(el).split(/\s+/).filter((c) => c && c !== 'wys-selected' && c.indexOf('wys-') !== 0)[0];
  if (isExplorerBox(el)) return cls ? tag + '.' + cls : tag;
  return outlineLabel(el);
}

export function outlineNode(el) {
  if (!el || isOutlineChrome(el)) return null;
  return {
    tag: String(el.tagName || '').toLowerCase(),
    label: outlineLabel(el),
    slot: el.getAttribute ? String(el.getAttribute('data-slot') || '').trim() : '',
    children: childElements(el).map(outlineNode).filter(Boolean)
  };
}

export function outlinePath(root, target, prefix, kidsFn) {
  const here = prefix == null ? '0' : prefix;
  if (!root || !target) return null;
  if (root === target) return here;
  const kids = (kidsFn || childElements)(root);
  for (let i = 0; i < kids.length; i += 1) {
    const found = outlinePath(kids[i], target, here + '/' + i, kidsFn);
    if (found != null) return found;
    if (kidsFn && containsNode(kids[i], target)) return here + '/' + i;
  }
  return null;
}

export function ancestorKeys(path) {
  const parts = String(path || '').split('/').filter(Boolean);
  const keys = [];
  for (let i = 0; i < parts.length; i += 1) {
    keys.push(parts.slice(0, i + 1).join('/'));
  }
  return keys;
}

export function isOutlineOpen(expanded, key) {
  if (!expanded) return true;
  if (Object.prototype.hasOwnProperty.call(expanded, key)) return !!expanded[key];
  return true;
}

export function outlineRootFromHtml(html) {
  if (typeof document === 'undefined' || !html) return null;
  const box = document.createElement('div');
  box.innerHTML = String(html);
  const article = box.querySelector && box.querySelector('article');
  return article || (box.children && box.children[0]) || box;
}
