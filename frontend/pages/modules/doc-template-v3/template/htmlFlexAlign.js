/**
 * Contrôles flex : répartition visible (entre / autour), pas seulement un pad 3×3.
 */

import { applyStyle } from './htmlBlockStyle.js?v=html-ed-4';
import { propGrid, propGroup, selectField, textField } from './htmlPropFields.js?v=1';
import { computedValue, flexAlignOf, flexJustifyOf } from './htmlInspectorLayout.js?v=2';

const JUSTIFY = [
  { id: 'flex-start', label: 'Début' },
  { id: 'center', label: 'Centre' },
  { id: 'flex-end', label: 'Fin' },
  { id: 'space-between', label: 'Entre' },
  { id: 'space-around', label: 'Autour' },
  { id: 'space-evenly', label: 'Égal' }
];

const ALIGN = [
  { id: 'stretch', label: 'Étirer' },
  { id: 'flex-start', label: 'Début' },
  { id: 'center', label: 'Centre' },
  { id: 'flex-end', label: 'Fin' }
];

function emit(onChange, el, key, value) {
  applyStyle(el, key, value);
  if (onChange) onChange({ action: 'style', el, key, value });
}

function emitMany(onChange, el, styles) {
  Object.keys(styles || {}).forEach((key) => applyStyle(el, key, styles[key]));
  if (onChange) onChange({ action: 'style', el, styles });
}

function valueOf(el, key, fallback) {
  const value = String(computedValue(el, key) || '').trim();
  return value || fallback || '';
}

function dots(count) {
  return '<i></i>'.repeat(count || 3);
}

function justButton(item, active, direction, onPick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'html-flex-just' + (item.id === active ? ' is-active' : '');
  btn.title = item.label;
  btn.innerHTML = '<span class="html-flex-just-vis" style="flex-direction:'
    + direction + ';justify-content:' + item.id + '">' + dots(3) + '</span>'
    + '<em>' + item.label + '</em>';
  btn.onclick = () => onPick(item.id);
  return btn;
}

export function renderFlexContainer(host, el, onChange, repaint) {
  const section = propGroup('Organisation flex');
  const direction = valueOf(el, 'flex-direction', 'row') || 'row';
  const currentJ = flexJustifyOf(el);
  const currentA = flexAlignOf(el);
  const grid = propGrid();
  grid.appendChild(selectField('Direction', direction, [
    { id: 'row', label: 'Horizontale' },
    { id: 'column', label: 'Verticale' },
    { id: 'row-reverse', label: 'Horizontale inversée' },
    { id: 'column-reverse', label: 'Verticale inversée' }
  ], (value) => {
    emit(onChange, el, 'flex-direction', value);
    if (repaint) repaint();
  }));
  grid.appendChild(selectField('Retour à la ligne', valueOf(el, 'flex-wrap', 'nowrap'), [
    { id: 'nowrap', label: 'Non' },
    { id: 'wrap', label: 'Oui' },
    { id: 'wrap-reverse', label: 'Oui, inversé' }
  ], (value) => emit(onChange, el, 'flex-wrap', value)));
  grid.appendChild(textField('Espacement', valueOf(el, 'gap'), (value) => emit(onChange, el, 'gap', value), '12px'));
  section.appendChild(grid);

  const justLabel = document.createElement('p');
  justLabel.className = 'html-prop-group-title';
  justLabel.textContent = direction.indexOf('column') === 0
    ? 'Répartition verticale'
    : 'Répartition horizontale';
  section.appendChild(justLabel);
  const justHint = document.createElement('p');
  justHint.className = 'html-inspector-hint';
  justHint.textContent = 'Entre = premier et dernier aux bords. Autour = marge des deux côtés. Égal = mêmes écarts.';
  section.appendChild(justHint);
  const justRow = document.createElement('div');
  justRow.className = 'html-flex-just-row';
  JUSTIFY.forEach((item) => {
    justRow.appendChild(justButton(item, currentJ, direction, (id) => {
      emit(onChange, el, 'justify-content', id);
      if (repaint) repaint();
    }));
  });
  section.appendChild(justRow);

  const alignLabel = document.createElement('p');
  alignLabel.className = 'html-prop-group-title';
  alignLabel.textContent = direction.indexOf('column') === 0
    ? 'Alignement horizontal'
    : 'Alignement vertical';
  section.appendChild(alignLabel);
  const alignRow = document.createElement('div');
  alignRow.className = 'html-choice-row';
  ALIGN.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'html-choice-btn' + (item.id === currentA ? ' is-active' : '');
    btn.textContent = item.label;
    btn.onclick = () => {
      emit(onChange, el, 'align-items', item.id);
      if (repaint) repaint();
    };
    alignRow.appendChild(btn);
  });
  section.appendChild(alignRow);

  const packed = document.createElement('p');
  packed.className = 'html-prop-group-title';
  packed.textContent = 'Paquet (si Début / Centre / Fin)';
  section.appendChild(packed);
  const align = document.createElement('div');
  align.className = 'html-flex-align';
  const justifies = ['flex-start', 'center', 'flex-end'];
  const aligns = ['flex-start', 'center', 'flex-end'];
  aligns.forEach((a) => justifies.forEach((j) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const packed = (currentJ === 'flex-start' || currentJ === 'center' || currentJ === 'flex-end')
      && (currentA === 'flex-start' || currentA === 'center' || currentA === 'flex-end');
    const on = packed && currentJ === j && currentA === a;
    btn.className = 'html-flex-point' + (on ? ' is-active' : '');
    btn.title = 'Aligner ' + j + ' / ' + a;
    btn.innerHTML = '<span></span>';
    btn.onclick = () => {
      emitMany(onChange, el, { 'justify-content': j, 'align-items': a });
      if (repaint) repaint();
    };
    align.appendChild(btn);
  }));
  section.appendChild(align);

  host.appendChild(section);
}

export { JUSTIFY, ALIGN };
