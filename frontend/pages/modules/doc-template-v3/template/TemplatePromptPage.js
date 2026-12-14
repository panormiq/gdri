import Page from '../shared/components/page/Page.js';
import { templateApi } from '../shared/api/TemplateApi.js';
import { collectionApi } from '../shared/api/CollectionApi.js';
import { kindLabel } from './templateKinds.js?v=tpl-loop-4';
import {
  PROMPT_PRESETS,
  IA_CONTRACT_FALLBACK,
  assemblePromptContent,
  configFromPreset,
  normalizePromptConfig,
  ensurePromptCollection,
  slugFieldKey,
  IA_RESERVED_KEYS,
  integratedFieldsFromConfig,
  fillsFromValues,
  isEnvelopeKey,
  insertAlias,
  sourceSlugOf,
  rowFieldsOfSource,
  usedItemGroupsFromConfig,
} from './promptPresets.js?v=variable-1';
import { loadPromptTargets } from './promptFlowTargets.js?v=flow-targets-7';
import { buildVariablePanel } from './promptVariableTab.js?v=variable-1';

const MAIL_FIELDS = [
  { key: 'subject', label: 'Sujet' },
  { key: 'text', label: 'Texte / corps' },
  { key: 'from', label: 'Expéditeur' },
  { key: 'attachments', label: 'Pièces jointes' },
  { key: 'author.email', label: 'Email auteur' },
  { key: 'author.name', label: 'Nom auteur' }
];

const FACEBOOK_FIELDS = [
  { key: 'text', label: 'Texte' },
  { key: 'from', label: 'Auteur' },
  { key: 'type', label: 'Type (post / commentaire / mp)' }
];

function agentApi(path) {
  const base = String(window.API_BASE_URL || '').replace(/\/$/, '');
  return base + '/agent-flows' + path;
}

export default class TemplatePromptPage extends Page {
  constructor(router, templateId) {
    super(router);
    this.templateId = templateId;
    this.template = null;
    this.config = null;
    this.contract = IA_CONTRACT_FALLBACK;
    this.tab = 'main';
    this.collections = [];
    this.lastFocus = 'prompt';
    this.catalogs = [
      { id: 'mail', label: 'Mail', provider: 'mail', fields: MAIL_FIELDS },
      { id: 'facebook', label: 'Facebook', provider: 'facebook', fields: FACEBOOK_FIELDS }
    ];
    this.flowTargets = [];
    this.flowInputs = [];
    this.reasoningActive = false;
    this.objectEdit = null;
    this.insertMark = null;
  }

  async render(container) {
    container.innerHTML = '';
    this.loadStyles();
    const res = await templateApi.getById(this.templateId);
    if (!res.success || !res.data) {
      container.innerHTML = '<p style="padding:2rem;text-align:center;">Template introuvable.</p>';
      return;
    }
    this.template = res.data;
    this.config = normalizePromptConfig(this.template.promptConfig, this.template.content);
    ensurePromptCollection(this.template, this.config);
    if (!Array.isArray(this.template.inputSources)) this.template.inputSources = [];
    await this.loadRemote();
    this.normalizeSources();
    this.syncContent();
    container.appendChild(this.build());
  }

  async loadRemote() {
    try {
      const list = await collectionApi.getAll();
      this.collections = list.success ? (list.data || []) : [];
    } catch (_) {
      this.collections = [];
    }
    try {
      const res = await fetch(agentApi('/block-contracts/ia'), { credentials: 'include' });
      const raw = await res.json();
      if (raw && raw.success && raw.contract && Array.isArray(raw.contract.fields) && raw.contract.fields.length) {
        this.contract = raw.contract;
        if (this.config.contract) this.config.contract.version = raw.contract.version;
      }
    } catch (_) { /* fallback local */ }
    try {
      const res = await fetch(agentApi('/data-contracts'), { credentials: 'include' });
      const raw = await res.json();
      const contracts = raw && raw.contracts;
      if (contracts) this.catalogs = this.catalogsFromDataContracts(contracts);
    } catch (_) { /* fallback local */ }
    try {
      const loaded = await loadPromptTargets();
      this.flowTargets = (loaded && loaded.targets) || [];
      this.flowInputs = (loaded && loaded.inputs) || [];
      this.reasoningActive = !!(loaded && loaded.reasoning);
    } catch (_) {
      this.flowTargets = [];
      this.flowInputs = [];
      this.reasoningActive = false;
    }
  }

  normalizeSources() {
    this.template.inputSources = this.attachedSources().map((src) => {
      const pack = this.catalogs.find((c) => c.id === src.id || c.provider === src.provider);
      const fields = this.snapshotFields(
        (src.fields && src.fields.length) ? src.fields : ((pack && pack.fields) || [])
      );
      return {
        id: src.id,
        provider: src.provider || (pack && pack.provider) || '',
        label: src.label || (pack && pack.label) || sourceSlugOf(src, src.id),
        type: src.type || (String(src.id).indexOf('col:') === 0 ? 'collection' : 'connector'),
        slug: sourceSlugOf(src, src.id),
        mapFields: !!src.mapFields,
        fields,
        collectionId: src.collectionId || ''
      };
    });
  }

  catalogsFromDataContracts(contracts) {
    const catalogs = [];
    const envelope = (contracts.envelope && contracts.envelope.fields) || [];
    const connectors = contracts.connectors || {};
    Object.keys(connectors).forEach((id) => {
      const c = connectors[id];
      const fields = [];
      const seen = {};
      const push = (f) => {
        const key = String((f && f.key) || '').trim();
        if (!key || seen[key] || isEnvelopeKey(key)) return;
        seen[key] = true;
        fields.push({
          key,
          insertKey: insertAlias(key.split('.').pop()),
          label: f.label || key,
          type: f.type || 'text',
          premap: key.split('.').pop()
        });
      };
      envelope.forEach((f) => {
        if (!f.connectors || !f.connectors.length || f.connectors.indexOf(id) >= 0 || f.connectors.indexOf(c.provider) >= 0) {
          push(f);
        }
      });
      (c.kinds || []).forEach((kind) => {
        (kind.fields || []).forEach(push);
      });
      catalogs.push({
        id,
        label: c.label || id,
        provider: c.provider || id,
        fields
      });
    });
    return catalogs.length ? catalogs : this.catalogs;
  }

