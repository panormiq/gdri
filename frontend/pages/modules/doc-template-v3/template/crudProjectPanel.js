/**
 * Panneau projet CRUD : variante, pages, items (params + suppression réelle).
 */

import {
  CRUD_VARIANTS,
  CRUD_ITEM_KINDS,
  variantOf,
  setVariant,
  addPage,
  removePage,
  renamePage,
  setPageView,
  addItem,
  removeItem,
  renameItem,
  setItemKind,
  setItemPages,
  pagesOfItem,
  productionIdOfKind,
  pageProdIdOf,
  pageIdOfProd,
  siblingByProdId
} from './crudProject.js?v=7';
import { templateIdOf } from '../app/canvasEditor.js';

const PAGE_VIEWS = [
  { id: 'list', label: 'Liste' },
  { id: 'focus', label: 'Fiche' },
  { id: 'create', label: 'Créer' }
];

function btn(label, className, onClick, disabled) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = className;
  el.textContent = label;
  if (disabled) el.disabled = true;
  else el.onclick = onClick;
  return el;
}

function kicker(text) {
  const p = document.createElement('p');
  p.className = 'html-editor-pages-kicker';
  p.textContent = text;
  return p;
}

function textInput(value, onChange) {
  const el = document.createElement('input');
  el.type = 'text';
  el.className = 'crud-inline-input';
  el.value = value || '';
  el.onchange = () => onChange(el.value);
  return el;
}

function selectInput(value, options, onChange) {
  const el = document.createElement('select');
  el.className = 'crud-inline-input';
  options.forEach((opt) => {
    const o = document.createElement('option');
    o.value = opt.id;
    o.textContent = opt.label;
    if (opt.id === value) o.selected = true;
    el.appendChild(o);
  });
  el.onchange = () => onChange(el.value);
  return el;
}

export default class CrudProjectPanel {
  constructor({
    project,
    siblings,
    currentProdId,
    selfId,
    onOpen,
    onChange,
    onInsert
  }) {
    this.project = project;
    this.siblings = siblings || [];
    this.currentProdId = String(currentProdId || '');
    this.selfId = String(selfId || '');
    this.onOpen = onOpen;
    this.onChange = onChange;
    this.onInsert = onInsert;
    this.openItemId = '';
    this.expandedPages = {};
  }

  setProject(project) {
    this.project = project;
    if (this.root) this.paint();
  }

  render(container) {
    this.root = container;
    container.className = 'html-editor-pages crud-project-panel';
    container.setAttribute('aria-label', 'Projet CRUD');
    this.paint();
  }

  emit(next, meta) {
    this.project = next;
    const done = this.onChange ? this.onChange(next, meta) : null;
    this.paint();
    return done;
  }

  openProd(prodId) {
    const found = siblingByProdId(this.siblings, prodId);
    const id = found ? templateIdOf(found) : '';
    if (id && id !== this.selfId && this.onOpen) this.onOpen(id);
  }

  paint() {
    const spec = this.project;
    const variant = variantOf(spec);
    this.root.innerHTML = '';

    this.root.appendChild(kicker('Variante'));
    const hint = document.createElement('p');
    hint.className = 'crud-project-hint';
    hint.textContent = 'Liste : onglets ou cards — une seule à la fois.';
    this.root.appendChild(hint);
    const vars = document.createElement('div');
    vars.className = 'crud-variant-row';
    CRUD_VARIANTS.forEach((v) => {
      const on = v.id === variant.id;
      const b = btn(v.label, 'html-editor-page-btn' + (on ? ' is-active' : ''), async () => {
        if (on) {
          this.openProd(v.productionTemplateId);
          return;
        }
        await this.emit(setVariant(spec, v.id));
        this.openProd(v.productionTemplateId);
      });
      vars.appendChild(b);
    });
    this.root.appendChild(vars);

    this.root.appendChild(kicker('Pages'));
    const pageHint = document.createElement('p');
    pageHint.className = 'crud-project-hint';
    pageHint.textContent = 'Comme une navigation : ouvrez une page. L’arbre des blocs est dans Explorateur.';
    this.root.appendChild(pageHint);
    spec.pages.forEach((page) => this.paintPage(spec, page));
    this.root.appendChild(btn('+ Page', 'crud-add-btn', () => {
      const name = window.prompt('Nom de la page', 'Page');
      if (name == null) return;
      this.emit(addPage(spec, name));
    }));

    this.root.appendChild(kicker('Items'));
    spec.items.forEach((item) => this.paintItem(spec, item));
    const addItems = document.createElement('div');
    addItems.className = 'crud-add-row';
    addItems.appendChild(btn('+ Fiche', 'crud-add-btn', () => {
      const name = window.prompt('Nom de l’item', 'Fiche');
      if (name == null) return;
      this.emit(addItem(spec, 'fiche', name));
    }));
    addItems.appendChild(btn('+ Créer', 'crud-add-btn', () => {
      const name = window.prompt('Nom de l’item', 'Créer');
      if (name == null) return;
      this.emit(addItem(spec, 'creer', name));
    }));
    this.root.appendChild(addItems);
  }

