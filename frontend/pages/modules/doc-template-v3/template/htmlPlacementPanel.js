/**
 * Inspecteur contextuel de mise en page.
 */

import { applyStyle, isPageEl, styleValueOf } from './htmlBlockStyle.js?v=html-ed-4';
import { labeledField, propGrid, propGroup, selectField, textField } from './htmlPropFields.js?v=1';
import { renderFlexContainer } from './htmlFlexAlign.js?v=1';
import { overlayModelOf, paintLayoutOverlay } from './htmlLayoutOverlay.js?v=1';
import {
  defaultGridStyles,
  equalTrackTemplate,
  gridPlacementOf,
  gridPlacementStyles,
  inspectorContextOf,
  usedTrackCount
} from './htmlInspectorLayout.js?v=2';

function emit(onChange, el, key, value) {
  applyStyle(el, key, value);
  if (onChange) onChange({ action: 'style', el, key, value });
  paintLayoutOverlay(el);
}

function emitMany(onChange, el, styles) {
  Object.keys(styles || {}).forEach((key) => applyStyle(el, key, styles[key]));
  if (onChange) onChange({ action: 'style', el, styles });
  paintLayoutOverlay(el);
}

function valueOf(el, key, fallback) {
  const value = String(styleValueOf(el, key) || '').trim();
  return value || fallback || '';
}

function numberField(label, value, min, max, onInput) {
  const input = document.createElement('input');
  input.type = 'number';
  input.className = 'html-prop-input';
  input.min = String(min);
  input.max = String(max);
  input.value = String(value);
  input.onchange = () => onInput(Number(input.value));
  return labeledField(label, input, false);
}

function buttonGroup(items, active, onPick, className) {
  const wrap = document.createElement('div');
  wrap.className = className || 'html-choice-row';
  items.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'html-choice-btn' + (item.id === active ? ' is-active' : '');
    btn.textContent = item.label;
    btn.title = item.title || item.label;
    btn.onclick = () => onPick(item.id);
    wrap.appendChild(btn);
  });
  return wrap;
}

function addHint(host, text, tone) {
  const hint = document.createElement('p');
  hint.className = 'html-inspector-hint' + (tone ? ' is-' + tone : '');
  hint.textContent = text;
  host.appendChild(hint);
}

function renderDisplay(host, el, ctx, onChange, repaint) {
  const section = propGroup('Mode du conteneur');
  addHint(section, 'Choisissez comment cet élément organise ses enfants.');
  section.appendChild(buttonGroup([
    { id: 'flow', label: 'Flux' },
    { id: 'flex', label: 'Flex' },
    { id: 'grid', label: 'Grille' }
  ], ctx.self, (id) => {
    if (id === 'grid') {
      if (ctx.self !== 'grid') emitMany(onChange, el, defaultGridStyles(el));
      else emit(onChange, el, 'display', 'grid');
    } else {
      emit(onChange, el, 'display', id === 'flow' ? 'block' : id);
    }
    if (id === 'flex' && ctx.self !== 'flex' && !valueOf(el, 'gap')) emit(onChange, el, 'gap', '12px');
    repaint();
  }));
  host.appendChild(section);
}

function renderGridContainer(host, el, onChange, repaint) {
  const columns = usedTrackCount(el, 'columns', 2);
  const rows = usedTrackCount(el, 'rows', 1);
  const section = propGroup('Structure de la grille');
  addHint(section, 'Les colonnes se dessinent sur la page. Le nombre ici suit la grille réelle (y compris les lignes créées par les enfants).');
  const grid = propGrid();
  grid.appendChild(numberField('Colonnes', columns, 1, 12, (value) => {
    emit(onChange, el, 'grid-template-columns', equalTrackTemplate(value, 'columns'));
    repaint();
  }));
  grid.appendChild(numberField('Lignes', rows, 1, 12, (value) => {
    emit(onChange, el, 'grid-template-rows', equalTrackTemplate(value, 'rows'));
    repaint();
  }));
  grid.appendChild(textField('Espacement', valueOf(el, 'gap'), (value) => emit(onChange, el, 'gap', value), '12px'));
  grid.appendChild(selectField('Remplissage', valueOf(el, 'grid-auto-flow', 'row'), [
    { id: 'row', label: 'Par ligne' }, { id: 'column', label: 'Par colonne' },
    { id: 'row dense', label: 'Par ligne, dense' }, { id: 'column dense', label: 'Par colonne, dense' }
  ], (value) => emit(onChange, el, 'grid-auto-flow', value)));
  section.appendChild(grid);
  host.appendChild(section);
}

function applyArea(el, area, onChange) {
  emitMany(onChange, el, gridPlacementStyles(area));
}

function visualArea(parent, el) {
  const model = overlayModelOf(parent, el);
  return (model && model.area) || gridPlacementOf(el);
}

