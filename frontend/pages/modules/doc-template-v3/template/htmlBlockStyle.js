/**
 * Propriétés CSS d’un bloc, par onglet : dimensionnement, display, apparence.
 */

export const STYLE_GROUPS = [
  {
    id: 'dimension',
    tab: 'dimension',
    label: 'Dimensionnement',
    fields: [
      { key: 'width', label: 'Largeur', type: 'text', placeholder: 'auto, 100%, 240px' },
      { key: 'height', label: 'Hauteur', type: 'text', placeholder: 'auto, 48px' },
      { key: 'min-width', label: 'Min. largeur', type: 'text', placeholder: '0' },
      { key: 'max-width', label: 'Max. largeur', type: 'text', placeholder: '640px' },
      { key: 'min-height', label: 'Min. hauteur', type: 'text' },
      { key: 'max-height', label: 'Max. hauteur', type: 'text' },
      {
        key: 'box-sizing',
        label: 'Calcul de taille',
        type: 'select',
        options: ['', 'border-box', 'content-box']
      },
      {
        key: 'overflow',
        label: 'Débordement',
        type: 'select',
        options: ['', 'visible', 'hidden', 'auto', 'scroll', 'clip']
      },
      { key: 'padding-top', label: 'Pad. haut', type: 'text', placeholder: '0' },
      { key: 'padding-right', label: 'Pad. droite', type: 'text' },
      { key: 'padding-bottom', label: 'Pad. bas', type: 'text' },
      { key: 'padding-left', label: 'Pad. gauche', type: 'text' },
      { key: 'margin-top', label: 'Marge haut', type: 'text' },
      { key: 'margin-right', label: 'Marge droite', type: 'text' },
      { key: 'margin-bottom', label: 'Marge bas', type: 'text' },
      { key: 'margin-left', label: 'Marge gauche', type: 'text' }
    ]
  },
  {
    id: 'display',
    tab: 'display',
    label: 'Display',
    fields: [
      {
        key: 'display',
        label: 'Display',
        type: 'select',
        options: ['', 'block', 'flex', 'inline-flex', 'grid', 'inline-grid', 'inline-block', 'none']
      },
      {
        key: 'flex-direction',
        label: 'Direction',
        type: 'select',
        options: ['', 'row', 'column', 'row-reverse', 'column-reverse']
      },
      {
        key: 'flex-wrap',
        label: 'Retour',
        type: 'select',
        options: ['', 'nowrap', 'wrap']
      },
      {
        key: 'justify-content',
        label: 'Justify',
        type: 'select',
        options: ['', 'flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly']
      },
      {
        key: 'align-items',
        label: 'Align',
        type: 'select',
        options: ['', 'stretch', 'flex-start', 'center', 'flex-end', 'baseline']
      },
      { key: 'gap', label: 'Gap', type: 'text', placeholder: '8px' },
      { key: 'grid-template-columns', label: 'Grille col.', type: 'text', placeholder: '1fr 1fr' },
      { key: 'grid-template-rows', label: 'Grille lig.', type: 'text' },
      {
        key: 'text-align',
        label: 'Texte',
        type: 'select',
        options: ['', 'left', 'center', 'right', 'justify']
      }
    ]
  },
  {
    id: 'look',
    tab: 'style',
    label: 'Apparence',
    fields: [
      { key: 'background-color', label: 'Fond', type: 'color' },
      { key: 'color', label: 'Couleur', type: 'color' },
      { key: 'border-width', label: 'Bordure', type: 'text', placeholder: '1px' },
      {
        key: 'border-style',
        label: 'Style bordure',
        type: 'select',
        options: ['', 'none', 'solid', 'dashed', 'dotted']
      },
      { key: 'border-color', label: 'Couleur bordure', type: 'color' },
      { key: 'border-radius', label: 'Rayon', type: 'text', placeholder: '8px' },
      { key: 'opacity', label: 'Opacité', type: 'text', placeholder: '1' },
      { key: 'font-size', label: 'Taille', type: 'text', placeholder: '1rem' },
      {
        key: 'font-weight',
        label: 'Graisse',
        type: 'select',
        options: ['', '400', '500', '600', '700', '800']
      },
      { key: 'line-height', label: 'Interligne', type: 'text', placeholder: '1.4' },
      { key: 'letter-spacing', label: 'Esp. lettres', type: 'text' }
    ]
  }
];

export function groupsOfTab(tab) {
  const want = String(tab || '').trim();
  return STYLE_GROUPS.filter((g) => g.tab === want);
}

export function styleValueOf(el, key) {
  if (!el) return '';
  const inline = el.style && el.style.getPropertyValue(key);
  if (inline) return inline;
  if (!el.ownerDocument || !el.ownerDocument.defaultView) return '';
  try {
    return el.ownerDocument.defaultView.getComputedStyle(el).getPropertyValue(key) || '';
  } catch (_) {
    return '';
  }
}

export function applyStyle(el, key, value) {
  if (!el || !el.style) return;
  const css = String(key || '').trim();
  if (!css) return;
  const next = String(value == null ? '' : value).trim();
  if (!next) {
    el.style.removeProperty(css);
    return;
  }
  el.style.setProperty(css, next);
}

export function isPageEl(el) {
  if (!el || !el.tagName) return false;
  const tag = String(el.tagName).toLowerCase();
  if (tag === 'body' || tag === 'html') return true;
  const cls = String(el.className || '');
  return /\b(agent-viz-layout|agent-prod-page|agent-prod-doc)\b/.test(cls);
}

export function tagLabelOf(el) {
  if (!el || !el.tagName) return '';
  const tag = String(el.tagName).toLowerCase();
  const cls = String(el.className || '').split(/\s+/).filter((c) => c && c !== 'wys-selected')[0];
  return cls ? tag + '.' + cls : tag;
}
