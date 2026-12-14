/**
 * Propriétés du calque sélectionné (éditeur seulement).
 */

import { isLayerEl, layerNameOf, setLayerName } from './htmlLayer.js?v=1';

export function renderLayerProps(host, el, view, onView, onChange) {
  if (!host || !isLayerEl(el)) return false;
  const v = view || { solo: '', hidden: {} };
  const id = el.getAttribute ? String(el.getAttribute('data-wys-layer') || '') : '';
  const box = document.createElement('section');
  box.className = 'html-prop-group';
  const h = document.createElement('h4');
  h.textContent = 'Calque';
  box.appendChild(h);
  const hint = document.createElement('p');
  hint.className = 'html-side-muted';
  hint.textContent = 'Éditeur seulement : le calque disparaît du résultat final, le contenu reste.';
  box.appendChild(hint);
  const lab = document.createElement('label');
  lab.className = 'html-prop-field html-prop-field-span';
  const span = document.createElement('span');
  span.textContent = 'Nom';
  lab.appendChild(span);
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'html-prop-input';
  input.value = layerNameOf(el) || 'Calque';
  input.onchange = () => {
    setLayerName(el, input.value);
    if (onChange) onChange({ action: 'layer-name' });
  };
  lab.appendChild(input);
  box.appendChild(lab);
  const row = document.createElement('div');
  row.className = 'html-block-actions';
  const solo = document.createElement('button');
  solo.type = 'button';
  solo.textContent = v.solo === id ? 'Afficher tout' : 'Isoler';
  solo.onclick = () => {
    if (onView) onView({ solo: v.solo === id ? '' : id, hidden: v.hidden });
  };
  const hide = document.createElement('button');
  hide.type = 'button';
  hide.textContent = v.hidden && v.hidden[id] ? 'Afficher' : 'Masquer';
  hide.onclick = () => {
    if (onChange) onChange({ action: 'layer-hide', id });
  };
  row.appendChild(solo);
  row.appendChild(hide);
  box.appendChild(row);
  host.appendChild(box);
  return true;
}