function renderGridChild(host, el, parent, onChange, repaint) {
  const columns = usedTrackCount(parent, 'columns', 2);
  const rows = usedTrackCount(parent, 'rows', 1);
  const area = visualArea(parent, el);
  const section = propGroup('Place dans la grille parente');
  addHint(section, 'Les cases suivent les colonnes dessinées sur la page. Cliquez une case, puis étendez.');
  const picker = document.createElement('div');
  picker.className = 'html-grid-picker';
  picker.style.setProperty('--grid-cols', String(columns));
  for (let row = 1; row <= rows; row += 1) {
    for (let column = 1; column <= columns; column += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const selected = column >= area.column && column < area.column + area.columnSpan
        && row >= area.row && row < area.row + area.rowSpan;
      btn.className = 'html-grid-cell' + (selected ? ' is-selected' : '');
      btn.textContent = column + '·' + row;
      btn.title = 'Colonne ' + column + ', ligne ' + row;
      btn.onclick = () => {
        applyArea(el, Object.assign({}, area, { column, row }), onChange);
        repaint();
      };
      picker.appendChild(btn);
    }
  }
  section.appendChild(picker);
  const grid = propGrid();
  grid.appendChild(numberField('Étendue colonnes', area.columnSpan, 1, columns, (value) => {
    applyArea(el, Object.assign({}, area, { columnSpan: value }), onChange);
    repaint();
  }));
  grid.appendChild(numberField('Étendue lignes', area.rowSpan, 1, rows, (value) => {
    applyArea(el, Object.assign({}, area, { rowSpan: value }), onChange);
    repaint();
  }));
  grid.appendChild(selectField('Alignement horizontal', valueOf(el, 'justify-self', 'stretch'), [
    { id: 'stretch', label: 'Étirer' }, { id: 'start', label: 'Début' },
    { id: 'center', label: 'Centre' }, { id: 'end', label: 'Fin' }
  ], (value) => emit(onChange, el, 'justify-self', value)));
  grid.appendChild(selectField('Alignement vertical', valueOf(el, 'align-self', 'stretch'), [
    { id: 'stretch', label: 'Étirer' }, { id: 'start', label: 'Début' },
    { id: 'center', label: 'Centre' }, { id: 'end', label: 'Fin' }
  ], (value) => emit(onChange, el, 'align-self', value)));
  section.appendChild(grid);
  host.appendChild(section);
}

function renderFlexChild(host, el, onChange) {
  const section = propGroup('Place dans le flex parent');
  const grid = propGrid();
  grid.appendChild(textField('Ordre', valueOf(el, 'order', '0'), (value) => emit(onChange, el, 'order', value), '0'));
  grid.appendChild(textField('Agrandissement', valueOf(el, 'flex-grow', '0'), (value) => emit(onChange, el, 'flex-grow', value), '0'));
  grid.appendChild(textField('Réduction', valueOf(el, 'flex-shrink', '1'), (value) => emit(onChange, el, 'flex-shrink', value), '1'));
  grid.appendChild(textField('Base', valueOf(el, 'flex-basis', 'auto'), (value) => emit(onChange, el, 'flex-basis', value), 'auto'));
  grid.appendChild(selectField('Alignement propre', valueOf(el, 'align-self', 'auto'), [
    { id: 'auto', label: 'Auto' }, { id: 'stretch', label: 'Étirer' },
    { id: 'flex-start', label: 'Début' }, { id: 'center', label: 'Centre' },
    { id: 'flex-end', label: 'Fin' }
  ], (value) => emit(onChange, el, 'align-self', value)));
  section.appendChild(grid);
  host.appendChild(section);
}

function renderPosition(host, el, ctx, onChange, repaint) {
  if (isPageEl(el)) return;
  const section = propGroup('Position');
  const grid = propGrid();
  grid.appendChild(selectField('Mode', ctx.position, [
    { id: 'static', label: 'Normale' }, { id: 'relative', label: 'Relative' },
    { id: 'absolute', label: 'Absolue' }, { id: 'sticky', label: 'Sticky' },
    { id: 'fixed', label: 'Fixe à l’écran' }
  ], (value) => {
    const styles = { position: value === 'static' ? '' : value };
    if (value === 'sticky' && !valueOf(el, 'top')) styles.top = '0px';
    emitMany(onChange, el, styles);
    repaint();
  }));
  if (ctx.position !== 'static') {
    ['top', 'right', 'bottom', 'left'].forEach((key) => {
      grid.appendChild(textField(key[0].toUpperCase() + key.slice(1), valueOf(el, key), (value) => emit(onChange, el, key, value), 'auto'));
    });
    grid.appendChild(textField('Niveau (z-index)', valueOf(el, 'z-index'), (value) => emit(onChange, el, 'z-index', value), 'auto'));
  }
  section.appendChild(grid);
  if (ctx.position === 'absolute' && ctx.parentEl && valueOf(ctx.parentEl, 'position', 'static') === 'static') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'html-inspector-action';
    btn.textContent = 'Utiliser le parent comme repère';
    btn.onclick = () => emit(onChange, ctx.parentEl, 'position', 'relative');
    section.appendChild(btn);
  }
  host.appendChild(section);
}

export function renderPlacementPanel(host, el, onChange) {
  if (!host || !el) return;
  const wrap = document.createElement('div');
  wrap.className = 'html-placement-panel';
  host.appendChild(wrap);

  function paint() {
    wrap.innerHTML = '';
    const ctx = inspectorContextOf(el);
    const context = document.createElement('div');
    context.className = 'html-inspector-context';
    context.innerHTML = '<strong>' + (ctx.self === 'flow' ? 'Flux normal' : 'Conteneur ' + ctx.self)
      + '</strong><span>' + (ctx.parent === 'flow' ? 'Parent en flux' : 'Enfant d’un ' + ctx.parent) + '</span>';
    wrap.appendChild(context);
    renderDisplay(wrap, el, ctx, onChange, paint);
    if (ctx.self === 'flex') renderFlexContainer(wrap, el, onChange, paint);
    if (ctx.self === 'grid') renderGridContainer(wrap, el, onChange, paint);
    if (ctx.parent === 'flex') renderFlexChild(wrap, el, onChange);
    if (ctx.parent === 'grid') renderGridChild(wrap, el, ctx.parentEl, onChange, paint);
    renderPosition(wrap, el, ctx, onChange, paint);
    paintLayoutOverlay(el);
  }
  paint();
}
