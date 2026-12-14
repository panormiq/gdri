/**
 * Un dock = onglets type Excel + menu pour afficher / masquer les palettes.
 */

import { palettesOfDock, visibleOfDock } from './htmlPalettes.js?v=8';

function closeMenus(except) {
  document.querySelectorAll('.html-palette-menu').forEach((el) => {
    if (el !== except) el.hidden = true;
  });
}

function bindDocClose() {
  if (document.documentElement.dataset.htmlPaletteMenu === '1') return;
  document.documentElement.dataset.htmlPaletteMenu = '1';
  document.addEventListener('click', () => closeMenus());
}

function paintTabs(tabs, palettes, active, onSelect) {
  tabs.innerHTML = '';
  palettes.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', item.id === active ? 'true' : 'false');
    btn.className = 'html-palette-tab' + (item.id === active ? ' is-active' : '');
    btn.textContent = item.label;
    btn.title = item.hint || item.label;
    btn.onclick = (ev) => {
      ev.stopPropagation();
      closeMenus();
      if (onSelect) onSelect(item.id);
    };
    tabs.appendChild(btn);
  });
}

function paintMenu(menu, catalog, hidden, onToggle) {
  menu.innerHTML = '';
  const title = document.createElement('p');
  title.className = 'html-palette-menu-title';
  title.textContent = 'Afficher';
  menu.appendChild(title);
  catalog.forEach((item) => {
    const row = document.createElement('label');
    row.className = 'html-palette-menu-row';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = (hidden || []).indexOf(item.id) < 0;
    cb.onclick = (ev) => ev.stopPropagation();
    cb.onchange = (ev) => {
      ev.stopPropagation();
      if (onToggle) onToggle(item.id);
    };
    const lab = document.createElement('span');
    lab.textContent = item.label;
    row.appendChild(cb);
    row.appendChild(lab);
    menu.appendChild(row);
  });
}

export default class HtmlPaletteDock {
  constructor(host, dock) {
    this.host = host;
    this.dock = dock;
    this.body = null;
    this.tabs = null;
    this.menu = null;
  }

  render({ crud, hidden, active, onSelect, onToggle }) {
    const host = this.host;
    if (!host) return this;
    const opts = { crud: !!crud };
    const catalog = palettesOfDock(this.dock, opts);
    const visible = visibleOfDock(this.dock, hidden, opts);
    const current = String(active || '');
    host.classList.add('html-palette-dock', 'html-palette-dock--' + this.dock);
    host.classList.toggle('is-empty', !visible.length);
    host.classList.toggle('is-solo', visible.length < 2);
    if (!this.body) {
      host.innerHTML = '';
      const bar = document.createElement('div');
      bar.className = 'html-palette-bar';
      this.tabs = document.createElement('div');
      this.tabs.className = 'html-palette-tabs';
      this.tabs.setAttribute('role', 'tablist');
      this.tabs.setAttribute('aria-label', 'Palettes');
      const more = document.createElement('div');
      more.className = 'html-palette-more';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'html-palette-more-btn';
      btn.title = 'Afficher ou masquer les palettes';
      btn.setAttribute('aria-label', 'Afficher ou masquer les palettes');
      btn.textContent = '▾';
      this.menu = document.createElement('div');
      this.menu.className = 'html-palette-menu';
      this.menu.hidden = true;
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const open = this.menu.hidden;
        closeMenus();
        this.menu.hidden = !open;
      };
      this.menu.onclick = (ev) => ev.stopPropagation();
      more.appendChild(btn);
      more.appendChild(this.menu);
      bar.appendChild(this.tabs);
      bar.appendChild(more);
      this.body = document.createElement('div');
      this.body.className = 'html-palette-body';
      host.appendChild(bar);
      host.appendChild(this.body);
      bindDocClose();
    }
    paintTabs(this.tabs, visible, current, onSelect);
    paintMenu(this.menu, catalog, hidden, onToggle);
    return this;
  }
}
