/**
 * Inspecteur droit : propriétés, dimensions, placement, style et données.
 */

import { renderBlockChrome, renderBlockHead, renderStyleTab } from './htmlBlockProps.js?v=html-ed-9';
import { renderBlockConfig } from './htmlBlockConfig.js?v=1';
import { renderBlockAttrs } from './htmlBlockAttrs.js?v=1';
import { renderPageVars } from './htmlPageVarsPanel.js?v=html-ed-6';
import { renderGuidesPanel } from './htmlGuidesPanel.js?v=html-ed-5';
import { renderPlacementPanel } from './htmlPlacementPanel.js?v=2';

export const SIDE_TABS = [
  { id: 'properties', label: 'Propriétés' },
  { id: 'dimensions', label: 'Dimensions' },
  { id: 'placement', label: 'Placement' },
  { id: 'style', label: 'Style' },
  { id: 'data', label: 'Données' }
];

const TAB_KEY = 'gdri-html-editor-inspector-tab';
const LEGACY_TAB = {
  configuration: 'properties',
  attributs: 'style',
  dimension: 'dimensions',
  display: 'placement',
  variables: 'data',
  guides: 'placement',
  magnet: 'placement',
  styles: 'properties'
};

export function sideTabOf(id) {
  const want = String(id || '').trim();
  const mapped = LEGACY_TAB[want] || want;
  return SIDE_TABS.find((item) => item.id === mapped) || SIDE_TABS[0];
}

function storedTab() {
  if (typeof localStorage === 'undefined') return SIDE_TABS[0].id;
  try {
    const own = localStorage.getItem(TAB_KEY);
    if (own) return sideTabOf(own).id;
    const old = JSON.parse(localStorage.getItem('gdri-html-editor-palettes') || 'null');
    return sideTabOf(old && old.right).id;
  } catch (_) {
    return SIDE_TABS[0].id;
  }
}

function storeTab(id) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(TAB_KEY, sideTabOf(id).id);
  } catch (_) { /* ignore */ }
}

export default class HtmlSidePanel {
  constructor({
    onBlockAction,
    onInsertVar,
    onMountCollections,
    onProjectChange,
    onToggleGuideEdit,
    onToggleGuideVisible
  }) {
    this.onBlockAction = onBlockAction;
    this.onInsertVar = onInsertVar;
    this.onMountCollections = onMountCollections;
    this.onProjectChange = onProjectChange;
    this.onToggleGuideEdit = onToggleGuideEdit;
    this.onToggleGuideVisible = onToggleGuideVisible;
    this.tab = storedTab();
    this.selected = null;
    this.varsState = { vars: [], boundKey: '', catalog: [], attached: [] };
    this.pages = [];
    this.project = null;
    this.guideEdit = false;
    this.guideModel = { guides: null, selected: null, onAction: null };
    this.layerState = { view: { solo: '', hidden: {} }, onView: null };
    this.varsHost = null;
  }

  render(container) {
    this.container = container;
    this.paint();
  }

  setTab(id) {
    if (String(id || '') === 'inspector') {
      this.paint();
      return;
    }
    this.tab = sideTabOf(id).id;
    storeTab(this.tab);
    this.paint();
  }

  setMode(id) {
    this.tab = String(id) === 'texte' ? 'data' : 'properties';
    storeTab(this.tab);
    this.paint();
  }

  setSelected(el) {
    this.selected = el || null;
    if (this.showingGuides()) return;
    this.paint();
  }

  setVarsState(next) {
    this.varsState = Object.assign({}, this.varsState, next || {});
    if (this.tab === 'data' && this.varsHost) this.paintVars(this.varsHost);
  }

  setPages(pages) {
    this.pages = pages || [];
    if (this.tab === 'properties') this.paint();
  }

  setProject(project) {
    this.project = project || null;
    if (project && project.pages) this.pages = project.pages;
    if (this.tab === 'properties') this.paint();
  }

  showingGuides() {
    return !!(this.guideEdit || (
      this.tab === 'placement' && this.guideModel && this.guideModel.selected
    ));
  }

  setGuideEdit(on, model) {
    this.guideEdit = !!on;
    if (this.guideEdit) this.tab = 'placement';
    this.guideModel = Object.assign({}, this.guideModel, model || {});
    this.paint();
  }

  setLayerState(next) {
    this.layerState = Object.assign({}, this.layerState, next || {});
    if (this.tab === 'properties' && !this.showingGuides()) this.paint();
  }

  onChange(ev) {
    if (this.onBlockAction) this.onBlockAction(ev);
  }

  paint() {
    if (!this.container) return;
    const tab = sideTabOf(this.tab).id;
    this.container.innerHTML = '';
    this.varsHost = null;
    const shell = document.createElement('div');
    shell.className = 'html-inspector';
    const tabs = document.createElement('div');
    tabs.className = 'html-inspector-tabs';
    tabs.setAttribute('role', 'tablist');
    SIDE_TABS.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'html-inspector-tab' + (item.id === tab ? ' is-active' : '');
      btn.textContent = item.label;
      btn.title = item.label;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', item.id === tab ? 'true' : 'false');
      btn.onclick = () => this.setTab(item.id);
      tabs.appendChild(btn);
    });
    shell.appendChild(tabs);
    const inner = document.createElement('div');
    inner.className = 'html-inspector-body';
    shell.appendChild(inner);
    this.container.appendChild(shell);
    if (this.showingGuides()) {
      const guides = this.guideModel.guides;
      renderGuidesPanel(inner, Object.assign({}, this.guideModel, {
        editing: this.guideEdit,
        visible: !guides || guides.enabled !== false,
        onToggleEdit: this.onToggleGuideEdit,
        onToggleVisible: this.onToggleGuideVisible
      }));
      return;
    }
    if (tab === 'data') {
      this.varsHost = inner;
      this.paintVars(inner);
      return;
    }
    this.paintBlock(inner, tab);
  }

  paintBlock(host, tab) {
    host.innerHTML = '';
    host.className = 'html-block-props';
    const el = this.selected;
    if (!el) {
      const empty = document.createElement('p');
      empty.className = 'html-side-muted';
      empty.textContent = tab === 'properties'
        ? 'Sélectionnez un élément pour modifier ses propriétés.'
        : 'Cliquez un bloc pour ses propriétés.';
      host.appendChild(empty);
      return;
    }
    const onChange = (ev) => this.onChange(ev);
    if (tab === 'properties') {
      renderBlockChrome(host, el, onChange, this.project, (next) => {
        if (this.onProjectChange) this.onProjectChange(next);
      }, this.layerState);
      renderBlockConfig(host, el, this.pages, onChange);
      renderBlockAttrs(host, el, onChange);
      return;
    }
    renderBlockHead(host, el);
    if (tab === 'placement') {
      renderPlacementPanel(host, el, onChange);
      return;
    }
    if (tab === 'dimensions') renderStyleTab(host, el, 'dimension', onChange);
    if (tab === 'style') renderStyleTab(host, el, 'style', onChange);
  }

  paintVars(host) {
    renderPageVars(host, {
      selected: this.selected,
      vars: this.varsState.vars,
      boundKey: this.varsState.boundKey,
      onInsert: (key) => {
        if (this.onInsertVar) this.onInsertVar(key);
      },
      mountCollections: (el) => {
        if (this.onMountCollections) this.onMountCollections(el);
      }
    });
  }
}