  syncContent() {
    this.config.fills = fillsFromValues(this.config.values);
    this.config.variables = integratedFieldsFromConfig(this.config, this.attachedSources()).map((f) => f.key);
    this.config.role = this.config.values.context;
    this.config.instruction = this.config.values.prompt;
    this.template.content = assemblePromptContent(this.config);
    this.template.promptConfig = { ...this.config };
    ensurePromptCollection(this.template, this.config);
    this.pruneCollectionToCustomFields();
  }

  pruneCollectionToCustomFields() {
    ensurePromptCollection(this.template, this.config);
    this.template.defaultCollection.fields = (this.template.defaultCollection.fields || []).filter((f) => {
      const name = String((f && f.name) || '');
      return name && !isEnvelopeKey(name);
    });
  }

  attachedSources() {
    return Array.isArray(this.template.inputSources) ? this.template.inputSources : [];
  }

  visibleSources() {
    const saved = this.attachedSources();
    const taken = {};
    saved.forEach((src) => {
      taken[src.id] = true;
      if (src.slug) taken[src.slug] = true;
    });
    const flow = (this.flowInputs || []).filter((src) => !taken[src.id] && !taken[src.slug]);
    return flow.concat(saved);
  }

  usedItems() {
    return usedItemGroupsFromConfig(this.config, this.attachedSources());
  }

  snapshotFields(list) {
    const seen = {};
    const out = [];
    (list || []).forEach((f) => {
      const key = String((f && (f.key || f.name)) || '').trim();
      if (!key || seen[key] || isEnvelopeKey(key) || IA_RESERVED_KEYS.indexOf(key) >= 0) return;
      seen[key] = true;
      const local = key.split('.').pop();
      out.push({
        key,
        insertKey: String(f.insertKey || insertAlias(local) || local),
        label: (f && (f.label || f.key || f.name)) || key,
        type: (f && f.type) || 'text',
        premap: String((f && (f.premap || f.premapKey)) || local)
      });
    });
    return out;
  }

  customSidebarFields() {
    const used = {};
    this.attachedSources().forEach((src) => {
      used[sourceSlugOf(src, src.id)] = true;
      rowFieldsOfSource(src).forEach((f) => {
        used[f.key] = true;
        used[f.insertKey] = true;
      });
    });
    return ((this.template.defaultCollection && this.template.defaultCollection.fields) || [])
      .filter((f) => f && f.name && f.custom && !used[f.name] && !isEnvelopeKey(f.name))
      .map((f) => ({ key: f.name, label: f.label || f.name }));
  }

  fieldCategory(f) {
    const key = String((f && (f.key || f.insertKey)) || '').toLowerCase();
    const local = key.split('.').pop();
    const type = String((f && f.type) || '').toLowerCase();
    if (type === 'datetime' || type === 'date' || /^(timestamp|created_time|date|updated_at|created_at)$/.test(local) || /_at$/.test(local)) {
      return 'dates';
    }
    if (type === 'file' || type === 'image' || /attach|fichier|pj/.test(local)) return 'files';
    if (key.indexOf('author.') === 0 || local === 'author') return 'author';
    if (/^(subject|sujet|text|texte|from|expediteur|name|nom|body|corps|message)$/.test(local)) return 'content';
    return 'meta';
  }

  groupedSourceFields(fields) {
    const order = ['content', 'files', 'dates', 'author', 'meta'];
    const labels = {
      content: 'Contenu',
      files: 'Fichiers',
      dates: 'Dates',
      author: 'Auteur',
      meta: 'Références'
    };
    const buckets = {};
    (fields || []).forEach((f) => {
      const cat = this.fieldCategory(f);
      if (!buckets[cat]) buckets[cat] = [];
      buckets[cat].push(f);
    });
    order.forEach((cat) => {
      if (!buckets[cat]) return;
      buckets[cat].sort((a, b) => String(a.label || a.key).localeCompare(String(b.label || b.key), 'fr'));
    });
    return order.filter((cat) => buckets[cat] && buckets[cat].length).map((cat) => ({
      id: cat,
      label: labels[cat],
      fields: buckets[cat]
    }));
  }

  build() {
    const wrap = document.createElement('div');
    wrap.className = 'prompt-editor prompt-editor--contract';
    wrap.appendChild(this.buildHeader());
    wrap.appendChild(this.buildTabs());
    const body = document.createElement('div');
    body.className = 'prompt-editor-body';
    if (this.tab === 'main') {
      body.appendChild(this.buildMain());
    } else if (this.tab === 'output') {
      body.appendChild(this.buildOutput());
    } else if (this.tab === 'variables') {
      body.appendChild(buildVariablePanel(this));
    } else {
      body.appendChild(this.buildInputs());
    }
    wrap.appendChild(body);
    return wrap;
  }

  buildHeader() {
    const header = document.createElement('div');
    header.className = 'prompt-editor-header';
    const back = document.createElement('button');
    back.type = 'button';
    back.textContent = '← Templates';
    back.onclick = () => this.navigate('/templates');
    const badge = document.createElement('span');
    badge.className = 'prompt-editor-badge';
    badge.textContent = kindLabel('prompt') + ' · contrat ' + (this.contract.version || '1.0.0');
    const title = document.createElement('input');
    title.type = 'text';
    title.value = this.template.name || 'Prompt IA';
    title.oninput = () => { this.template.name = title.value; };
    const save = document.createElement('button');
    save.type = 'button';
    save.className = 'prompt-editor-save';
    save.textContent = 'Enregistrer';
    save.onclick = () => this.save();
    header.appendChild(back);
    header.appendChild(badge);
    header.appendChild(title);
    header.appendChild(save);
    return header;
  }

