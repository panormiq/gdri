/**
 * Chrome du bloc + champs CSS d’un onglet (dimension / display / apparence).
 */

import { groupsOfTab, styleValueOf, applyStyle, tagLabelOf, isPageEl } from './htmlBlockStyle.js?v=html-ed-4';
import { canRemoveBlock, moveLockOf } from './htmlLayoutLock.js?v=2';
import { renderPlaceMenu } from './htmlPlaceMenu.js?v=1';
import { renderLayerProps } from './htmlLayerProps.js?v=1';
import { pageRootOf } from './htmlWysiwygSelect.js?v=html-ed-7';
import { renderItemProps } from './crudItemProps.js?v=2';
import { fieldControl, labeledField, propGroup, propGrid } from './htmlPropFields.js?v=1';

export function renderBlockHead(host, el) {
  const head = document.createElement('div');
  head.className = 'html-block-head';
  const title = document.createElement('h3');
  title.textContent = isPageEl(el) ? 'Page' : 'Bloc';
  const tag = document.createElement('code');
  tag.textContent = tagLabelOf(el);
  head.appendChild(title);
  head.appendChild(tag);
  host.appendChild(head);
}

export function renderBlockChrome(host, el, onChange, project, onProject, layer) {
  host.className = 'html-block-props';
  renderBlockHead(host, el);
  const actions = document.createElement('div');
  actions.className = 'html-block-actions';
  const parentBtn = document.createElement('button');
  parentBtn.type = 'button';
  parentBtn.textContent = 'Élément parent';
  parentBtn.onclick = () => {
    if (onChange) onChange({ action: 'parent' });
  };
  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.textContent = 'Désélectionner';
  clearBtn.onclick = () => {
    if (onChange) onChange({ action: 'clear' });
  };
  actions.appendChild(parentBtn);
  actions.appendChild(clearBtn);
  if (canRemoveBlock(el, el.ownerDocument && el.ownerDocument.body)) {
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.textContent = 'Retirer de la page';
    removeBtn.onclick = () => {
      if (onChange) onChange({ action: 'remove' });
    };
    actions.appendChild(removeBtn);
  }
  host.appendChild(actions);

  const lock = moveLockOf(el);
  if (lock.locked) {
    const tip = document.createElement('p');
    tip.className = 'html-layout-tip';
    tip.textContent = lock.reason;
    host.appendChild(tip);
  }

  renderLayerProps(host, el, layer && layer.view, layer && layer.onView, onChange);

  const page = pageRootOf(el.ownerDocument && el.ownerDocument.body);
  if (el !== page && !isPageEl(el)) {
    const placeBox = document.createElement('div');
    host.appendChild(placeBox);
    renderPlaceMenu(placeBox, {
      enabled: !lock.locked,
      hint: lock.locked ? '' : 'Gauche, milieu ou droite de la page.',
      onPlace: (where) => {
        if (onChange) onChange({ action: 'place', where });
      }
    });
  }

  renderItemProps(host, el, project, onProject);
}

export function renderStyleTab(host, el, tab, onChange) {
  groupsOfTab(tab).forEach((group) => {
    const section = propGroup(group.label);
    const grid = propGrid();
    group.fields.forEach((field) => {
      let current = styleValueOf(el, field.key);
      if (field.type !== 'color') current = String(current || '').trim();
      grid.appendChild(labeledField(field.label, fieldControl(field, current, (value) => {
        applyStyle(el, field.key, value);
        if (onChange) onChange({ action: 'style', key: field.key, value });
      }), false));
    });
    section.appendChild(grid);
    host.appendChild(section);
  });
}

export function renderBlockProps(host, el, onChange, pages, project, onProject, layer) {
  host.innerHTML = '';
  host.className = 'html-block-props';
  if (!el) {
    const empty = document.createElement('p');
    empty.className = 'html-side-muted';
    empty.textContent = 'Cliquez un bloc : configuration, attributs, dimensions.';
    host.appendChild(empty);
    return;
  }
  renderBlockChrome(host, el, onChange, project, onProject, layer);
  renderStyleTab(host, el, 'dimension', onChange);
  renderStyleTab(host, el, 'display', onChange);
  renderStyleTab(host, el, 'attributs', onChange);
}
