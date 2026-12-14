/**
 * Catalogue groupé de pièces à poser (onglet Blocs).
 * Clic → dans le bloc sélectionné. Glisser → canevas ou arbre Explorateur.
 */

import { groupedInserts } from './htmlInsert.js?v=html-ed-16';
import { INSERT_MIME, INSERT_PREFIX, setDraggingInsert } from './htmlInsertPlace.js?v=1';

function addBtn(host, item, onInsert, strip) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = strip ? 'html-insert-strip-btn' : 'crud-add-btn';
  btn.textContent = '+ ' + item.label;
  btn.title = 'Cliquez : dans le bloc sélectionné. Glissez vers le canevas ou l’explorateur.';
  btn.draggable = true;
  let dragged = false;
  btn.ondragstart = (ev) => {
    dragged = true;
    setDraggingInsert(item.id);
    if (!ev.dataTransfer) return;
    try {
      ev.dataTransfer.setData(INSERT_MIME, item.id);
    } catch (_) { /* ignore */ }
    ev.dataTransfer.setData('text/plain', INSERT_PREFIX + item.id);
    ev.dataTransfer.effectAllowed = 'copy';
  };
  btn.ondragend = () => {
    setDraggingInsert('');
    setTimeout(() => { dragged = false; }, 0);
  };
  btn.onclick = () => {
    if (dragged) return;
    if (onInsert) onInsert(item.id);
  };
  host.appendChild(btn);
}

export function mountNavInsert(host, onInsert, crud, opts) {
  const strip = !!(opts && opts.strip);
  host.innerHTML = '';
  host.classList.add(strip ? 'html-insert-strip' : 'html-editor-nav-insert');
  if (!strip) {
    const hint = document.createElement('p');
    hint.className = 'crud-project-hint';
    hint.textContent = 'Cliquez pour poser dans le bloc sélectionné. Glissez vers le canevas ou l’explorateur.';
    host.appendChild(hint);
  }
  groupedInserts(crud).forEach((group, i, all) => {
    const box = document.createElement('div');
    box.className = strip
      ? 'format-group' + (i < all.length - 1 ? ' format-group-separator' : '')
      : 'html-insert-group';
    const title = document.createElement('h4');
    title.textContent = group.label;
    box.appendChild(title);
    const buttons = document.createElement('div');
    buttons.className = strip ? 'format-buttons' : 'html-insert-group-btns';
    group.items.forEach((item) => addBtn(buttons, item, onInsert, strip));
    box.appendChild(buttons);
    host.appendChild(box);
  });
}
