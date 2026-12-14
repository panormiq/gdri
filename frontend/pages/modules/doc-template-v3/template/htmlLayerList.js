/**
 * Liste Isoler / Masquer des calques (panneau Guides).
 */

export function renderLayerList(host, opts) {
  const o = opts || {};
  const layers = o.layers || [];
  if (!host || !layers.length) return;
  const view = o.view || { solo: '', hidden: {} };
  const onView = typeof o.onLayerView === 'function' ? o.onLayerView : function () {};
  const box = document.createElement('div');
  box.className = 'html-layer-list';
  const title = document.createElement('h4');
  title.textContent = 'Calques';
  box.appendChild(title);
  const hint = document.createElement('p');
  hint.className = 'html-side-muted';
  hint.textContent = 'Isoler n’affiche que ce calque (éditeur seulement).';
  box.appendChild(hint);
  layers.forEach((row) => {
    const line = document.createElement('div');
    line.className = 'html-layer-row'
      + (view.solo === row.id ? ' is-solo' : '')
      + (view.hidden && view.hidden[row.id] ? ' is-off' : '');
    const name = document.createElement('span');
    name.textContent = row.name;
    line.appendChild(name);
    const solo = document.createElement('button');
    solo.type = 'button';
    solo.className = 'html-guide-btn' + (view.solo === row.id ? ' is-active' : '');
    solo.textContent = view.solo === row.id ? 'Tous' : 'Isoler';
    solo.onclick = () => onView({
      solo: view.solo === row.id ? '' : row.id,
      hidden: view.hidden
    });
    const hide = document.createElement('button');
    hide.type = 'button';
    hide.className = 'html-guide-btn';
    hide.textContent = view.hidden && view.hidden[row.id] ? 'Afficher' : 'Masquer';
    hide.onclick = () => {
      if (o.onToggleHidden) o.onToggleHidden(row.id);
    };
    line.appendChild(solo);
    line.appendChild(hide);
    box.appendChild(line);
  });
  host.appendChild(box);
}
