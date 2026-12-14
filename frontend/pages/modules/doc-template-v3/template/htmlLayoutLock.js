/**
 * Placement auto (flex / grid) : pas de left/top à la main.
 */

const AUTO_DISPLAY = {
  flex: 'flex',
  'inline-flex': 'flex',
  grid: 'grid',
  'inline-grid': 'grid'
};

const AUTO_CLASS = /\b(viz-app-body|viz-crud-bar|viz-crud-start|viz-crud-end|viz-cards|viz-tabs|viz-app-nav|viz-nav)\b/;

export function displayOf(el) {
  if (!el) return '';
  const inline = String((el.style && el.style.display) || '').trim().toLowerCase();
  if (inline) return inline;
  const doc = el.ownerDocument;
  const win = doc && doc.defaultView;
  if (win && typeof win.getComputedStyle === 'function') {
    try {
      return String(win.getComputedStyle(el).display || '').toLowerCase();
    } catch (_) { /* ignore */ }
  }
  return '';
}

export function autoLayoutKind(el) {
  if (!el) return '';
  const d = displayOf(el);
  if (AUTO_DISPLAY[d]) return AUTO_DISPLAY[d];
  const cls = String((el.className && el.className.baseVal != null) ? el.className.baseVal : (el.className || ''));
  if (AUTO_CLASS.test(cls)) return 'flex';
  return '';
}

export function isItemRoot(el) {
  if (!el || !el.getAttribute) return false;
  const cls = String((el.className && el.className.baseVal != null) ? el.className.baseVal : (el.className || ''));
  if (/\b(viz-item|viz-form-sheet|viz-collection)\b/.test(cls)) return true;
  if (el.getAttribute('data-viz-mode') || el.getAttribute('data-viz-widget') || el.getAttribute('data-viz-form')) {
    return true;
  }
  return false;
}

export function itemRootOf(el) {
  let node = el;
  while (node && node.parentElement) {
    if (isItemRoot(node)) return node;
    node = node.parentElement;
  }
  return null;
}

export function isPageRoot(el) {
  if (!el) return false;
  const tag = String(el.tagName || '').toLowerCase();
  if (tag === 'body' || tag === 'html') return true;
  const cls = String((el.className && el.className.baseVal != null) ? el.className.baseVal : (el.className || ''));
  return /\b(agent-viz-layout|agent-prod-page|agent-prod-doc)\b/.test(cls);
}

export function moveLockOf(el) {
  if (!el || !el.parentElement) return { locked: false, reason: '', kind: '' };
  if (isPageRoot(el)) {
    return {
      locked: true,
      kind: 'page',
      reason: 'La page ne se déplace pas. En mode Graphique : padding, marge, fond.'
    };
  }
  const item = itemRootOf(el);
  if (item && item !== el) {
    return {
      locked: true,
      kind: 'item',
      reason: 'Les sous-éléments d’un item gardent leur place. Changez la mise en page de l’item parent.'
    };
  }
  const layout = autoLayoutKind(el.parentElement);
  if (layout) {
    return {
      locked: true,
      kind: layout,
      reason: 'Le placement est géré par ' + layout + ' du parent. Changez la méthode de placement du parent (Display) pour déplacer ce bloc à la main.'
    };
  }
  return { locked: false, reason: '', kind: '' };
}

export function canRemoveBlock(el, body) {
  if (!el || el === body) return false;
  const tag = String(el.tagName || '').toLowerCase();
  if (tag === 'html' || tag === 'body' || tag === 'head') return false;
  if (el.classList && el.classList.contains('agent-viz-layout')) return false;
  return true;
}
