import Page from '../shared/components/page/Page.js';
import { templateApi } from '../shared/api/TemplateApi.js?v=tpl-app-html-1';
import { kindLabel, editorPath } from './templateKinds.js?v=tpl-wys-1';
import FormatTab from '../templateBuilder/components/rightPanel/FormatTab.js';
import { mountHtmlWysiwyg } from './htmlWysiwygEditor.js?v=wys-mail-4';
import { editorSourceHtml, HTML_SLOTS, sampleTextOf } from './htmlWysiwygSlots.js?v=wys-mail-4';
import { templateIdOf } from '../app/canvasEditor.js';
import {
  isCrudProdId, siblingByProdId, projectOfTemplate, replaceNav, isExtraPageProdId,
  addItem, attachItem, detachItem, setVariant, variantOf, pageProdIdOf, pageIdOfProd
} from './crudProject.js?v=7';
import { newPageOf, missingExtraPages, removedExtraSiblings, pageCreatePayload } from './crudPageCreate.js?v=2';
import { isPageInsert, isItemInsert } from './htmlInsert.js?v=html-ed-16';
import HtmlNavPanel from './htmlNavPanel.js?v=html-ed-17';
import HtmlSidePanel from './htmlSidePanel.js?v=html-ed-24';
import { mountHtmlGuides } from './htmlGuidesOverlay.js?v=html-ed-9';
import { applyGuideAction, normalizeGuides, guideLayerId, indexOfGuideId } from './htmlGuides.js?v=html-ed-6';
import { applyViewport, defaultViewportWidths } from './htmlViewport.js?v=html-ed-3';
import { loadAdv2Guides } from './htmlAdv2.js?v=html-ed-1';
import { mountNavInsert } from './htmlNavInsert.js?v=html-ed-16';
import { mountPaletteShell } from './htmlPaletteShell.js?v=9';
import { renderViewPalette } from './htmlViewPalette.js?v=5';
import { pageRootOf } from './htmlWysiwygSelect.js?v=html-ed-14';
import { renderChartePanel } from './htmlChartePanel.js?v=2';
import { applyViewChrome, renderViewBar, viewOf } from './htmlEditorMode.js?v=2';
import {
  charteOfProject, charteOfTemplate, normalizeCharte, setProjectCharte
} from './htmlCharte.js?v=1';
import { pageContractVars, boundSlotOf, applyVarToEl } from './htmlPageVars.js?v=html-ed-3';
import { loadCatalog } from './htmlCatalog.js?v=html-ed-4';
import CollectionsTab from '../templateBuilder/components/rightPanel/CollectionsTab.js?v=coll-meta-4';
import { removeItemNodes, removeBlockEl } from './crudCanvas.js?v=7';
import { renderPlaceMenu } from './htmlPlaceMenu.js?v=1';
import { placeOnPage } from './htmlPlace.js?v=1';
import { canRemoveBlock, moveLockOf } from './htmlLayoutLock.js?v=3';
import { isPageEl } from './htmlBlockStyle.js?v=html-ed-4';
import {
  applyLayerView, layersOfDoc, layerIdOf, normalizeLayerView, snapGuideLists, toggleHidden
} from './htmlLayer.js?v=2';
import { renderMagnetPalette } from './htmlMagnetPalette.js?v=3';
import {
  detachMagnet, ensureElId, followFromOrigin, magnetNeedsEl, normalizeMagnets,
  PAGE_EL, placeMagnet, pruneMagnets, relativeRect, targetOf
} from './htmlMagnet.js?v=2';

function loadCss() {
  if (document.getElementById('html-editor-css')) return;
  const link = document.createElement('link');
  link.id = 'html-editor-css';
  link.rel = 'stylesheet';
  const base = window.BASE_URL || '/';
  link.href = base + 'pages/modules/doc-template-v3/template/htmlEditor.css?v=48';
  document.head.appendChild(link);
}

export default class TemplateHtmlPage extends Page {
  constructor(router, templateId) {
    super(router);
    this.templateId = templateId;
    this.template = null;
    this.wys = null;
    this.formatTab = null;
    this.side = null;
    this.guidesApi = null;
    this.guidesHost = null;
    this.guides = normalizeGuides(null);
    this.layerView = normalizeLayerView(null);
    this.magnets = normalizeMagnets(null);
    this.magnetTarget = 'div';
    this.dragOriginGuides = null;
    this.viewport = 'desktop';
    this.viewportWidths = defaultViewportWidths();
    this.viewportHeights = {};
    this.project = null;
    this.siblings = [];
    this.palettes = null;
    this.layout = null;
    this.bodies = null;
    this.topPanes = null;
    this.placeHost = null;
    this.isCrud = false;
    this.prod = null;
    this.collectionsTab = null;
    this.charte = null;
    this.charteSaveTimer = 0;
    this.view = 'canevas';
    this.charteHost = null;
    this.viewBar = null;
  }