  isPageExpanded(pageId) {
    if (Object.prototype.hasOwnProperty.call(this.expandedPages, pageId)) {
      return !!this.expandedPages[pageId];
    }
    return pageId === pageIdOfProd(this.currentProdId, this.project);
  }

  togglePage(pageId) {
    this.expandedPages[pageId] = !this.isPageExpanded(pageId);
    this.paint();
  }

  paintPage(spec, page) {
    const row = document.createElement('div');
    row.className = 'crud-row';
    const openId = pageProdIdOf(page);
    const expanded = this.isPageExpanded(page.id);
    row.appendChild(btn(expanded ? '▼' : '▶', 'html-outline-chev', () => this.togglePage(page.id)));
    const main = btn(page.label, 'html-editor-page-btn' + (this.isPageActive(page, openId) ? ' is-active' : ''), () => {
      this.openProd(openId);
    });
    row.appendChild(main);
    if (page.id !== 'accueil') {
      row.appendChild(btn('×', 'crud-row-x', () => {
        if (!confirm('Supprimer la page « ' + page.label + ' » ?')) return;
        this.emit(removePage(spec, page.id));
      }));
    }
    this.root.appendChild(row);
    if (!expanded) return;

    const params = document.createElement('div');
    params.className = 'crud-params';
    params.appendChild(textInput(page.label, (value) => this.emit(renamePage(spec, page.id, value))));
    params.appendChild(selectInput(page.view, PAGE_VIEWS, (value) => this.emit(setPageView(spec, page.id, value))));
    this.root.appendChild(params);

    (page.items || []).forEach((itemId) => {
      const it = spec.items.find((x) => x.id === itemId);
      const chip = document.createElement('div');
      chip.className = 'crud-chip';
      const lab = document.createElement('span');
      lab.textContent = it ? it.label : itemId;
      chip.appendChild(lab);
      chip.appendChild(btn('×', 'crud-row-x', () => {
        this.emit(setItemPages(spec, itemId, pagesOfItem(spec, itemId).filter((id) => id !== page.id)));
      }));
      this.root.appendChild(chip);
    });
  }

  paintItem(spec, item) {
    const row = document.createElement('div');
    row.className = 'crud-row';
    const prod = productionIdOfKind(item.kind);
    const open = this.openItemId === item.id;
    const main = btn(item.label, 'html-editor-page-btn' + (this.currentProdId === prod ? ' is-active' : ''), () => {
      this.openItemId = open ? '' : item.id;
      this.paint();
    });
    row.appendChild(main);
    row.appendChild(btn('Ouvrir', 'crud-row-act', () => this.openProd(prod)));
    row.appendChild(btn('×', 'crud-row-x', () => {
      if (!confirm('Supprimer l’item « ' + item.label + ' » ?')) return;
      this.emit(removeItem(spec, item.id), { removedItem: item });
    }));
    this.root.appendChild(row);
    if (!open) return;

    const box = document.createElement('div');
    box.className = 'crud-item-box';
    box.appendChild(textInput(item.label, (value) => this.emit(renameItem(spec, item.id, value))));
    box.appendChild(selectInput(item.kind, CRUD_ITEM_KINDS, (value) => {
      this.emit(setItemKind(spec, item.id, value));
    }));
    const attached = {};
    pagesOfItem(spec, item.id).forEach((id) => { attached[id] = true; });
    spec.pages.forEach((page) => {
      const lab = document.createElement('label');
      lab.className = 'crud-check';
      const boxEl = document.createElement('input');
      boxEl.type = 'checkbox';
      boxEl.checked = !!attached[page.id];
      boxEl.onchange = () => {
        const next = spec.pages.filter((p) => {
          if (p.id === page.id) return boxEl.checked;
          return !!attached[p.id];
        }).map((p) => p.id);
        this.emit(setItemPages(spec, item.id, next));
      };
      const span = document.createElement('span');
      span.textContent = page.label;
      lab.appendChild(boxEl);
      lab.appendChild(span);
      box.appendChild(lab);
    });
    box.appendChild(btn('Insérer dans la page', 'crud-add-btn', () => {
      if (this.onInsert) this.onInsert(item);
    }));
    this.root.appendChild(box);
  }

  isPageActive(page, openId) {
    return pageProdIdOf(page) === String(this.currentProdId || '') && openId === this.currentProdId;
  }
}
