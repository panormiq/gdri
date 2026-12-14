/**
 * Sous-menu Placement : gauche / milieu / droite de la page.
 */

import { PAGE_PLACES } from './htmlPlace.js?v=1';

export function renderPlaceMenu(host, opts) {
  const o = opts || {};
  if (!host) return;
  host.innerHTML = '';
  host.className = 'html-place-menu format-group';
  const details = document.createElement('details');
  details.className = 'html-place-drop';
  const sum = document.createElement('summary');
  sum.textContent = 'Placement';
  sum.title = 'Placer l’élément sélectionné à gauche, au milieu ou à droite de la page';
  details.appendChild(sum);
  const list = document.createElement('div');
  list.className = 'html-place-drop-list';
  PAGE_PLACES.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'html-place-btn';
    btn.textContent = item.label;
    btn.disabled = o.enabled === false;
    btn.onclick = (ev) => {
      ev.preventDefault();
      details.open = false;
      if (o.onPlace) o.onPlace(item.id);
    };
    list.appendChild(btn);
  });
  details.appendChild(list);
  host.appendChild(details);
  if (o.hint) {
    const hint = document.createElement('p');
    hint.className = 'html-side-muted';
    hint.textContent = o.hint;
    host.appendChild(hint);
  }
}
