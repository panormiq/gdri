import { renderLayerList } from './htmlLayerList.js?v=1';

function btn(host, className, label, onClick) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = className;
  el.textContent = label;
  el.onclick = onClick;
  host.appendChild(el);
  return el;
}

function rowOf(guides, axis, index) {
  const list = axis === 'h' ? guides.horizontal : guides.vertical;
  return { axis, index, at: list[index], label: axis === 'h' ? 'Horizontal' : 'Vertical' };
}

function rowsOf(guides) {
  const g = guides || { vertical: [], horizontal: [] };
  return (g.vertical || []).map((_, i) => rowOf(g, 'v', i))
    .concat((g.horizontal || []).map((_, i) => rowOf(g, 'h', i)));
}

function isOn(selected, axis, index) {
  return !!(selected && selected.axis === axis && selected.index === index);
}

function addButtons(host, onAction) {
  const add = document.createElement('div');
  add.className = 'html-guide-actions';
  btn(add, 'html-guide-btn', '+ Vertical', () => onAction({ type: 'add', axis: 'v' }));
  btn(add, 'html-guide-btn', '+ Horizontal', () => onAction({ type: 'add', axis: 'h' }));
  host.appendChild(add);
}

function toggleButtons(host, opts) {
  if (typeof opts.onToggleEdit === 'function') {
    const edit = btn(host, 'html-guide-head-btn' + (opts.editing ? ' is-active' : ''),
      opts.editing ? 'Terminer' : 'Éditer', opts.onToggleEdit);
    edit.title = opts.editing ? 'Terminer l’édition des guides' : 'Éditer les guides';
  }
  if (typeof opts.onToggleVisible === 'function') {
    const show = opts.visible !== false;
    btn(host, 'html-guide-head-btn' + (show ? ' is-active' : ''),
      show ? 'Masquer' : 'Afficher', opts.onToggleVisible);
  }
}

function renderRow(host, item, selected, onAction) {
  const row = document.createElement('div');
  row.className = 'html-guide-row' + (isOn(selected, item.axis, item.index) ? ' is-active' : '');
  const pick = document.createElement('button');
  pick.type = 'button';
  pick.className = 'html-guide-pick';
  pick.title = item.axis === 'h' ? 'Guide horizontal' : 'Guide vertical';
  pick.textContent = item.axis === 'h' ? '↔' : '↕';
  pick.onclick = () => onAction({ type: 'select', axis: item.axis, index: item.index });
  const name = document.createElement('span');
  name.textContent = item.label;
  const pos = document.createElement('input');
  pos.type = 'number';
  pos.step = '1';
  pos.className = 'html-guide-pos';
  pos.value = String(Math.round(item.at));
  pos.onchange = () => onAction({
    type: 'move',
    axis: item.axis,
    index: item.index,
    at: Number(pos.value)
  });
  const unit = document.createElement('span');
  unit.className = 'html-side-muted';
  unit.textContent = 'px';
  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'html-guide-del';
  del.title = 'Supprimer';
  del.textContent = '×';
  del.onclick = () => onAction({ type: 'remove', axis: item.axis, index: item.index });
  row.appendChild(pick);
  row.appendChild(name);
  row.appendChild(pos);
  row.appendChild(unit);
  row.appendChild(del);
  host.appendChild(row);
}

function selectedAt(opts) {
  const selected = opts.selected;
  const guides = opts.guides;
  if (!selected || !guides) return null;
  const src = selected.axis === 'h' ? guides.horizontal : guides.vertical;
  const at = src && src[selected.index];
  return Number.isFinite(at) ? Math.round(at) : null;
}