  async render(container) {
    loadCss();
    container.innerHTML = '';
    const res = await templateApi.getById(this.templateId);
    if (!res.success || !res.data) {
      container.innerHTML = '<p style="padding:2rem;text-align:center;">Template introuvable.</p>';
      return;
    }
    this.template = res.data;
    this.template.kind = 'html';
    this.guides = normalizeGuides(this.template.generalStyles && this.template.generalStyles.htmlGuides);
    this.layerView = normalizeLayerView(this.template.generalStyles && this.template.generalStyles.htmlLayerView);
    this.magnets = normalizeMagnets(this.template.generalStyles && this.template.generalStyles.htmlMagnets);
    this.magnetTarget = targetOf(this.template.generalStyles && this.template.generalStyles.htmlMagnetTarget).id;

    const wrap = document.createElement('div');
    wrap.className = 'html-editor';
    this.wrap = wrap;

    const header = document.createElement('div');
    header.className = 'html-editor-head';
    const back = document.createElement('button');
    back.type = 'button';
    back.textContent = '← Templates';
    back.onclick = () => this.navigate('/templates');
    const badge = document.createElement('span');
    badge.className = 'html-editor-badge';
    badge.textContent = kindLabel('html') + (isCrudProdId(this.template.productionTemplateId) ? ' · projet' : ' · app');
    const title = document.createElement('input');
    title.type = 'text';
    title.value = this.template.name || 'Page HTML';
    title.oninput = () => {
      this.template.name = title.value;
    };
    const save = document.createElement('button');
    save.type = 'button';
    save.textContent = 'Enregistrer';
    save.onclick = () => this.save();
    header.appendChild(back);
    header.appendChild(badge);
    header.appendChild(title);
    header.appendChild(save);

    const formatHost = document.createElement('div');
    formatHost.className = 'html-editor-format';
    this.formatHost = formatHost;
    const body = document.createElement('div');
    body.className = 'html-editor-body';
    const nav = document.createElement('aside');
    nav.className = 'html-editor-nav';
    nav.setAttribute('aria-label', 'Palettes gauche');
    const center = document.createElement('div');
    center.className = 'html-editor-center';
    const side = document.createElement('div');
    side.className = 'html-editor-side';
    body.appendChild(nav);
    body.appendChild(center);
    body.appendChild(side);
    wrap.appendChild(header);
    const viewBar = document.createElement('div');
    this.viewBar = viewBar;
    wrap.appendChild(viewBar);
    wrap.appendChild(formatHost);
    wrap.appendChild(body);
    const charteHost = document.createElement('div');
    charteHost.className = 'html-editor-charte';
    charteHost.hidden = true;
    this.charteHost = charteHost;
    wrap.appendChild(charteHost);
    container.appendChild(wrap);
    wrap.addEventListener('dragend', () => this.onDropHover(null));

    await loadAdv2Guides();
    const catalog = await loadCatalog(this.template);
    this.prod = catalog.prod;
    const source = editorSourceHtml(this.template.content || '', catalog.html);
    await this.prepareMailImages(source);
    this.wys = await mountHtmlWysiwyg(center, source, {
      onSelect: (el) => this.onSelect(el),
      getGuides: () => snapGuideLists(this.guides, this.layerView),
      onLayerAct: (ev) => this.onLayerAct(ev),
      onDrag: (el, info) => this.onBlockDrag(el, info),
      onRemove: () => this.removeSelected(false),
      onEditEnd: () => this.persistCanvas(),
      onDropInsert: () => this.afterInsert(),
      onDropHover: (place) => this.onDropHover(place),
      slotInner: this.template.generalStyles && this.template.generalStyles.htmlSlotInner,
      themeCss: '',
      onReady: () => this.onCanvasReady()
    });

    this.guidesApi = mountHtmlGuides(
      this.wys.wrap,
      this.wys.iframe,
      () => this.guides,
      (next, opts) => this.setGuides(next, opts),
      () => this.refreshGuidesPanel(),
      () => this.layerView
    );
    this.guidesApi.refresh();
    this.setViewport(this.viewport);
    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Delete' && ev.key !== 'Backspace') return;
      const tag = ev.target && ev.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (ev.target && ev.target.isContentEditable)) return;
      if (this.guidesApi && this.guidesApi.isEdit()) {
        this.guidesApi.deleteSelected();
        return;
      }
      if (ev.key === 'Delete') this.removeSelected(false);
    });

    this.isCrud = isCrudProdId(this.template.productionTemplateId);
    if (this.isCrud) {
      const all = await templateApi.getAll();
      this.siblings = all.success ? all.data : [];
      const shell = siblingByProdId(this.siblings, 'page-layout');
      this.project = projectOfTemplate(shell || this.template);
    }
    this.navPanel = new HtmlNavPanel({
      onPickOutline: (el) => this.pickFromTree(el),
      onPickVariant: (variant) => this.pickVariant(variant),
      onPickPage: (page) => {
        this.pickPage(page).catch((err) => {
          alert((err && err.message) || 'Ouverture de page impossible');
        });
      },
      onInsert: (el, id) => this.insertPiece(id, { host: el })
    });
    if (this.project) this.navPanel.setProject(this.project);
    this.navPanel.setCurrentProdId(String(this.template.productionTemplateId || ''));

    this.charte = this.project ? charteOfProject(this.project) : charteOfTemplate(this.template);
    if (this.project) this.project = setProjectCharte(this.project, this.charte);

    this.side = new HtmlSidePanel({
      onBlockAction: (ev) => this.onBlockAction(ev),
      onInsertVar: (key) => this.insertVar(key),
      onMountCollections: (el) => this.mountCollectionsTab(el),
      onProjectChange: (next) => this.persistProject(next),
      onToggleGuideEdit: () => this.toggleGuideEdit(),
      onToggleGuideVisible: () => this.toggleGuideVisible()
    });
    if (this.project) this.side.setProject(this.project);
    else this.side.setPages(this.project && this.project.pages);
    this.side.setLayerState({ view: this.layerView, onView: (next) => this.setLayerView(next) });
    this.palettes = mountPaletteShell({
      ribbon: formatHost,
      nav,
      side,
      crud: this.isCrud,
      onChange: (layout, bodies) => this.paintPalettes(layout, bodies)
    });
    this.setView('canevas');
    this.onCanvasReady();
  }

  paintPalettes(layout, bodies) {
    this.layout = layout;
    this.bodies = bodies;
    this.paintTop(layout && layout.top, bodies && bodies.top);
    this.paintLeft(layout && layout.left, bodies && bodies.left);
    this.paintRight(layout && layout.right, bodies && bodies.right);
  }

  guideUiModel() {
    const selected = this.guidesApi && this.guidesApi.selected();
    return {
      guides: this.guides,
      selected,
      editing: !!(this.guidesApi && this.guidesApi.isEdit()),
      visible: this.guides.enabled !== false,
      layers: layersOfDoc(this.canvasDoc()),
      guideLayer: selected ? guideLayerId(this.guides, selected.axis, selected.index) : '',
      view: this.layerView,
      onLayerView: (next) => this.setLayerView(next),
      onToggleHidden: (id) => this.setLayerView(toggleHidden(this.layerView, id)),
      onAction: (ev) => this.onGuideAction(ev),
      onToggleEdit: () => this.toggleGuideEdit(),
      onToggleVisible: () => this.toggleGuideVisible()
    };
  }

  ensureTopPanes(host) {
    if (this.topHost === host && this.topPanes && this.topWraps) return;
    this.topHost = host;
    this.topPanes = {};
    this.topWraps = {};
    this.formatTab = null;
    this.guidesHost = null;
    this.viewMagnetHost = null;
    this.placeHost = null;
    host.innerHTML = '';
    ['format', 'elements', 'view'].forEach((id) => {
      const wrap = document.createElement('div');
      wrap.className = 'html-palette-pane';
      wrap.hidden = true;
      const inner = document.createElement('div');
      wrap.appendChild(inner);
      host.appendChild(wrap);
      this.topWraps[id] = wrap;
      this.topPanes[id] = inner;
      if (id === 'format') {
        inner.classList.add('html-format-with-place');
        const tabHost = document.createElement('div');
        const placeHost = document.createElement('div');
        inner.appendChild(tabHost);
        inner.appendChild(placeHost);
        this.topPanes.format = tabHost;
        this.placeHost = placeHost;
      }
    });
  }

  paintTop(id, host) {
    if (!host) return;
    this.ensureTopPanes(host);
    Object.keys(this.topWraps).forEach((key) => {
      this.topWraps[key].hidden = key !== id;
    });
    if (id === 'format') {
      if (!this.formatTab) {
        this.formatTab = new FormatTab({
          template: this.template,
          onFormat: (command, value) => {
            if (this.wys) this.wys.applyFormat(command, value);
          }
        });
        this.formatTab.render(this.topPanes.format);
      }
      this.refreshPlaceMenu();
    }
    if (id === 'elements') {
      mountNavInsert(this.topPanes.elements, (piece) => this.insertPiece(piece), this.isCrud, { strip: true });
    }
    if (id === 'view') {
      const refs = renderViewPalette(this.topPanes.view, Object.assign({
        viewport: this.viewport,
        widths: this.viewportWidths,
        heights: this.viewportHeights,
        onPick: (vp) => this.setViewport(vp),
        onWidth: (px) => this.setViewportWidth(px),
        onHeight: (px) => this.setViewportHeight(px)
      }, this.guideUiModel()));
      this.guidesHost = refs.guidesHost;
      this.viewMagnetHost = refs.magnetHost;
      this.viewportHost = refs.viewportHost;
      this.guideHeadBtn = refs.guideHeadBtn;
      this.hideGuideBtn = refs.hideGuideBtn;
      this.refreshMagnetPalette();
    }
  }

  paintLeft(id, host) {
    if (!host || !this.navPanel) return;
    if (!id) {
      host.innerHTML = '';
      return;
    }
    this.navPanel.render(host);
  }

  paintRight(id, host) {
    if (!host) return;
    if (!id) {
      host.innerHTML = '';
      return;
    }
    if (id === 'magnet') {
      if (this.side) this.side.container = null;
      this.refreshMagnetPalette();
      return;
    }
    if (!this.side) return;
    this.side.container = host;
    this.side.setTab(id);
    this.side.setGuideEdit(!!(this.guidesApi && this.guidesApi.isEdit()), this.guideUiModel());
    this.side.setLayerState({ view: this.layerView, onView: (next) => this.setLayerView(next) });
  }

  async prepareMailImages(source) {
    if (!/\{\{\s*(logo|photo)\s*\}\}/.test(String(source || ''))) return;
    const base = String(window.API_BASE_URL || '').replace(/\/$/, '');
    if (!base) return;
    try {
      const res = await fetch(base + '/prospect/modele', { credentials: 'include' });
      if (!res.ok) return;
      const raw = await res.json();
      const html = raw && raw.data && raw.data.html;
      if (!html) return;
      const found = new DOMParser().parseFromString(html, 'text/html');
      const imgs = Array.from(found.querySelectorAll('img'))
        .map((img) => img.getAttribute('src') || '')
        .filter(Boolean);
      const images = {};
      if (imgs.length >= 2) {
        images.logo = imgs[0];
        images.photo = imgs[1];
      } else if (imgs.length === 1) {
        images.photo = imgs[0];
      }
      window.__PROSPECT_MAIL_IMAGES = images;
    } catch (error) {
      console.error('Images du modèle prospect', error);
    }
  }

  onCanvasReady() {
    if (this.guidesApi) this.guidesApi.refresh();
    applyLayerView(this.canvasDoc(), this.layerView);
    const doc = this.wys && this.wys.iframe && this.wys.iframe.contentDocument;
    const sel = this.wys && this.wys.selection && this.wys.selection();
    if (sel && doc) sel.select(pageRootOf(doc.body));
    this.refreshOutline();
    this.refreshVars();
    this.applyChartePreview();
  }

  insertPiece(id, extra) {
    const opts = extra && extra.id ? { itemId: extra.id } : extra;
    if (isPageInsert(id)) {
      this.addProjectPage((opts && opts.label) || '').catch((err) => {
        alert((err && err.message) || 'Création de page impossible');
      });
      return;
    }
    if (isItemInsert(id) && this.project) {
      this.addProjectItem(opts).catch((err) => {
        alert((err && err.message) || 'Création d’item impossible');
      });
      return;
    }
    this.placePiece(id, opts);
  }

  placePiece(id, opts) {
    if (this.wys) this.wys.insertPiece(id, opts);
    this.afterInsert();
  }

  afterInsert() {
    applyLayerView(this.canvasDoc(), this.layerView);
    this.refreshOutline();
    this.persistCanvas();
  }

  onDropHover(place) {
    if (this.navPanel) this.navPanel.setDropPlace(place || null);
  }

  async addProjectPage(label) {
    if (!this.project) return;
    const typed = String(label || '').trim();
    const name = typed || window.prompt('Nom de la page', 'Page');
    if (name == null) return;
    const out = newPageOf(this.project, String(name).trim() || 'Page');
    await this.persistProject(out.project);
    this.pickPage(out.page);
  }

  async addProjectItem(opts) {
    if (!this.project) return;
    const typed = opts && opts.label ? String(opts.label).trim() : '';
    const name = typed || window.prompt('Nom de l’item', 'Item');
    if (name == null) return;
    let next = addItem(this.project, 'fiche', name || 'Item');
    const created = next.items[next.items.length - 1];
    const pageId = pageIdOfProd(this.template.productionTemplateId, this.project);
    next = attachItem(next, pageId, created.id);
    await this.persistProject(next);
    this.placePiece('item', Object.assign({}, opts || {}, { itemId: created.id }));
  }

  pickFromTree(el) {
    const sel = this.wys && this.wys.selection && this.wys.selection();
    if (sel) sel.select(el);
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  async pickVariant(variant) {
    if (!this.project || !variant) return;
    const pageId = pageIdOfProd(this.template.productionTemplateId, this.project);
    if (pageId !== 'accueil') return;
    const current = variantOf(this.project);
    if (variant.id !== current.id) {
      await this.persistProject(setVariant(this.project, variant.id));
    }
    const found = siblingByProdId(this.siblings, variant.productionTemplateId);
    const id = found ? templateIdOf(found) : '';
    const selfId = String(this.templateId || templateIdOf(this.template));
    if (id && id !== selfId) {
      this.navigate(editorPath('html', id));
      return;
    }
    this.pickFromTree(this.iframeRoot());
  }

  async pickPage(page) {
    if (!page) return;
    const prodId = pageProdIdOf(page);
    let found = siblingByProdId(this.siblings, prodId);
    if (!found && isExtraPageProdId(prodId) && this.project) {
      const shell = siblingByProdId(this.siblings, 'page-layout') || this.template;
      const html = (shell === this.template && this.wys)
        ? this.wys.getTemplateHtml()
        : ((shell && shell.content) || '');
      await this.syncExtraPageTemplates(this.project, html);
      found = siblingByProdId(this.siblings, prodId);
    }
    const id = found ? templateIdOf(found) : '';
    const selfId = String(this.templateId || templateIdOf(this.template));
    if (id && id !== selfId) {
      this.navigate(editorPath('html', id));
      return;
    }
    if (!id && isExtraPageProdId(prodId)) return;
    this.pickFromTree(this.iframeRoot());
  }

  iframeRoot() {
    const doc = this.wys && this.wys.iframe && this.wys.iframe.contentDocument;
    return doc ? pageRootOf(doc.body) : null;
  }

  refreshOutline() {
    if (this.navPanel) this.navPanel.setOutlineRoot(this.iframeRoot());
  }

  refreshVars() {
    if (!this.side || this._refreshingVars) return;
    this._refreshingVars = true;
    try {
      const html = this.wys ? this.wys.getTemplateHtml() : (this.template.content || '');
      this.side.setVarsState({
        vars: pageContractVars({
          prod: this.prod,
          html,
          collections: (this.collectionsTab && this.collectionsTab.attachedCollections) || []
        }),
        boundKey: boundSlotOf(this.side.selected)
      });
    } finally {
      this._refreshingVars = false;
    }
  }

  insertVar(key) {
    const sel = this.wys && this.wys.selection && this.wys.selection();
    const el = sel && sel.current && sel.current();
    const sample = sampleTextOf(key);
    const how = applyVarToEl(el, key, sample);
    if (how === 'insert' && this.wys) this.wys.insertVariable(key, HTML_SLOTS[key] || /\.items$/.test(key) ? '' : sample);
    this.refreshVars();
    this.refreshOutline();
  }

  mountCollectionsTab(host) {
    if (!host || !this.template) return;
    if (!this.collectionsTab) {
      this.collectionsTab = new CollectionsTab({
        template: this.template,
        skipVirtual: true,
        onFieldDrop: (path) => this.insertVar(path),
        onAttachedChange: () => this.refreshVars(),
        onTemplateChange: (changes) => {
          Object.assign(this.template, changes || {});
          this.refreshVars();
        }
      });
    } else {
      this.collectionsTab.template = this.template;
    }
    if (this.collectionsTab.container === host && host.querySelector('.collections-list')) return;
    this.collectionsTab.render(host);
  }

  canvasDoc() {
    return this.wys && this.wys.iframe && this.wys.iframe.contentDocument;
  }

  removeCanvasItem(item) {
    const doc = this.canvasDoc();
    if (!doc || !item) return;
    removeItemNodes(doc, item.id, item.kind);
    this.refreshOutline();
  }

  currentStyles(extra) {
    const slotInner = this.wys && this.wys.getSlotInners ? this.wys.getSlotInners() : null;
    const generalStyles = Object.assign({}, this.template.generalStyles || {}, {
      htmlGuides: this.guides,
      htmlLayerView: this.layerView,
      htmlMagnets: this.magnets,
      htmlMagnetTarget: this.magnetTarget
    }, extra || {});
    if (this.project) generalStyles.crudProject = this.project;
    if (this.charte) generalStyles.htmlCharte = this.charte;
    if (slotInner) generalStyles.htmlSlotInner = slotInner;
    return generalStyles;
  }

  async persistProject(next, meta) {
    this.project = next;
    if (this.navPanel) this.navPanel.setProject(next);
    if (this.side) this.side.setProject(next);
    if (meta && meta.removedItem) this.removeCanvasItem(meta.removedItem);
    const selfId = String(this.templateId || templateIdOf(this.template));
    let shell = siblingByProdId(this.siblings, 'page-layout');
    if (!shell && String(this.template.productionTemplateId || '') === 'page-layout') {
      shell = this.template;
    }
    if (shell && templateIdOf(shell) === selfId) shell = this.template;
    const currentGs = this.currentStyles();
    this.template.generalStyles = currentGs;
    if (!shell) return;
    const generalStyles = shell === this.template
      ? currentGs
      : Object.assign({}, shell.generalStyles || {}, { crudProject: next });
    const content = shell === this.template && this.wys
      ? this.wys.getTemplateHtml()
      : replaceNav(shell.content || '', next, 'accueil');
    const res = await templateApi.update(templateIdOf(shell), {
      name: shell.name,
      kind: 'html',
      content,
      productionTemplateId: String(shell.productionTemplateId || 'page-layout'),
      generalStyles
    });
    if (res.success) {
      shell.generalStyles = generalStyles;
      shell.content = content;
    }
    if (shell !== this.template && this.wys) {
      await templateApi.update(selfId, {
        name: this.template.name,
        kind: 'html',
        content: this.wys.getTemplateHtml(),
        productionTemplateId: this.template.productionTemplateId || '',
        generalStyles: currentGs
      });
    }
    await this.syncExtraPageTemplates(next, content);
  }

  async syncExtraPageTemplates(project, shellHtml) {
    const missing = missingExtraPages(project, this.siblings);
    for (let i = 0; i < missing.length; i += 1) {
      const res = await templateApi.create(pageCreatePayload(missing[i], project, shellHtml));
      if (!res.success || !res.data) {
        throw new Error(res.error || 'Création de page impossible');
      }
      this.siblings = (this.siblings || []).concat([res.data]);
    }
    const stale = removedExtraSiblings(project, this.siblings);
    if (!stale.length) return;
    const gone = {};
    for (let j = 0; j < stale.length; j += 1) {
      const id = templateIdOf(stale[j]);
      if (id) {
        gone[id] = true;
        await templateApi.delete(id);
      }
    }
    this.siblings = (this.siblings || []).filter((t) => !gone[templateIdOf(t)]);
    const selfId = String(this.templateId || templateIdOf(this.template));
    if (!gone[selfId]) return;
    const home = siblingByProdId(this.siblings, 'page-layout');
    const homeId = templateIdOf(home);
    if (homeId) this.navigate(editorPath('html', homeId));
  }

  applyChartePreview() {
    if (this.wys && this.wys.applyTheme && this.charte) this.wys.applyTheme(this.charte.theme);
  }

  setView(id) {
    this.view = viewOf(id).id;
    applyViewChrome({
      wrap: this.wrap,
      format: this.formatHost,
      body: this.wrap && this.wrap.querySelector('.html-editor-body'),
      charte: this.charteHost
    }, this.view);
    renderViewBar(this.viewBar, this.view, (next) => this.setView(next));
    if (this.view === 'charte') this.paintCharte();
  }

  paintCharte() {
    if (!this.charteHost) return;
    renderChartePanel(this.charteHost, this.charte, {
      onChange: (next, extra) => this.onCharteChange(next, extra)
    });
  }

  onCharteChange(next, extra) {
    const opts = extra || {};
    this.charte = normalizeCharte(next);
    if (this.project) this.project = setProjectCharte(this.project, this.charte);
    this.applyChartePreview();
    if (opts.paint) this.paintCharte();
    this.schedulePersistCharte(opts.persist !== false);
  }

  schedulePersistCharte(on) {
    if (!on) return;
    if (this.charteSaveTimer) clearTimeout(this.charteSaveTimer);
    this.charteSaveTimer = setTimeout(() => {
      this.charteSaveTimer = 0;
      this.persistCharte();
    }, 400);
  }

  persistCharte() {
    if (this.project) return this.persistProject(this.project);
    return this.persistCanvas();
  }

  async persistCanvas() {
    if (!this.wys || !this.template) return;
    const generalStyles = this.currentStyles();
    this.template.generalStyles = generalStyles;
    await templateApi.update(this.templateId, {
      name: this.template.name,
      kind: 'html',
      content: this.wys.getTemplateHtml(),
      productionTemplateId: this.template.productionTemplateId || '',
      generalStyles
    });
  }

  selectedBlock() {
    const sel = this.wys && this.wys.selection && this.wys.selection();
    return sel && sel.current ? sel.current() : null;
  }

  selectedPage() {
    const el = this.selectedBlock();
    const doc = el && el.ownerDocument;
    return pageRootOf(doc && doc.body);
  }

  canPlaceSelected() {
    const el = this.selectedBlock();
    const page = this.selectedPage();
    if (!el || el === page || isPageEl(el)) return false;
    return !moveLockOf(el).locked;
  }

  refreshPlaceMenu() {
    if (!this.placeHost) return;
    renderPlaceMenu(this.placeHost, {
      enabled: this.canPlaceSelected(),
      onPlace: (where) => this.placeSelected(where)
    });
  }

  placeSelected(where) {
    const el = this.selectedBlock();
    if (!this.canPlaceSelected()) return;
    if (!placeOnPage(el, where, this.selectedPage())) return;
    this.persistCanvas();
  }

  magnetElLabel(el) {
    if (!el || isPageEl(el) || el === this.iframeRoot()) return '';
    const tag = String(el.tagName || '').toLowerCase();
    const text = String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 22);
    return text ? tag + ' « ' + text + ' »' : tag;
  }

  refreshMagnetPalette() {
    const hosts = [];
    if (this.viewMagnetHost) hosts.push({ el: this.viewMagnetHost, side: false });
    if (this.layout && this.layout.right === 'magnet' && this.bodies && this.bodies.right) {
      hosts.push({ el: this.bodies.right, side: true });
    }
    if (!hosts.length) return;
    const el = this.selectedBlock();
    const sel = this.guidesApi && this.guidesApi.selected();
    const doc = this.canvasDoc();
    const labels = {};
    if (doc && doc.querySelectorAll) {
      doc.querySelectorAll('[data-wys-el]').forEach((node) => {
        const id = node.getAttribute('data-wys-el');
        if (id) labels[id] = this.magnetElLabel(node) || id;
      });
    }
    const opts = {
      elLabel: this.magnetElLabel(el),
      target: this.magnetTarget,
      guideAxis: sel ? sel.axis : '',
      magnets: this.magnets.map((row) => Object.assign({}, row, {
        elLabel: row.elId === PAGE_EL ? 'Page' : (labels[row.elId] || row.elId)
      })),
      onTarget: (id) => {
        this.magnetTarget = targetOf(id).id;
        if (!this.template.generalStyles) this.template.generalStyles = {};
        this.template.generalStyles.htmlMagnetTarget = this.magnetTarget;
        this.refreshMagnetPalette();
      },
      onAttach: (point) => this.attachMagnetPoint(point),
      onDetach: (id) => {
        this.magnets = detachMagnet(this.magnets, id);
        if (!this.template.generalStyles) this.template.generalStyles = {};
        this.template.generalStyles.htmlMagnets = this.magnets;
        this.refreshMagnetPalette();
      }
    };
    hosts.forEach((item) => renderMagnetPalette(item.el, Object.assign({}, opts, { side: item.side })));
  }

  attachMagnetPoint(pointId) {
    const target = targetOf(this.magnetTarget).id;
    const el = this.selectedBlock();
    if (magnetNeedsEl(target) && !this.magnetElLabel(el)) return;
    const page = this.selectedPage();
    const size = this.guidesApi ? this.guidesApi.size() : { w: 0, h: 0 };
    const usePage = target === 'page' || !this.magnetElLabel(el);
    const rect = usePage
      ? { left: 0, top: 0, width: Number(size.w) || 0, height: Number(size.h) || 0 }
      : relativeRect(el, page);
    const out = placeMagnet(this.guides, this.magnets, {
      target,
      point: pointId,
      rect,
      elId: usePage ? PAGE_EL : ensureElId(el),
      pageSize: size,
      layerId: this.currentLayerId(),
      selected: this.guidesApi && this.guidesApi.selected()
    });
    this.magnets = out.magnets;
    this.setGuides(out.guides);
    const found = indexOfGuideId(this.guides, out.guideId);
    if (found && this.guidesApi) {
      this.guidesApi.setSelected(found);
      this.guidesApi.refresh();
    }
  }

  onBlockDrag(el, info) {
    if (!el || !info) return;
    if (info.live && !this.dragOriginGuides) this.dragOriginGuides = normalizeGuides(this.guides);
    const elId = el.getAttribute && el.getAttribute('data-wys-el');
    if (!elId || !this.magnets.length) {
      if (!info.live) this.dragOriginGuides = null;
      return;
    }
    const origin = this.dragOriginGuides || this.guides;
    const size = this.guidesApi ? this.guidesApi.size() : { w: 0, h: 0 };
    const next = followFromOrigin(origin, this.magnets, elId, info.dx, info.dy, size);
    this.setGuides(next, { quiet: !!info.live, paint: true });
    if (!info.live) this.dragOriginGuides = null;
  }

  onSelect(el) {
    if (this.side) this.side.setSelected(el);
    if (this.navPanel) this.navPanel.setSelected(el);
    this.refreshVars();
    this.refreshPlaceMenu();
    this.refreshMagnetPalette();
  }

  onBlockAction(ev) {
    const sel = this.wys && this.wys.selection && this.wys.selection();
    if (!sel) return;
    if (ev.action === 'style' || ev.action === 'link' || ev.action === 'config') {
      this.persistCanvas();
      return;
    }
    if (ev.action === 'retag') {
      if (ev.el) {
        sel.select(ev.el);
        if (this.side) this.side.setSelected(ev.el);
      }
      this.refreshOutline();
      this.persistCanvas();
      return;
    }
    if (ev.action === 'layer-name') {
      this.refreshOutline();
      this.persistCanvas();
      return;
    }
    if (ev.action === 'layer-hide') {
      this.setLayerView(toggleHidden(this.layerView, ev.id));
      return;
    }
    if (ev.action === 'place') {
      this.placeSelected(ev.where);
      return;
    }
    if (ev.action === 'parent') sel.parent();
    if (ev.action === 'clear') sel.select(this.iframeRoot());
    if (ev.action === 'remove') this.removeSelected(true);
  }

  projectItemOf(itemId) {
    const id = String(itemId || '');
    if (!id || !this.project || !Array.isArray(this.project.items)) return null;
    return this.project.items.find((it) => it.id === id) || null;
  }

  removeSelected(ask) {
    const sel = this.wys && this.wys.selection && this.wys.selection();
    const el = sel && sel.current && sel.current();
    const doc = this.canvasDoc();
    if (!el || !el.parentNode) return;
    if (sel && sel.editing && sel.editing()) return;
    if (el === this.iframeRoot() || !canRemoveBlock(el, doc && doc.body)) return;
    if (ask && !confirm('Retirer cet élément de la page ?')) return;
    const removed = removeBlockEl(el);
    if (removed && removed.itemId && this.projectItemOf(removed.itemId)) {
      const pageId = pageIdOfProd(this.template.productionTemplateId, this.project);
      this.persistProject(detachItem(this.project, pageId, removed.itemId));
    } else {
      this.persistCanvas();
    }
    if (sel) sel.select(this.iframeRoot());
    this.refreshOutline();
  }

  toggleGuideEdit() {
    if (!this.guidesApi) return;
    const next = !this.guidesApi.isEdit();
    this.guidesApi.setEdit(next);
    if (next && this.palettes) this.palettes.setActive('right', 'guides');
    else if (this.palettes) this.palettes.refresh();
  }

  toggleGuideVisible() {
    const show = this.guides.enabled === false;
    if (!show && this.guidesApi) this.guidesApi.setEdit(false);
    this.setGuides(Object.assign({}, this.guides, { enabled: show }));
  }

  refreshGuidesPanel() {
    if (this.layout && this.layout.top === 'view' && this.bodies) this.paintTop('view', this.bodies.top);
    if (!this.side) return;
    const model = this.guideUiModel();
    this.side.setGuideEdit(!!model.editing, model);
    if (this.palettes && (model.editing || model.selected) && this.layout && this.layout.right !== 'guides') {
      this.palettes.setActive('right', 'guides');
    }
  }

  onGuideAction(ev) {
    if (!this.guidesApi || !ev) return;
    if (ev.type === 'select') {
      this.guidesApi.setSelected({ axis: ev.axis, index: ev.index });
      this.guidesApi.refresh();
      this.refreshGuidesPanel();
      return;
    }
    const act = ev.type === 'add' && !ev.layer
      ? Object.assign({}, ev, { layer: this.currentLayerId() })
      : ev;
    const out = applyGuideAction(this.guides, act, this.guidesApi.size());
    this.guidesApi.setSelected(out.selected);
    this.setGuides(out.guides);
  }

  currentLayerId() {
    if (this.layerView && this.layerView.solo) return this.layerView.solo;
    return layerIdOf(this.selectedBlock());
  }

  setLayerView(next) {
    this.layerView = normalizeLayerView(next);
    applyLayerView(this.canvasDoc(), this.layerView);
    if (this.guidesApi) this.guidesApi.refresh();
    this.refreshGuidesPanel();
    if (this.side) this.side.setLayerState({ view: this.layerView, onView: (v) => this.setLayerView(v) });
  }

  onLayerAct(ev) {
    if (!ev) return;
    if (ev.type === 'solo') {
      this.setLayerView({
        solo: this.layerView.solo === ev.id ? '' : ev.id,
        hidden: this.layerView.hidden
      });
      return;
    }
    if (ev.type === 'hide') this.setLayerView(toggleHidden(this.layerView, ev.id));
    if (ev.type === 'all') this.setLayerView({ solo: '', hidden: this.layerView.hidden });
  }

  setViewport(id) {
    this.viewport = applyViewport(this.wys && this.wys.wrap, id, this.viewportWidths, this.viewportHeights);
    if (this.layout && this.layout.top === 'view' && this.bodies) this.paintTop('view', this.bodies.top);
    if (this.guidesApi) this.guidesApi.refresh();
  }

  setViewportWidth(px) {
    const id = this.viewport || 'desktop';
    this.viewportWidths = Object.assign({}, this.viewportWidths, { [id]: px });
    applyViewport(this.wys && this.wys.wrap, id, this.viewportWidths, this.viewportHeights);
    if (this.layout && this.layout.top === 'view' && this.bodies) this.paintTop('view', this.bodies.top);
    if (this.guidesApi) this.guidesApi.refresh();
  }

  setViewportHeight(px) {
    const id = this.viewport || 'desktop';
    this.viewportHeights = Object.assign({}, this.viewportHeights, { [id]: px });
    applyViewport(this.wys && this.wys.wrap, id, this.viewportWidths, this.viewportHeights);
    if (this.layout && this.layout.top === 'view' && this.bodies) this.paintTop('view', this.bodies.top);
    if (this.guidesApi) this.guidesApi.refresh();
  }

  setGuides(next, opts) {
    this.guides = normalizeGuides(next);
    this.magnets = pruneMagnets(this.magnets, this.guides);
    if (!this.template.generalStyles) this.template.generalStyles = {};
    this.template.generalStyles.htmlGuides = this.guides;
    this.template.generalStyles.htmlMagnets = this.magnets;
    if (opts && opts.quiet) {
      if (opts.paint && this.guidesApi && this.guidesApi.syncLines) this.guidesApi.syncLines();
      return;
    }
    if (this.guidesApi) this.guidesApi.refresh();
    this.refreshGuidesPanel();
    if (this.layout && this.layout.top === 'view' && this.bodies) this.paintTop('view', this.bodies.top);
    if (this.layout && this.layout.right === 'magnet') this.refreshMagnetPalette();
  }

  htmlContractMeta() {
    const existing = (this.template.blockContract && typeof this.template.blockContract === 'object')
      ? this.template.blockContract
      : {};
    const brickId = String(existing.brickId || (this.template.productionTemplateId ? 'visualization' : 'output'));
    return {
      contract: { brickId, version: String(existing.version || '1.0.0') },
      fills: brickId === 'output' ? { body: true, message: true } : { body: true }
    };
  }

  async save() {
    const content = this.wys ? this.wys.getTemplateHtml() : (this.template.content || '');
    const { contract, fills } = this.htmlContractMeta();
    const generalStyles = this.currentStyles();
    const res = await templateApi.update(this.templateId, {
      name: this.template.name,
      kind: 'html',
      content,
      productionTemplateId: this.template.productionTemplateId || '',
      blockContract: contract,
      fills,
      generalStyles,
      defaultCollection: this.template.defaultCollection || null,
      additionalCollections: this.template.additionalCollections || []
    });
    if (res.success) {
      this.template.content = content;
      this.template.blockContract = contract;
      this.template.fills = fills;
      this.template.generalStyles = generalStyles;
    }
    alert(res.success ? 'Template enregistré' : (res.error || 'Erreur'));
  }
}
