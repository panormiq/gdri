/**
 * Propriétés d’un item CRUD sélectionné (nom, type, pages).
 */

import { isItemRoot, itemRootOf } from './htmlLayoutLock.js?v=2';
import { CRUD_ITEM_KINDS, pagesOfItem, renameItem, setItemKind, setItemPages } from './crudProject.js?v=7';

function attr(el, name) {
  if (!el || typeof el.getAttribute !== 'function') return '';
  return String(el.getAttribute(name) || '');
}

export function itemElOf(el) {
  if (!el) return null;
  if (isItemRoot(el)) return el;
  return itemRootOf(el);
}

function inputRow(label, el) {
  const cell = document.createElement('label');
  cell.className = 'html-prop-field html-prop-field-span';
  const lab = document.createElement('span');
  lab.textContent = label;
  cell.appendChild(lab);
  cell.appendChild(el);
  return cell;
}

export function renderItemProps(host, el, project, onProject) {
  const root = itemElOf(el);
  if (!root || !host) return false;
  const itemId = attr(root, 'data-crud-item');
  const kind = attr(root, 'data-crud-kind');
  const item = itemId && project && Array.isArray(project.items)
    ? project.items.find((it) => it.id === itemId)
    : null;

  const section = document.createElement('section');
  section.className = 'html-prop-group';
  const h = document.createElement('h4');
  h.textContent = 'Item';
  section.appendChild(h);

  if (!item) {
    const hint = document.createElement('p');
    hint.className = 'html-side-muted';
    hint.textContent = kind === 'creer'
      ? 'Bloc Créer. Le retirer de la page le conserve dans Items.'
      : 'Bloc item. Le retirer de la page le conserve dans Items.';
    section.appendChild(hint);
    host.appendChild(section);
    return true;
  }

  const grid = document.createElement('div');
  grid.className = 'html-prop-grid';
  const name = document.createElement('input');
  name.type = 'text';
  name.className = 'html-prop-input';
  name.value = item.label;
  name.onchange = () => {
    if (onProject) onProject(renameItem(project, item.id, name.value));
  };
  grid.appendChild(inputRow('Nom', name));

  const kindSel = document.createElement('select');
  kindSel.className = 'html-prop-input';
  CRUD_ITEM_KINDS.forEach((k) => {
    const opt = document.createElement('option');
    opt.value = k.id;
    opt.textContent = k.label;
    if (k.id === item.kind) opt.selected = true;
    kindSel.appendChild(opt);
  });
  kindSel.onchange = () => {
    if (onProject) onProject(setItemKind(project, item.id, kindSel.value));
  };
  grid.appendChild(inputRow('Type', kindSel));
  section.appendChild(grid);

  const pages = (project && project.pages) || [];
  if (pages.length) {
    const attached = {};
    pagesOfItem(project, item.id).forEach((id) => { attached[id] = true; });
    const list = document.createElement('div');
    list.className = 'crud-page-checks';
    pages.forEach((page) => {
      const row = document.createElement('label');
      row.className = 'crud-check';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = !!attached[page.id];
      box.onchange = () => {
        const next = [];
        list.querySelectorAll('input[type=checkbox]').forEach((input, i) => {
          if (input.checked && pages[i]) next.push(pages[i].id);
        });
        if (onProject) onProject(setItemPages(project, item.id, next));
      };
      const lab = document.createElement('span');
      lab.textContent = page.label;
      row.appendChild(box);
      row.appendChild(lab);
      list.appendChild(row);
    });
    const lab = document.createElement('p');
    lab.className = 'html-side-muted';
    lab.textContent = 'Pages';
    section.appendChild(lab);
    section.appendChild(list);
  }
  host.appendChild(section);
  return true;
}
