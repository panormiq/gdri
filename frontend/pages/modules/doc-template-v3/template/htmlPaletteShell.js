/**
 * Trois docks palettes (ruban, gauche, droite) + choix d’affichage.
 */

import HtmlPaletteDock from './htmlPaletteDock.js?v=7';
import { loadLayout, saveLayout, setDockActive, togglePalette } from './htmlPaletteLayout.js?v=8';

function syncGrid(nav, side) {
  const body = nav && nav.parentElement;
  if (!body || !body.classList.contains('html-editor-body')) return;
  body.dataset.left = nav.classList.contains('is-empty') ? 'off' : 'on';
  body.dataset.right = side && side.classList.contains('is-empty') ? 'off' : 'on';
}

export function mountPaletteShell({ ribbon, nav, side, crud, onChange }) {
  let layout = loadLayout(crud);
  const top = new HtmlPaletteDock(ribbon, 'top');
  const left = new HtmlPaletteDock(nav, 'left');
  const right = new HtmlPaletteDock(side, 'right');

  function apply() {
    const shared = {
      crud: !!crud,
      hidden: layout.hidden,
      onToggle: (id) => {
        layout = togglePalette(layout, id, crud);
        saveLayout(layout);
        apply();
      }
    };
    top.render(Object.assign({}, shared, {
      active: layout.top,
      onSelect: (id) => pick('top', id)
    }));
    left.render(Object.assign({}, shared, {
      active: layout.left,
      onSelect: (id) => pick('left', id)
    }));
    right.render(Object.assign({}, shared, {
      active: layout.right,
      onSelect: (id) => pick('right', id)
    }));
    syncGrid(nav, side);
    if (onChange) {
      onChange(layout, { top: top.body, left: left.body, right: right.body });
    }
  }

  function pick(dock, id) {
    layout = setDockActive(layout, dock, id, crud);
    saveLayout(layout);
    apply();
  }

  apply();
  return {
    layout: () => layout,
    setActive: pick,
    refresh: apply
  };
}