function renderSelected(host, opts, onAction) {
  const selected = opts.selected;
  if (!selected) {
    const hint = document.createElement('p');
    hint.className = 'html-side-muted';
    hint.textContent = 'Cliquez un guide, ou glissez depuis la règle.';
    host.appendChild(hint);
    return;
  }
  const box = document.createElement('div');
  box.className = 'html-guide-selected';
  const title = document.createElement('strong');
  title.textContent = selected.axis === 'h' ? 'Guide horizontal' : 'Guide vertical';
  box.appendChild(title);

  const layers = opts.layers || [];
  if (layers.length) {
    const lab = document.createElement('label');
    lab.className = 'html-guide-dup-label';
    lab.appendChild(document.createTextNode('Calque'));
    const sel = document.createElement('select');
    const none = document.createElement('option');
    none.value = '';
    none.textContent = 'Tous (aucun calque)';
    sel.appendChild(none);
    layers.forEach((row) => {
      const opt = document.createElement('option');
      opt.value = row.id;
      opt.textContent = row.name;
      if (row.id === (opts.guideLayer || '')) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.onchange = () => onAction({
      type: 'layer',
      axis: selected.axis,
      index: selected.index,
      layer: sel.value
    });
    lab.appendChild(sel);
    box.appendChild(lab);
  }

  const moveLab = document.createElement('label');
  moveLab.className = 'html-guide-dup-label';
  moveLab.appendChild(document.createTextNode('Déplacer — position (px)'));
  const move = document.createElement('input');
  move.type = 'number';
  move.step = '1';
  move.id = 'html-guide-move-at';
  move.value = selectedAt(opts) == null ? '' : String(selectedAt(opts));
  moveLab.appendChild(move);
  box.appendChild(moveLab);
  btn(box, 'html-guide-btn', 'Déplacer', () => onAction({
    type: 'move',
    axis: selected.axis,
    index: selected.index,
    at: Number(move.value)
  }));

  const dupLab = document.createElement('label');
  dupLab.className = 'html-guide-dup-label';
  dupLab.appendChild(document.createTextNode('Dupliquer — écart depuis le guide (px)'));
  const offset = document.createElement('input');
  offset.type = 'number';
  offset.step = '1';
  offset.value = '16';
  offset.id = 'html-guide-dup-offset';
  dupLab.appendChild(offset);
  box.appendChild(dupLab);
  const dupRow = document.createElement('div');
  dupRow.className = 'html-guide-actions';
  btn(dupRow, 'html-guide-btn', 'Dupliquer', () => onAction({
    type: 'duplicate',
    axis: selected.axis,
    index: selected.index,
    offset: Number(offset.value)
  })).title = 'Crée un guide décalé de l’écart saisi';
  btn(dupRow, 'html-guide-btn', 'Copier', () => onAction({
    type: 'copy',
    axis: selected.axis,
    index: selected.index
  })).title = 'Copie le guide 16 px plus loin';
  box.appendChild(dupRow);
  btn(box, 'html-guide-btn', 'Copier en miroir', () => onAction({
    type: 'mirror',
    axis: selected.axis,
    index: selected.index
  })).title = 'Copie de l’autre côté de la page';
  btn(box, 'html-guide-btn is-danger', 'Supprimer le guide', () => onAction({
    type: 'remove',
    axis: selected.axis,
    index: selected.index
  }));
  host.appendChild(box);
}

function renderList(host, opts, onAction) {
  const list = document.createElement('div');
  list.className = 'html-guide-list';
  const items = rowsOf(opts.guides);
  if (!items.length) {
    const empty = document.createElement('p');
    empty.className = 'html-side-muted';
    empty.textContent = 'Aucun guide — utilisez les boutons ou les règles.';
    list.appendChild(empty);
  } else {
    items.forEach((item) => renderRow(list, item, opts.selected, onAction));
  }
  host.appendChild(list);
}

export function renderGuidesToolbar(host, opts) {
  const o = opts || {};
  const onAction = typeof o.onAction === 'function' ? o.onAction : function () {};
  host.innerHTML = '';
  host.className = 'html-guides-toolbar';
  const tools = document.createElement('div');
  tools.className = 'format-group';
  const title = document.createElement('h4');
  title.textContent = 'Guides';
  tools.appendChild(title);
  const buttons = document.createElement('div');
  buttons.className = 'format-buttons';
  toggleButtons(buttons, o);
  if (o.view && o.view.solo && typeof o.onLayerView === 'function') {
    btn(buttons, 'html-guide-head-btn is-active', 'Tous les calques', () => o.onLayerView({
      solo: '',
      hidden: o.view.hidden
    }));
  }
  btn(buttons, 'html-guide-btn', '+ Vertical', () => onAction({ type: 'add', axis: 'v' }));
  btn(buttons, 'html-guide-btn', '+ Horizontal', () => onAction({ type: 'add', axis: 'h' }));
  tools.appendChild(buttons);
  host.appendChild(tools);
}

export function renderGuidesPanel(host, opts) {
  const o = opts || {};
  const onAction = typeof o.onAction === 'function' ? o.onAction : function () {};
  host.innerHTML = '';
  host.className = 'html-guides-panel';
  const head = document.createElement('div');
  head.className = 'html-block-head';
  const h = document.createElement('h3');
  h.textContent = 'Guides';
  head.appendChild(h);
  host.appendChild(head);
  const hint = document.createElement('p');
  hint.className = 'html-side-muted';
  hint.textContent = 'Dupliquez, copiez ou déplacez le guide sélectionné.';
  host.appendChild(hint);
  renderLayerList(host, o);
  addButtons(host, onAction);
  renderSelected(host, o, onAction);
  renderList(host, o, onAction);
}
