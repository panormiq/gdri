/**
 * Clic : un niveau à la fois (parent, puis enfant), pas le nœud le plus profond.
 */

const BLOCK_TAGS = {
  ARTICLE: 1,
  SECTION: 1,
  HEADER: 1,
  NAV: 1,
  FORM: 1,
  TABLE: 1,
  BUTTON: 1,
  DIV: 1,
  P: 1,
  H1: 1,
  H2: 1,
  H3: 1,
  H4: 1,
  H5: 1,
  H6: 1,
  UL: 1,
  OL: 1,
  LI: 1,
  LABEL: 1,
  ASIDE: 1,
  FOOTER: 1,
  FIGURE: 1,
  HR: 1,
  INPUT: 1,
  TEXTAREA: 1,
  SELECT: 1
};

const CHROME_CLASS = /\b(wys-drag-handle|wys-layout-tip|wys-slot-lab|wys-guide|wys-layer-lab|wys-layout-overlay|wys-frame|wys-frame-tag|wys-frame-corner)\b/;

export function isSelectChrome(el) {
  if (!el) return true;
  const id = String((el.id || (el.getAttribute && el.getAttribute('id'))) || '');
  if (id === 'wys-guides' || id === 'wys-layout-overlay' || id === 'wys-select-frame' || id === 'wys-hover-frame') return true;
  const cls = String((el.className && el.className.baseVal != null) ? el.className.baseVal : (el.className || ''));
  if (CHROME_CLASS.test(cls)) return true;
  if (el.getAttribute && el.getAttribute('data-wys-layer-act') != null) return true;
  return false;
}

export function isSelectable(el, body) {
  if (!el || el === body) return false;
  if (isSelectChrome(el)) return false;
  const tag = String(el.tagName || '').toUpperCase();
  if (BLOCK_TAGS[tag]) return true;
  return !!(el.getAttribute && el.getAttribute('data-slot'));
}

export function chainOf(hit, body, page) {
  const root = page || body;
  const out = [];
  let node = hit && hit.nodeType === 3 ? hit.parentElement : hit;
  while (node && node !== body && node !== (body && body.documentElement)) {
    if (isSelectable(node, body)) out.push(node);
    if (node === root) break;
    node = node.parentElement;
  }
  out.reverse();
  if (root && out[0] !== root && isSelectable(root, body)) out.unshift(root);
  return out;
}

export function drillSelect(hit, current, body, page) {
  const root = page || body;
  const chain = chainOf(hit, body, root);
  if (!chain.length) return root || null;
  const i = current ? chain.indexOf(current) : -1;
  if (i < 0) return chain.length > 1 ? chain[1] : chain[0];
  if (i < chain.length - 1) return chain[i + 1];
  return chain[i];
}
