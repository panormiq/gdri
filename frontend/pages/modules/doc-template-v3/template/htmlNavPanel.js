/**
 * Panneau gauche : Explorateur (pages du projet + arbre de la page).
 */

import { explorerAnchor, isOutlineOpen } from './htmlOutline.js?v=html-ed-9';
import { addOutlineRow, markOutlineDrop, renderOutline } from './htmlOutlinePanel.js?v=html-ed-13';
import { activeVariantId, explorerVariants, isListExplorerPage } from './htmlExplorerZone.js?v=4';
import { pageIdOfProd } from './crudProject.js?v=7';

function seedOpen(expanded, key) {
  if (expanded && expanded[key] == null) expanded[key] = true;
}

export default class HtmlNavPanel {
  constructor({ onPickOutline, onPickVariant, onPickPage, onInsert }) {
    this.onPickOutline = onPickOutline;
    this.onPickVariant = onPickVariant;
    this.onPickPage = onPickPage;
    this.onInsert = onInsert;
    this.project = null;
    this.currentProdId = '';
    this.outlineRoot = null;
    this.selected = null;
    this.expandedNodes = { '0': true };
    this.dropPlace = null;
  }

  setProject(project) {
    this.project = project || null;
    this.paint();
  }

  setCurrentProdId(id) {
    this.currentProdId = String(id || '');
    this.paint();
  }

  setOutlineRoot(el) {
    this.outlineRoot = el || null;
    this.paint();
  }

  setSelected(el) {
    this.selected = el || null;
    this.paint();
  }

  setDropPlace(place) {
    this.dropPlace = place || null;
    markOutlineDrop(this.container, this.dropPlace);
  }

  render(container) {
    this.container = container;
    if (container) container.classList.add('html-nav-panel');
    this.paint();
  }

  paint() {
    if (!this.container) return;
    this.container.innerHTML = '';
    this.paintExplorer();
    markOutlineDrop(this.container, this.dropPlace);
    const active = this.container.querySelector('.html-outline-item.is-active');
    if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest' });
  }

  outlineOpts(page) {
    const listExplorer = isListExplorerPage(page);
    const variants = explorerVariants(this.project, page);
    return {
      explorer: true,
      listExplorer,
      variants,
      activeVariant: variants.length ? activeVariantId(this.project) : '',
      onPickVariant: (variant) => {
        if (this.onPickVariant) this.onPickVariant(variant);
      },
      onInsert: this.onInsert
        ? (el, id) => this.onInsert(el, id)
        : null,
      expanded: this.expandedNodes,
      onToggle: (key) => {
        this.expandedNodes[key] = !isOutlineOpen(this.expandedNodes, key);
        this.paint();
      }
    };
  }

  paintExplorer() {
    const pages = this.project && Array.isArray(this.project.pages) ? this.project.pages : [];
    if (!pages.length) {
      renderOutline(this.container, this.outlineRoot, this.selected, (el) => {
        if (this.onPickOutline) this.onPickOutline(el);
      }, Object.assign({}, this.outlineOpts(null), {
        hint: 'Page, puis les blocs, titres, boutons et items.'
      }));
      return;
    }
    const hint = document.createElement('p');
    hint.className = 'html-side-muted';
    hint.textContent = 'Pages du projet. Accueil a les variantes de liste ; les autres pages montrent leur contenu.';
    this.container.appendChild(hint);
    this.container.className = 'html-outline html-nav-panel';
    const currentId = pageIdOfProd(this.currentProdId, this.project);
    const anchor = explorerAnchor(this.outlineRoot, this.selected);
    pages.forEach((page) => this.paintProjectPage(page, currentId, this.outlineOpts(page), anchor));
  }

  paintProjectPage(page, currentId, opts, anchor) {
    const key = 'pg:' + page.id;
    const on = page.id === currentId;
    if (on) seedOpen(this.expandedNodes, key);
    const open = on && isOutlineOpen(this.expandedNodes, key);
    addOutlineRow(this.container, {
      key,
      el: on ? this.outlineRoot : null,
      depth: 0,
      label: page.label || page.id,
      active: on && (!this.selected || anchor === this.outlineRoot),
      extraClass: 'is-page',
      hasKids: on,
      open,
      onToggle: on ? opts.onToggle : null,
      onClick: () => {
        if (this.onPickPage) this.onPickPage(page);
      },
      onDrop: on && this.onInsert
        ? (id) => this.onInsert(this.outlineRoot, id)
        : null
    });
    if (!on || !open) return;
    if (!this.outlineRoot) {
      const empty = document.createElement('p');
      empty.className = 'html-side-muted';
      empty.style.marginLeft = '16px';
      empty.textContent = 'Page vide.';
      this.container.appendChild(empty);
      return;
    }
    renderOutline(this.container, this.outlineRoot, this.selected, (el) => {
      if (this.onPickOutline) this.onPickOutline(el);
    }, Object.assign({}, opts, {
      append: true,
      skipHint: true,
      skipRoot: true,
      keyPrefix: key
    }));
  }
}