  buildTabs() {
    const nav = document.createElement('div');
    nav.className = 'prompt-editor-tabs';
    [
      ['main', 'Principal'],
      ['output', 'Sortie'],
      ['variables', 'Variable'],
      ['inputs', 'Données d’entrée']
    ].forEach(([id, label]) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'prompt-editor-tab' + (this.tab === id ? ' is-active' : '');
      btn.textContent = label;
      btn.onclick = () => {
        this.syncContent();
        this.tab = id;
        this.rerender();
      };
      nav.appendChild(btn);
    });
    return nav;
  }

  buildMain() {
    const row = document.createElement('div');
    row.className = 'prompt-editor-main';
    const center = document.createElement('div');
    center.className = 'prompt-editor-center';
    const hint = document.createElement('p');
    hint.className = 'prompt-editor-hint';
    hint.textContent = 'Zones de contenu du contrat '
      + (this.contract.name || 'IA')
      + ' v'
      + (this.contract.version || '1.1.0')
      + '. Prompt / contexte / RAG : une zone remplie recouvre le bloc ; une zone vide reste à mapper. Le modèle et les paramètres avancés se règlent sur l’agent.';
    center.appendChild(hint);
    center.appendChild(this.buildPreset());
    (this.contract.fields || IA_CONTRACT_FALLBACK.fields)
      .filter((field) => field && field.overlay !== false && !field.advanced)
      .forEach((field) => {
      center.appendChild(this.contractField(field));
    });
    center.appendChild(this.buildPreview());
    row.appendChild(center);
    row.appendChild(this.buildSidebar());
    return row;
  }

  buildPreset() {
    const box = document.createElement('div');
    box.className = 'prompt-editor-field';
    const label = document.createElement('label');
    label.textContent = 'Modèle de départ';
    const select = document.createElement('select');
    PROMPT_PRESETS.forEach((preset) => {
      const opt = document.createElement('option');
      opt.value = preset.id;
      opt.textContent = preset.label;
      if (preset.id === this.config.preset) opt.selected = true;
      select.appendChild(opt);
    });
    select.onchange = () => {
      if (!confirm('Remplacer les champs du contrat et le format de sortie par ce modèle ?')) {
        select.value = this.config.preset;
        return;
      }
      this.config = configFromPreset(select.value);
      this.rerender();
    };
    box.appendChild(label);
    box.appendChild(select);
    return box;
  }

  contractField(field) {
    const key = field.key;
    const row = document.createElement('div');
    row.className = 'prompt-editor-field';
    const label = document.createElement('label');
    label.textContent = (field.label || key) + (field.required ? ' *' : '');
    const area = document.createElement('textarea');
    area.rows = key === 'prompt' ? 8 : 4;
    area.placeholder = field.description || '';
    area.value = (this.config.values && this.config.values[key]) || '';
    area.dataset.contractField = key;
    area.onfocus = () => { this.lastFocus = key; };
    area.oninput = () => {
      if (!this.config.values) this.config.values = {};
      this.config.values[key] = area.value;
      if (!this._writing) this.insertMark = null;
      this.syncContent();
      this.refreshPreview();
    };
    row.appendChild(label);
    row.appendChild(area);
    return row;
  }

  buildSidebar() {
    const side = document.createElement('aside');
    side.className = 'prompt-editor-side';
    const title = document.createElement('h3');
    title.textContent = 'Insérer depuis le flux';
    side.appendChild(title);
    const hint = document.createElement('p');
    hint.className = 'prompt-editor-hint';
    const sources = this.visibleSources();
    const custom = this.customSidebarFields();
    hint.textContent = sources.length
      ? 'Cliquez un objet pour l’insérer. Ensuite : boucle, recherche, ou un champ.'
      : 'Les blocs branchés avant cette IA apparaissent ici, sous leur nom.';
    side.appendChild(hint);

    const list = document.createElement('div');
    list.className = 'prompt-editor-side-list';
    if (!sources.length && !custom.length) {
      const empty = document.createElement('p');
      empty.className = 'prompt-editor-hint';
      empty.textContent = 'Aucun objet branché avant cette IA.';
      list.appendChild(empty);
    }
    const openSingle = sources.length === 1;
    sources.forEach((src) => list.appendChild(this.buildObjectSource(src, openSingle)));
    if (custom.length) {
      const group = document.createElement('div');
      group.className = 'prompt-compose-source is-open';
      const head = document.createElement('div');
      head.className = 'prompt-compose-source-toggle';
      head.innerHTML = '<span class="prompt-compose-source-badge">libre</span>'
        + '<span class="prompt-compose-source-name">Champs libres</span>';
      group.appendChild(head);
      custom.forEach((f) => {
        group.appendChild(this.fieldInsertButton(f.label, f.key, '{{' + f.key + '}}', 'Champ libre', 'Libre'));
      });
      list.appendChild(group);
    }
    side.appendChild(list);
    const actions = document.createElement('div');
    actions.className = 'prompt-editor-side-actions';
    const addItems = document.createElement('button');
    addItems.type = 'button';
    addItems.textContent = 'Ajouter un objet';
    addItems.onclick = () => this.openItemsModal();
    const addField = document.createElement('button');
    addField.type = 'button';
    addField.textContent = 'Ajouter un champ';
    addField.onclick = () => this.openAddField();
    actions.appendChild(addItems);
    actions.appendChild(addField);
    side.appendChild(actions);
    return side;
  }

  buildObjectSource(src, startOpen) {
    const slug = sourceSlugOf(src, src.id);
    const label = src.label || slug;
    const fields = src.simple ? (src.fields || []) : rowFieldsOfSource(src);
    const wrap = document.createElement('div');
    wrap.className = 'prompt-compose-source' + (startOpen ? ' is-open' : '');
    const head = document.createElement('div');
    head.className = 'prompt-compose-source-toggle';
    const insertBtn = document.createElement('button');
    insertBtn.type = 'button';
    insertBtn.className = 'prompt-compose-source-insert';
    insertBtn.title = 'Insère l’objet « ' + label + ' ».';
    insertBtn.innerHTML = '<span class="prompt-compose-insert-kind">objet</span>'
      + '<span class="prompt-compose-source-name">' + this.escape(label) + '</span>';
    insertBtn.onmousedown = (ev) => { ev.preventDefault(); };
    const selected = !src.simple && this.objectEdit && this.objectEdit.id === src.id;
    if (selected) {
      insertBtn.classList.add('is-selected');
      wrap.classList.add('is-open');
    }
    insertBtn.onclick = () => {
      if (src.simple) {
        const key = (fields[0] && (fields[0].insertKey || fields[0].key)) || 'text';
        this.insertSnippet('{{' + key + '}}');
        return;
      }
      this.beginObject(src, fields, '', 'object');
    };
    head.appendChild(insertBtn);
    const fold = document.createElement('button');
    fold.type = 'button';
    fold.className = 'prompt-compose-source-btn';
    fold.textContent = startOpen ? 'Replier' : 'Ouvrir';
    fold.onclick = (ev) => {
      ev.stopPropagation();
      wrap.classList.toggle('is-open');
      fold.textContent = wrap.classList.contains('is-open') ? 'Replier' : 'Ouvrir';
    };
    head.appendChild(fold);
    if (!src.fromFlow) {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'prompt-compose-source-btn';
      remove.textContent = '×';
      remove.title = 'Retirer cet objet';
      remove.onclick = (ev) => {
        ev.stopPropagation();
        this.detachSource(src.id);
      };
      head.appendChild(remove);
    }
    wrap.appendChild(head);
    const body = document.createElement('div');
    body.className = 'prompt-compose-ns-fields';
    if (selected) {
      body.appendChild(this.buildObjectInspect(this.objectEdit));
    } else {
      fields.forEach((field) => {
        const key = field.insertKey || field.key;
        const token = src.simple ? key : (slug + '.' + key);
        const btn = this.fieldInsertButton(
          field.label || key,
          token,
          '{{' + token + '}}',
          label + ' — ' + (field.label || key),
          '',
          { plain: true }
        );
        if (!src.simple) {
          btn.onclick = () => this.beginObject(src, fields, key, 'object');
        }
        body.appendChild(btn);
      });
      if (!src.simple) {
        const count = this.fieldInsertButton(
          'Nombre de lignes',
          slug + '.length',
          '{{' + slug + '.length}}',
          'Nombre de lignes de « ' + label + ' ».',
          '',
          { plain: true }
        );
        count.onclick = () => this.beginObject(src, fields, '', 'length');
        body.appendChild(count);
      }
    }
    wrap.appendChild(body);
    return wrap;
  }

  beginObject(src, fields, field, mode) {
    const slug = sourceSlugOf(src, src.id);
    const same = this.objectEdit && this.objectEdit.id === src.id;
    this.objectEdit = {
      id: src.id,
      slug,
      label: src.label || slug,
      mode: mode || 'object',
      field: field || '',
      wheres: same && this.objectEdit.wheres ? this.objectEdit.wheres : [{ key: '', value: '' }],
      fields: (fields || []).map((item) => ({
        key: item.insertKey || item.key,
        label: item.label || item.key
      }))
    };
    if (!same) this.insertMark = null;
    this.writeObjectToken(!same);
    this.rerender();
  }

  objectWhereSuffix() {
    const rows = (this.objectEdit && this.objectEdit.wheres) || [];
    return rows
      .filter((row) => row && row.key && String(row.value || '').trim())
      .map((row) => ' where ' + row.key + '=' + String(row.value).trim())
      .join('');
  }

  objectTokenText() {
    const edit = this.objectEdit;
    if (!edit) return '';
    const where = this.objectWhereSuffix();
    const slug = edit.slug;
    if (edit.mode === 'length') return '{{' + slug + '.length' + where + '}}';
    if (edit.mode === 'loop') {
      const inner = edit.field ? ('{{' + edit.field + '}}') : '';
      return '{{#' + slug + where + '}}\n' + inner + (inner ? '\n' : '') + '{{/' + slug + '}}';
    }
    if (edit.field) return '{{' + slug + '.' + edit.field + where + '}}';
    return '{{' + slug + where + '}}';
  }

  writeObjectToken(fresh) {
    if (!this.objectEdit) return;
    const key = this.lastFocus || 'prompt';
    if (!this.config.values) this.config.values = {};
    const current = String(this.config.values[key] || '');
    const text = this.objectTokenText();
    let start;
    let end;
    if (fresh || !this.insertMark || this.insertMark.key !== key) {
      const area = this.router.outlet && this.router.outlet.querySelector('[data-contract-field="' + key + '"]');
      start = area && area.selectionStart != null ? area.selectionStart : current.length;
      end = area && area.selectionEnd != null ? area.selectionEnd : start;
    } else {
      start = this.insertMark.start;
      end = this.insertMark.end;
    }
    this._writing = true;
    this.config.values[key] = current.slice(0, start) + text + current.slice(end);
    this.insertMark = { key, start, end: start + text.length };
    this.syncContent();
    this.refreshPreview();
    this._writing = false;
  }

  patchObject(mutator, rerender) {
    if (!this.objectEdit) return;
    mutator(this.objectEdit);
    this.writeObjectToken(false);
    if (rerender) this.rerender();
    else {
      const key = this.insertMark && this.insertMark.key;
      const area = key && this.router.outlet && this.router.outlet.querySelector('[data-contract-field="' + key + '"]');
      if (area) area.value = this.config.values[key] || '';
    }
  }

  buildObjectInspect(edit) {
    const page = this;
    const box = document.createElement('div');
    box.className = 'prompt-object-inspect';
    const title = document.createElement('h4');
    title.textContent = 'Cet objet';
    box.appendChild(title);
    const modes = document.createElement('div');
    modes.className = 'prompt-object-modes';
    [
      ['length', 'Nombre de lignes'],
      ['loop', 'Boucle sur les lignes']
    ].forEach(([id, name]) => {
      const lab = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = edit.mode === id;
      input.onchange = () => {
        page.patchObject((cur) => {
          cur.mode = input.checked ? id : 'object';
          if (cur.mode === 'length') cur.field = '';
        }, true);
      };
      lab.appendChild(input);
      lab.appendChild(document.createTextNode(' ' + name));
      modes.appendChild(lab);
    });
    box.appendChild(modes);
    const whereTitle = document.createElement('h4');
    whereTitle.textContent = 'Recherche';
    box.appendChild(whereTitle);
    (edit.wheres || []).forEach((row, index) => {
      const line = document.createElement('div');
      line.className = 'prompt-object-where';
      const lead = document.createElement('span');
      lead.textContent = 'where';
      const select = document.createElement('select');
      const empty = document.createElement('option');
      empty.value = '';
      empty.textContent = 'champ';
      select.appendChild(empty);
      (edit.fields || []).forEach((field) => {
        const opt = document.createElement('option');
        opt.value = field.key;
        opt.textContent = field.label || field.key;
        if (row.key === field.key) opt.selected = true;
        select.appendChild(opt);
      });
      select.onchange = () => {
        page.patchObject((cur) => { cur.wheres[index].key = select.value; }, false);
      };
      const eq = document.createElement('span');
      eq.textContent = '=';
      const value = document.createElement('input');
      value.type = 'text';
      value.placeholder = 'valeur';
      value.value = row.value || '';
      value.oninput = () => {
        page.patchObject((cur) => { cur.wheres[index].value = value.value; }, false);
      };
      line.appendChild(lead);
      line.appendChild(select);
      line.appendChild(eq);
      line.appendChild(value);
      if ((edit.wheres || []).length > 1) {
        const drop = document.createElement('button');
        drop.type = 'button';
        drop.textContent = '×';
        drop.onclick = () => {
          page.patchObject((cur) => { cur.wheres.splice(index, 1); }, true);
        };
        line.appendChild(drop);
      }
      box.appendChild(line);
    });
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'prompt-compose-source-btn';
    add.textContent = '+ Filtre';
    add.onclick = () => {
      page.patchObject((cur) => { cur.wheres.push({ key: '', value: '' }); }, true);
    };
    box.appendChild(add);
    const fieldsTitle = document.createElement('h4');
    fieldsTitle.textContent = 'Champs';
    box.appendChild(fieldsTitle);
    (edit.fields || []).forEach((field) => {
      const lab = document.createElement('label');
      lab.className = 'prompt-object-field';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = edit.mode !== 'length' && edit.field === field.key;
      input.onchange = () => {
        page.patchObject((cur) => {
          cur.field = input.checked ? field.key : '';
          if (cur.field && cur.mode === 'length') cur.mode = 'object';
        }, true);
      };
      lab.appendChild(input);
      lab.appendChild(document.createTextNode(' ' + (field.label || field.key)));
      box.appendChild(lab);
    });
    return box;
  }


  fieldInsertButton(label, key, insert, hint, origin, opts) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'prompt-editor-side-item' + (opts && opts.defaut ? ' is-default' : '');
    btn.title = hint || '';
    btn.onmousedown = (ev) => { ev.preventDefault(); };
    const code = opts && opts.loop
      ? String(insert || '').replace(/\n+/g, ' … ')
      : '{{' + key + '}}';
    btn.innerHTML = (opts && opts.plain)
      ? '<span class="prompt-editor-side-item-label">' + this.escape(label) + '</span>'
      : ((origin
        ? '<span class="prompt-editor-side-origin">' + this.escape(origin) + '</span>'
        : '')
        + '<span class="prompt-editor-side-item-label">' + this.escape(label) + '</span>'
        + (opts && opts.defaut ? '<span class="prompt-editor-side-default">défaut</span>' : '')
        + '<code>' + this.escape(code) + '</code>');
    btn.onclick = () => {
      if (opts && opts.loop) {
        const slug = String(key || '').replace(/^#/, '') || 'donnees';
        this.insertLoop(slug, 'pair');
        return;
      }
      this.insertSnippet(insert);
    };
    return btn;
  }

  openItemsModal() {
    const attached = this.attachedSources().map((s) => s.id);
    const modal = document.createElement('div');
    modal.className = 'prompt-editor-modal';
    modal.innerHTML = '<div class="prompt-editor-modal-card"><h3>Ajouter des items</h3><p class="prompt-editor-hint">Packs issus des connecteurs (contrat Données) et collections. On n’ajoute que les champs de l’item.</p></div>';
    const card = modal.firstChild;
    this.catalogs.forEach((pack) => {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'prompt-editor-pack';
      row.disabled = attached.indexOf(pack.id) >= 0;
      const count = this.snapshotFields(pack.fields).length;
      row.textContent = pack.label + (row.disabled ? ' (déjà ajouté)' : '') + ' — ' + count + ' champ' + (count > 1 ? 's' : '');
      row.onclick = () => {
        this.attachSource({
          id: pack.id,
          provider: pack.provider,
          label: pack.label,
          type: 'connector',
          slug: sourceSlugOf({ id: pack.id, provider: pack.provider, label: pack.label }),
          mapFields: false,
          fields: this.snapshotFields(pack.fields)
        });
        modal.remove();
      };
      card.appendChild(row);
    });
    this.collections.forEach((col) => {
      const id = 'col:' + String(col._id || col.id || '');
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'prompt-editor-pack';
      row.disabled = attached.indexOf(id) >= 0;
      row.textContent = (col.name || col.slug || 'Collection') + ' — collection';
      row.onclick = () => {
        this.attachCollection(col);
        modal.remove();
      };
      card.appendChild(row);
    });
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Fermer';
    close.onclick = () => modal.remove();
    card.appendChild(close);
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    document.body.appendChild(modal);
  }

  attachSource(src, silent) {
    if (!Array.isArray(this.template.inputSources)) this.template.inputSources = [];
    if (this.template.inputSources.some((s) => s.id === src.id)) {
      if (!silent) this.rerender();
      return;
    }
    const slug = sourceSlugOf(src, src.id);
    this.template.inputSources.push({
      id: src.id,
      provider: src.provider || '',
      label: src.label || slug,
      type: src.type || 'connector',
      slug,
      mapFields: !!src.mapFields,
      fields: this.snapshotFields(src.fields),
      collectionId: src.collectionId || ''
    });
    if (!silent) this.rerender();
  }

  detachSource(id) {
    if (!Array.isArray(this.template.inputSources)) return;
    this.template.inputSources = this.template.inputSources.filter((s) => s.id !== id);
    if (String(id).indexOf('col:') === 0) {
      const colId = String(id).slice(4);
      this.template.additionalCollections = (this.template.additionalCollections || [])
        .filter((c) => String(c.collectionId) !== colId);
    }
    this.rerender();
  }

  attachCollection(col) {
    const id = 'col:' + String(col._id || col.id || '');
    const alias = slugFieldKey(col.slug || col.name, 'modele') || 'modele';
    const fields = this.snapshotFields((col.fields || []).map((f, i) => ({
      key: String(f.name || f.key || `champ_${i + 1}`).trim(),
      label: f.label || f.name || f.key,
      type: f.type || 'text'
    })));
    this.attachSource({
      id,
      type: 'collection',
      collectionId: String(col._id || col.id),
      label: col.name || col.slug || alias,
      slug: alias,
      mapFields: false,
      fields
    }, true);
    if (!Array.isArray(this.template.additionalCollections)) this.template.additionalCollections = [];
    if (!this.template.additionalCollections.some((e) => String(e.collectionId) === String(col._id || col.id))) {
      this.template.additionalCollections.push({
        collectionId: String(col._id || col.id),
        alias,
        name: col.name || alias,
        fields: fields.map((f) => ({ name: f.key, label: f.label }))
      });
    }
    this.rerender();
  }

  insertLoop(slug, which) {
    const keySlug = String(slug || 'donnees').trim() || 'donnees';
    const open = '{{#' + keySlug + '[i]}}';
    const close = '{{/' + keySlug + '}}';
    if (which === 'close') {
      this.insertSnippet(close);
      return;
    }
    const key = this.lastFocus || 'prompt';
    const area = this.router.outlet && this.router.outlet.querySelector(`[data-contract-field="${key}"]`);
    const current = String((this.config.values && this.config.values[key]) || '');
    if (area) {
      const selStart = area.selectionStart != null ? area.selectionStart : current.length;
      const selEnd = area.selectionEnd != null ? area.selectionEnd : selStart;
      const selected = current.slice(selStart, selEnd);
      let token = open + '\n\n' + close;
      let cursorOffset = open.length + 1;
      if (selected) {
        token = open + '\n' + selected + '\n' + close;
        cursorOffset = token.length;
      }
      this.insertSnippet(token, cursorOffset);
      return;
    }
    this.insertSnippet(open + '\n\n' + close, open.length + 1);
  }

  insertSnippet(snippet, cursorOffset) {
    const key = this.lastFocus || 'prompt';
    if (!this.config.values) this.config.values = {};
    const area = this.router.outlet && this.router.outlet.querySelector(`[data-contract-field="${key}"]`);
    const current = String(this.config.values[key] || '');
    const token = String(snippet || '');
    if (area) {
      const start = area.selectionStart != null ? area.selectionStart : current.length;
      const end = area.selectionEnd != null ? area.selectionEnd : start;
      this.config.values[key] = current.slice(0, start) + token + current.slice(end);
      area.value = this.config.values[key];
      const pos = start + (cursorOffset != null ? cursorOffset : token.length);
      area.focus();
      area.setSelectionRange(pos, pos);
    } else {
      this.config.values[key] = current + token;
    }
    this.syncContent();
    this.refreshPreview();
  }

  openAddField() {
    const key = slugFieldKey(prompt('Nom du champ (ex. client)') || '');
    if (!key) return;
    if (IA_RESERVED_KEYS.indexOf(key) >= 0) {
      alert('Ce nom est un champ du contrat du bloc.');
      return;
    }
    ensurePromptCollection(this.template, this.config);
    if (this.template.defaultCollection.fields.some((f) => f.name === key)) {
      alert('Ce champ existe déjà.');
      return;
    }
    this.template.defaultCollection.fields.push({
      name: key,
      label: key,
      type: 'textarea',
      premap: key,
      custom: true
    });
    this.rerender();
  }

  buildUsedItemsList(editable) {
    const grouped = this.usedItems();
    const wrap = document.createElement('div');
    wrap.className = 'prompt-editor-fields';
    if (!grouped.groups.length && !grouped.extra.length) {
      const empty = document.createElement('p');
      empty.className = 'prompt-editor-hint';
      empty.textContent = 'Aucun item dans les zones. Dans Principal, insérez un tableau complet ou un champ dans prompt / contexte / RAG.';
      wrap.appendChild(empty);
      return wrap;
    }
    grouped.groups.forEach((g) => {
      const card = document.createElement('div');
      card.className = 'prompt-editor-item-card';
      const head = document.createElement('div');
      head.className = 'prompt-editor-field-row';
      const mode = g.mapFields ? 'champs' : 'item complet';
      head.innerHTML = '<span>' + this.escape(g.label) + '</span><em>' + mode + '</em><code>{{' + this.escape(g.slug) + '}}</code>';
      card.appendChild(head);
      if (editable) {
        const box = document.createElement('label');
        box.className = 'prompt-editor-map-fields';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.checked = !!g.mapFields;
        input.onchange = () => {
          const src = this.attachedSources().find((s) => s.id === g.id);
          if (src) src.mapFields = input.checked;
          this.rerender();
        };
        box.appendChild(input);
        box.appendChild(document.createTextNode(' Mapper sur les champs'));
        const help = document.createElement('p');
        help.className = 'prompt-editor-hint';
        help.textContent = g.mapFields
          ? 'Mapping champ à champ — utile si l’item est volumineux (pièces jointes, HTML…).'
          : 'Par défaut l’agent demande l’item (ligne courante). Cochez pour brancher chaque champ.';
        card.appendChild(box);
        card.appendChild(help);
      }
      if (g.mapFields) {
        const fields = g.usedFields.length
          ? g.usedFields
          : g.fields.map((f) => ({
            key: g.slug + '.' + (f.insertKey || f.key),
            label: f.label
          }));
        fields.forEach((f) => {
          const row = document.createElement('div');
          row.className = 'prompt-editor-field-row prompt-editor-field-row--nested';
          row.innerHTML = '<span>' + this.escape(f.label) + '</span><code>{{' + this.escape(f.key) + '}}</code>';
          card.appendChild(row);
        });
      }
      wrap.appendChild(card);
    });
    grouped.extra.forEach((f) => {
      const row = document.createElement('div');
      row.className = 'prompt-editor-field-row';
      row.innerHTML = '<span>' + this.escape(f.label) + '</span>'
        + (f.source ? '<em>' + this.escape(f.source) + '</em>' : '')
        + '<code>{{' + this.escape(f.key) + '}}</code>';
      wrap.appendChild(row);
    });
    return wrap;
  }

  contractFieldsFlat() {
    const seen = {};
    const fields = [];
    (this.flowTargets || []).forEach((target) => {
      (target.fields || []).forEach((field) => {
        const key = String((field && field.key) || '').trim();
        if (!key || seen[key]) return;
        seen[key] = true;
        fields.push({ key, label: field.label || key, target });
      });
    });
    return fields;
  }

  defaultPut(field, target) {
    const key = field.key;
    if (key === 'affichage') {
      const view = target && target.displayType;
      const names = ((target && target.dataFields) || []).map((item) => item.label).filter(Boolean);
      if ((view === 'projet' || view === 'chat' || view === 'crud') && names.length) {
        const viewLabel = view === 'chat' ? 'chat' : (view === 'crud' ? 'CRUD' : 'projet');
        return 'ta réponse. Dans la vue ' + viewLabel + ', le texte peut reprendre : ' + names.join(', ');
      }
      if (view === 'projet' || view === 'chat' || view === 'crud') {
        return 'ta réponse, le texte affiché dans la vue ' + view;
      }
      return 'ta réponse, le texte à afficher';
    }
    const known = {
      to: 'le destinataire',
      subject: "l'objet",
      body: 'le texte du message',
      attachments: "les pièces jointes, seulement s'il y en a",
      message: 'le texte à publier',
      vue: "la vue à ouvrir, seulement si le bloc ne l'a pas déjà",
      affichageId: "l'id d'affichage s'il a été saisi, sinon vide"
    };
    return known[key] || '';
  }

  ensureAnswerFill() {
    if (!this.config.answerFill || typeof this.config.answerFill !== 'object') this.config.answerFill = {};
    this.contractFieldsFlat().forEach((field) => {
      if (this.config.answerFill[field.key] == null) {
        this.config.answerFill[field.key] = this.defaultPut(field, field.target);
      }
    });
  }

  instructionFromFills() {
    const lines = ['Réponds directement en JSON. Mets dans chaque champ uniquement ce qui est indiqué.'];
    this.contractFieldsFlat().forEach((field) => {
      const put = String((this.config.answerFill && this.config.answerFill[field.key]) || '').trim();
      if (!put) return;
      lines.push('- ' + field.key + ' (' + field.label + ') : ' + put);
    });
    if (this.reasoningActive) lines.push('Raisonnement : actif.');
    return lines.join('\n');
  }

  hintIsEmptyContract(hint) {
    const text = String(hint || '').trim();
    if (!text) return true;
    if (text.indexOf('Réponds directement en JSON') === 0) return true;
    try {
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
      const keys = this.contractFieldsFlat().map((field) => field.key);
      const got = Object.keys(parsed);
      if (!keys.length || got.length !== keys.length) return false;
      return keys.every((key) => got.indexOf(key) >= 0 && String(parsed[key] || '').trim() === '');
    } catch (_) {
      return false;
    }
  }

  writeInstruction() {
    this.ensureAnswerFill();
    if (!this.contractFieldsFlat().length) return;
    this.config.outputFormat = 'json';
    this.config.outputHint = this.instructionFromFills();
    this.syncContent();
  }

  buildOutput() {
    this.ensureAnswerFill();
    if (this.hintIsEmptyContract(this.config.outputHint)) this.writeInstruction();
    const wrap = document.createElement('div');
    wrap.className = 'prompt-editor-center';
    const page = this;
    const targets = this.flowTargets || [];
    const title = document.createElement('h3');
    title.className = 'prompt-editor-section-title';
    title.textContent = 'Réponse attendue';
    wrap.appendChild(title);
    const itemsHint = document.createElement('p');
    itemsHint.className = 'prompt-editor-hint';
    itemsHint.textContent = targets.length
      ? 'Pour chaque champ du bloc branché : ce que l’IA doit y mettre. Elle répond directement avec ces champs.'
      : 'Aucun bloc à remplir n’est branché après cette IA.';
    wrap.appendChild(itemsHint);
    targets.forEach((target) => {
      const head = document.createElement('h3');
      head.className = 'prompt-editor-section-title';
      const view = target.displayType ? (' · vue ' + target.displayType) : '';
      head.textContent = target.label + view;
      wrap.appendChild(head);
      (target.fields || []).forEach((field) => {
        const block = document.createElement('div');
        block.className = 'prompt-editor-field';
        const lab = document.createElement('label');
        lab.textContent = (field.label || field.key) + ' · ' + field.key;
        const input = document.createElement('input');
        input.type = 'text';
        input.value = String((page.config.answerFill && page.config.answerFill[field.key]) || '');
        input.placeholder = 'Quoi mettre dans ce champ';
        input.oninput = () => {
          if (!page.config.answerFill) page.config.answerFill = {};
          page.config.answerFill[field.key] = input.value;
          page.writeInstruction();
          const area = wrap.querySelector('[data-output-hint]');
          if (area) area.value = page.config.outputHint || '';
          page.refreshPreview();
        };
        block.appendChild(lab);
        block.appendChild(input);
        wrap.appendChild(block);
      });
      const proposable = target.brickId === 'visualization'
        && (target.displayType === 'projet' || target.displayType === 'chat' || target.displayType === 'crud')
        && (target.dataFields || []).length;
      if (proposable) {
        const propose = document.createElement('p');
        propose.className = 'prompt-editor-hint';
        propose.textContent = 'Champs que le texte de cette vue peut reprendre :';
        wrap.appendChild(propose);
        const chips = document.createElement('div');
        chips.className = 'prompt-editor-side-actions';
        target.dataFields.forEach((item) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = item.label;
          btn.onclick = () => {
            const cur = String((page.config.answerFill && page.config.answerFill.affichage) || '');
            const bit = item.label;
            if (cur.indexOf(bit) >= 0) return;
            if (!page.config.answerFill) page.config.answerFill = {};
            page.config.answerFill.affichage = cur
              ? (cur.replace(/\.\s*$/, '') + ', ' + bit)
              : ('ta réponse. Le texte reprend : ' + bit);
            page.writeInstruction();
            page.rerender();
          };
          chips.appendChild(btn);
        });
        wrap.appendChild(chips);
      }
    });

    if (this.reasoningActive) {
      const stream = document.createElement('p');
      stream.className = 'prompt-editor-hint';
      stream.textContent = 'Réflexion branchée : le raisonnement est actif.';
      wrap.appendChild(stream);
    }
    const hint = document.createElement('p');
    hint.className = 'prompt-editor-hint';
    hint.textContent = 'Consigne ajoutée au prompt : quoi mettre, et dans quel champ.';
    wrap.appendChild(hint);
    const row = document.createElement('div');
    row.className = 'prompt-editor-field';
    const label = document.createElement('label');
    label.textContent = 'Format';
    const select = document.createElement('select');
    [['text', 'Texte libre'], ['json', 'JSON']].forEach(([id, name]) => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = name;
      if (this.config.outputFormat === id) opt.selected = true;
      select.appendChild(opt);
    });
    select.onchange = () => {
      this.config.outputFormat = select.value;
      this.syncContent();
      this.refreshPreview();
    };
    const area = document.createElement('textarea');
    area.dataset.outputHint = '1';
    area.rows = 8;
    area.placeholder = this.config.outputFormat === 'json'
      ? '[\n  { "intention": "…", "confiance": 0.0, "resume": "…" }\n]'
      : 'Ex. Uniquement le corps du mail.';
    area.value = this.config.outputHint || '';
    area.oninput = () => {
      this.config.outputHint = area.value;
      this.syncContent();
      this.refreshPreview();
    };
    row.appendChild(label);
    row.appendChild(select);
    row.appendChild(area);
    wrap.appendChild(row);
    wrap.appendChild(this.buildPreview());
    return wrap;
  }

  buildInputs() {
    const wrap = document.createElement('div');
    wrap.className = 'prompt-editor-center';
    const branched = this.flowInputs || [];
    const title = document.createElement('h3');
    title.className = 'prompt-editor-section-title';
    title.textContent = 'Entrées branchées';
    wrap.appendChild(title);
    const hint = document.createElement('p');
    hint.className = 'prompt-editor-hint';
    hint.textContent = branched.length
      ? 'Champs des blocs Entrées placés avant cette IA. Ils sont aussi dans la colonne de droite, pour les insérer.'
      : 'Aucun bloc Entrées n’est branché avant cette IA.';
    wrap.appendChild(hint);
    branched.forEach((src) => {
      const head = document.createElement('h3');
      head.className = 'prompt-editor-section-title';
      head.textContent = src.label || src.slug;
      wrap.appendChild(head);
      const list = document.createElement('div');
      list.className = 'prompt-editor-fields';
      (src.fields || []).forEach((field) => {
        const row = document.createElement('div');
        row.className = 'prompt-editor-field-row';
        row.innerHTML = '<span>' + this.escape(field.label || field.key) + '</span>'
          + '<em>' + this.escape(src.label || '') + '</em>'
          + '<code>' + this.escape(field.key) + '</code>';
        list.appendChild(row);
      });
      wrap.appendChild(list);
    });
    const usedTitle = document.createElement('h3');
    usedTitle.className = 'prompt-editor-section-title';
    usedTitle.textContent = 'Déjà écrits dans le prompt';
    wrap.appendChild(usedTitle);
    const usedHint = document.createElement('p');
    usedHint.className = 'prompt-editor-hint';
    usedHint.textContent = 'Champs {{}} déjà présents dans prompt, contexte ou RAG.';
    wrap.appendChild(usedHint);
    wrap.appendChild(this.buildUsedItemsList(true));
    return wrap;
  }

  buildPreview() {
    const box = document.createElement('details');
    box.className = 'prompt-editor-preview';
    box.open = true;
    const sum = document.createElement('summary');
    sum.textContent = 'Aperçu envoyé au modèle';
    const pre = document.createElement('pre');
    pre.id = 'prompt-editor-preview-body';
    pre.textContent = this.template.content || '';
    box.appendChild(sum);
    box.appendChild(pre);
    return box;
  }

  refreshPreview() {
    const pre = document.getElementById('prompt-editor-preview-body');
    if (pre) pre.textContent = this.template.content || '';
  }

  escape(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  rerender() {
    this.syncContent();
    const host = this.router && this.router.outlet;
    if (!host) return;
    host.innerHTML = '';
    host.appendChild(this.build());
  }

  async save() {
    this.syncContent();
    const res = await templateApi.update(this.templateId, {
      name: this.template.name,
      kind: 'prompt',
      content: this.template.content || '',
      promptConfig: this.config,
      blockContract: this.config.contract || { brickId: 'ia', version: '1.0.0' },
      fills: this.config.fills,
      defaultCollection: this.template.defaultCollection,
      additionalCollections: this.template.additionalCollections || [],
      inputSources: this.attachedSources()
    });
    alert(res.success ? 'Template enregistré' : (res.error || 'Erreur'));
  }

  loadStyles() {
    if (document.getElementById('template-prompt-styles')) {
      document.getElementById('template-prompt-styles').href =
        (window.BASE_URL || '/') + 'pages/modules/doc-template-v3/template/TemplatePromptPage.css?v=variable-1';
      return;
    }
    const link = document.createElement('link');
    link.id = 'template-prompt-styles';
    link.rel = 'stylesheet';
    link.href = (window.BASE_URL || '/') + 'pages/modules/doc-template-v3/template/TemplatePromptPage.css?v=variable-1';
    document.head.appendChild(link);
  }
}
