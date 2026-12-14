/**
 * Dispatch des familles de blocs génériques.
 * Fichier : backend/core/agent-flow/families/FamilyDispatch.js
 */

const { providerFromConnectorId } = require('../channelFromConnector');
const { normalizeActionConfig } = require('../actionContracts');
const { getPreset } = require('../intentionPresets');
const { normalizeIntentions } = require('../resolveIntentionInputs');
const { ensurePresetCollection } = require('../presetCollections');
const { asDataTable, emptyDataTable, looksLikeIntentionList, rowsFromComposeResult } = require('../dataTable');
const { writeCollectionOutput, filterCollectionRows, resolveCollectionMatchValue, resolveJsonCollectionRef, mergeIncomingWriteMap, runningWriteAction } = require('../collectionWrite');
const { attachOutputFunctions, applyResolvedOutputFunction } = require('../outputContracts');
const { allOutgoingIds } = require('../flowGraph');
const {
  isConfigSurface,
  hasValidationHow,
  normalizeFieldType,
  normalizeCommitWhen,
  configTabFromFlow,
  readSelectedValues
} = require('../layerRoles');
const { isChoiceAction, applyChoiceToResult, applyChildChoices } = require('../actionChoice');
const {
  parentIdOf,
  collectionIdOf,
  mergeCollectionFields,
  joinSatelliteElements
} = require('../../collection-contract/satelliteParent');
const { sortCollectionRows } = require('../../collection-contract/collectionOrder');

const FAMILIES = new Set(['trigger', 'data', 'condition', 'loop', 'action', 'ia', 'visualization', 'validation', 'output']);

function isFamilyBrick(brickId) {
  return FAMILIES.has(String(brickId || ''));
}

/**
 * @param {import('../FlowExecutor').FlowExecutor} executor
 * @param {Object} step
 * @param {Object} context
 * @param {Object} flow
 * @param {Object} extras
 */
async function dispatchFamily(executor, step, context, flow, extras = {}) {
  const family = String(step.brickId || '');
  const config = { ...(step.config || {}) };

  switch (family) {
    case 'trigger':
      return runTrigger(context, config);
    case 'data':
      return runData(executor, context, config, flow);
    case 'condition':
      return executor.runLogicIf(config, context, extras.canvasNode || null);
    case 'loop':
      return executor.runLoop(config, context, extras.canvasNode || null);
    case 'action':
      if (config.insertable || config.subFlowId || config.subTemplateId) {
        return runSubAgent(executor, flow, config, context, extras);
      }
      return runAction(executor, flow, config, context, extras);
    case 'ia':
      return runIa(executor, flow, config, context, extras);
    case 'visualization':
      return runVisualization(executor, flow, config, context, extras);
    case 'validation':
      if (config.subFlowId || config.subTemplateId) {
        return runSubAgent(executor, flow, config, context, extras);
      }
      if (hasValidationHow(config)) {
        return runValidationHow(config, context);
      }
      return executor.runHumanDocReview(flow, config, context, extras);
    case 'output':
      return runOutput(executor, flow, config, context, extras);
    default:
      throw new Error(`Famille inconnue : ${family}`);
  }
}

function runTrigger(context, config) {
  const mode = String(config.mode || 'button');
  const payload = (context && context.trigger && context.trigger.payload) || {};
  return {
    ok: true,
    type: 'trigger-event',
    mode,
    trigger: context.trigger,
    message: context.message,
    blockEvent: payload.blockEvent || null,
    blockId: payload.blockId || '',
    hookSurface: payload.hookSurface || payload.executionSurface || '',
    openScope: payload.openScope || config.openScope || '',
    openTarget: payload.openTarget || config.openTarget || '',
    buttonTarget: payload.buttonTarget || config.buttonTarget || ''
  };
}

const VIZ_SELECT_LABELS = {
  modal: 'Modal (run)',
  panel: 'Panneau droit',
  tab: 'Onglet dédié',
  config: 'Onglet Configuration',
  configuration: 'Onglet Configuration',
  app: 'App (page layout)',
  menu: 'Barre de menu',
  nav: 'App · nav',
  data: 'App · data',
  aside: 'App · aside',
  tabs: 'App · onglets',
  palette: 'Palette — bouton'
};

function hookKindOf(surface, config) {
  const s = String(surface || '').trim();
  const widget = String((config && (config.vizWidget || config.hookKind)) || '').trim();
  if ((widget === 'checkbox' || widget === 'list') && (!s || s === 'panel' || s === 'config' || s === 'menu')) {
    return widget;
  }
  if (s === 'configuration') return 'page';
  if (s === 'panel' || s === 'config' || s === 'menu') return 'list';
  if (s === 'tab' || s === 'modal' || s === 'app') return 'page';
  if (s === 'palette') return 'button';
  if (s) return 'page';
  return '';
}

function readContextPath(previous, path) {
  const p = String(path || '').trim();
  if (!p || !previous || typeof previous !== 'object') return '';
  const ns = previous.__ns && typeof previous.__ns === 'object' ? previous.__ns : {};
  const dot = p.indexOf('.');
  if (dot > 0) {
    const slug = p.slice(0, dot);
    const key = p.slice(dot + 1);
    const bag = ns[slug];
    if (bag && typeof bag === 'object' && bag[key] != null && bag[key] !== '') {
      return String(bag[key]);
    }
  }
  if (previous[p] != null && previous[p] !== '') return String(previous[p]);
  const last = p.split('.').pop();
  if (last && previous[last] != null && previous[last] !== '') return String(previous[last]);
  return '';
}

function triggerModeOfNode(node) {
  if (!node) return 'button';
  const mode = String((node.config && node.config.mode) || 'button').toLowerCase();
  if (mode === 'http') return 'webhook';
  if (mode === 'block' || mode === 'select' || mode === 'import') return 'block';
  if (mode === 'open' || mode === 'load' || mode === 'mount' || mode === 'appear') return 'open';
  if (mode === 'webhook' || mode === 'cron') return mode;
  if (mode === 'chat' || mode === 'message') return 'chat';
  return 'button';
}

function isTriggerLike(node) {
  if (!node) return false;
  const id = String(node.brickId || '');
  return node.kind === 'trigger' || id === 'trigger' || id === 'manual-trigger' || id === 'cron-trigger';
}

function ancestorTriggers(flow, nodeId) {
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const want = String(nodeId || '');
  const found = [];
  const seen = {};
  function walk(id) {
    const key = String(id || '');
    if (!key || seen[key]) return;
    seen[key] = true;
    nodes.forEach((n) => {
      if (!n || !n.id) return;
      const outs = allOutgoingIds(n).map(String);
      if (outs.indexOf(key) === -1) return;
      if (isTriggerLike(n)) found.push(n);
      walk(n.id);
    });
  }
  walk(want);
  return found;
}

function vizRoleFromGraph(flow, node, config) {
  const triggers = ancestorTriggers(flow, node && node.id);
  if (triggers.some((t) => triggerModeOfNode(t) !== 'block')) return 'apply';
  if (triggers.some((t) => triggerModeOfNode(t) === 'block')) return 'choose';
  return String((config && config.vizRole) || 'apply').trim() || 'apply';
}

function chooseVizNode(flow) {
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const chooses = nodes.filter((n) => {
    if (!n || n.brickId !== 'visualization') return false;
    return vizRoleFromGraph(flow, n, n.config) === 'choose';
  });
  const editorHang = { panel: 1, config: 1, configuration: 1, tab: 1, menu: 1, modal: 1, palette: 1 };
  return chooses.find((n) => String(n.slug || '').toLowerCase() === 'choix_hook')
    || chooses.find((n) => {
      const surface = String((n.config && n.config.surface) || '').trim();
      return !surface || !editorHang[surface];
    })
    || chooses[0]
    || null;
}

async function loadVizPageFields(flow, config, context) {
  const schemaSlug = String((config && (config.schemaSlug || config.collectionPreset)) || '').trim();
  const collectionId = String((config && config.collectionId) || '').trim();
  const explicit = Array.isArray(config && config.fields) ? config.fields : [];
  if (!schemaSlug && !collectionId && !explicit.length) return { fields: [], values: {}, name: '' };

  const {
    loadAtelierCollection,
    ensureAtelierCollection,
    latestAtelierRecord,
    defaultsFromFields
  } = require('../atelierPresets');
  const { normalizeFields } = require('../../collection-contract/collectionFields');

  let pack = null;
  if (schemaSlug || collectionId) {
    pack = await loadAtelierCollection(flow.entrepriseId, {
      collectionId,
      presetId: schemaSlug,
      schemaSlug,
      flowId: flow._id || flow.id
    });
    if (!pack && schemaSlug) {
      pack = await ensureAtelierCollection(flow.entrepriseId, schemaSlug);
    }
  }

  const fields = explicit.length
    ? normalizeFields(explicit)
    : (pack && Array.isArray(pack.fields) ? pack.fields : []);
  if (!fields.length) return { fields: [], values: {}, name: '', pack };

  const record = (pack && pack.record)
    || (pack && pack.collectionId
      ? await latestAtelierRecord(
        flow.entrepriseId,
        pack.collectionId,
        flow._id || flow.id,
        pack.schemaSlug || schemaSlug
      )
      : null);
  const values = { ...defaultsFromFields(fields) };
  const prev = (context && context.previous) || {};
  fields.forEach((field) => {
    if (!field || !field.key) return;
    const fromPrev = prev[field.key];
    if (fromPrev !== undefined && fromPrev !== null && String(fromPrev).trim() !== '') {
      values[field.key] = fromPrev;
    } else if (record && record[field.key] !== undefined) {
      values[field.key] = record[field.key];
    }
  });
  return {
    fields,
    values,
    name: (pack && pack.name) || '',
    pack,
    schemaSlug: (pack && pack.schemaSlug) || schemaSlug
  };
}

function runValidationHow(config, context) {
  const fieldType = normalizeFieldType((config && config.fieldType) || 'text');
  const commitWhen = normalizeCommitWhen((config && config.commitWhen) || 'change');
  return {
    ok: true,
    type: 'validation-how',
    fieldType,
    commitWhen,
    success: true,
    message: (context && context.message) || null
  };
}

async function runVisualization(executor, flow, config, context, extras = {}) {
  const { isLegacyVizConfig, runProjectViz } = require('../vizBlock');
  const node = (extras && extras.canvasNode) || null;
  if (!isLegacyVizConfig(config)) {
    const { portsOf } = require('../vizInputs');
    const { resolveSlotNonEmpty } = require('../inputMapping');
    const wired = portsOf(flow, node, context);
    function mapped(slot, fallback) {
      const fromMap = resolveSlotNonEmpty(executor, config, slot, context);
      return fromMap || fallback || '';
    }
    return runProjectViz(config, context, {
      reflexion: mapped('reflexion', wired.reflexion),
      affichage: mapped('affichage', wired.affichage),
      vue: mapped('vue', ''),
      affichageId: mapped('affichageId', '')
    });
  }
  const role = vizRoleFromGraph(flow, node, config);
  const payload = (context && context.trigger && context.trigger.payload) || {};
  const prev = (context && context.previous) || {};
  const choose = chooseVizNode(flow);
  const fromParent = String(
    payload.executionSurface
    || payload.hookSurface
    || prev.executionSurface
    || prev.hookSurface
    || ''
  ).trim();
  const fromBound = readContextPath(prev, config && config.valueField);
  const fromChooseExec = String((choose && choose.config && (
    choose.config.executionSurface || choose.config.chosenSurface
  )) || '').trim();
  const fromConfig = role === 'choose'
    ? ''
    : String((config && (config.executionSurface || config.surface)) || '').trim();
  const surface = fromParent || fromBound || fromChooseExec || fromConfig;
  const fromLabelBound = readContextPath(prev, config && config.labelField);
  const label = fromLabelBound
    || String((config && config.label) || '').trim()
    || String((choose && choose.config && choose.config.label) || '').trim()
    || (VIZ_SELECT_LABELS[surface] || surface);
  const hooked = !!surface;
  const ownSurface = String((config && (config.executionSurface || config.surface)) || '').trim();
  if (isConfigSurface(ownSurface) || isConfigSurface(surface)) {
    const tab = configTabFromFlow(flow);
    const selected = readSelectedValues(flow);
    const valueBag = { ...selected };
    if (config && config.values && typeof config.values === 'object') {
      Object.assign(valueBag, config.values);
    }
    return {
      type: 'visualization',
      vizRole: 'apply',
      surface: 'configuration',
      label: label || 'Configuration',
      hookKind: 'page',
      vizWidget: 'page',
      fields: tab.fields,
      chosenValues: Object.keys(selected),
      hookMounted: true,
      success: true,
      value: valueBag,
      values: selected,
      html: '',
      css: '',
      __writeMode: (config && config.writeMode) || 'merge'
    };
  }

  try {
    const { composeVizHtml } = require('../vizMount');
    const { loadVizLayoutsForFlow } = require('../vizHtmlTemplate');
    const pack = await loadVizLayoutsForFlow(flow);
    const layouts = pack && pack.layouts ? pack.layouts : pack;
    const mounted = composeVizHtml(flow, node, config, Object.assign({}, context, {
      __vizLayouts: layouts,
      __vizCharte: pack && pack.charte
    }));
    if (mounted && mounted.html) {
      return {
        type: 'visualization',
        vizRole: role,
        surface: mounted.surface || surface || 'app',
        label: mounted.label || label,
        hookKind: mounted.hookKind || 'page',
        vizWidget: mounted.vizWidget || String((config && config.vizWidget) || '').trim(),
        fields: [],
        chosenValues: Array.isArray(config && config.chosenValues)
          ? config.chosenValues.map((v) => String(v || '').trim()).filter(Boolean)
          : [],
        hookMounted: true,
        success: true,
        value: {},
        html: mounted.html,
        css: mounted.css || '',
        hooks: mounted.hooks || [],
        vizNav: mounted.vizNav || null,
        collectionId: mounted.collectionId || '',
        itemsCount: mounted.itemsCount,
        __waitingApp: !!(mounted.vizNav && (mounted.vizNav.views
          || (mounted.vizNav.hooks && Object.keys(mounted.vizNav.hooks).some((k) => (
            mounted.vizNav.hooks[k] && mounted.vizNav.hooks[k].views
          ))))),
        __writeMode: (config && config.writeMode) || 'merge'
      };
    }
  } catch (err) {
    console.warn('vizMount:', err && err.message);
  }

  const hookKind = hookKindOf(surface, config);
  let html = String(prev.html || prev.HTML || '');
  let css = String(prev.css || prev.CSS || '');
  let fields = [];
  let pageValues = null;

  if (hookKind === 'page' && role === 'apply') {
    const page = await loadVizPageFields(flow, config, context);
    if (page.fields && page.fields.length) {
      const { renderAtelierPage } = require('../atelierPage');
      const shell = surface === 'modal' || surface === 'tab' ? surface : 'page';
      const formHtml = renderAtelierPage({
        title: label || page.name || 'Page',
        instructions: String((config && config.instructions) || '').trim()
          || (surface === 'modal'
            ? 'Renseignez les champs, puis validez.'
            : 'Champs de cet onglet. Le type décide du widget.'),
        fields: page.fields,
        values: page.values,
        shell
      });
      if (!html) html = formHtml;
      fields = page.fields;
      pageValues = page.values;
    }
  }

  const vizSlug = String((node && node.slug) || '').trim();
  const hookBag = (() => {
    try {
      const { hookValueMap, vizKeyOf, findVizEntry } = require('../hookValue');
      const map = hookValueMap(flow);
      const key = vizSlug || (node ? vizKeyOf(node) : '');
      return (key && map[key]) || findVizEntry(map, (node && node.name) || key);
    } catch (_) {
      return null;
    }
  })();
  const valueBag = hookBag && hookBag.value && typeof hookBag.value === 'object'
    ? { ...hookBag.value }
    : {};
  if (config && config.values && typeof config.values === 'object') {
    Object.assign(valueBag, config.values);
  }
  if (pageValues && typeof pageValues === 'object') {
    valueBag.__page = pageValues;
  }

  const chosenValues = Array.isArray(config && config.chosenValues)
    ? config.chosenValues.map((v) => String(v || '').trim()).filter(Boolean)
    : [];
  if (chosenValues.length) valueBag.chosenValues = chosenValues;

  const result = {
    type: 'visualization',
    vizRole: role,
    surface,
    label,
    hookKind,
    vizWidget: String((config && config.vizWidget) || hookKind || '').trim(),
    fields: Array.isArray(config && config.fields) ? config.fields : [],
    chosenValues,
    hookMounted: hooked,
    success: hooked,
    value: valueBag,
    html,
    css,
    fields,
    values: pageValues,
    __writeMode: (config && config.writeMode) || 'merge'
  };

  if (hookKind === 'page' && role === 'apply' && surface === 'modal' && fields.length) {
    const runId = extras.runId != null ? String(extras.runId) : '';
    result.__waitingHuman = true;
    result.type = 'atelier-pause';
    result.atelier = true;
    result.title = label || 'Modal';
    result.instructions = String((config && config.instructions) || 'Renseignez les champs, puis validez.').trim();
    result.draftHtml = html;
    result.reviewUrl = runId
      ? `pages/agent-human-review.php?runId=${encodeURIComponent(runId)}`
      : null;
  }

  return result;
}

function toDataMessage(msg, provider, channel, extra = {}) {
  return asDataTable(msg, {
    provider,
    channel: channel || provider,
    ...extra
  });
}

function triggerAccountFromContext(context) {
  const payload = (context && context.trigger && context.trigger.payload) || {};
  const message = (context && context.message) || {};
  const meta = (message && message.metadata) || {};
  return {
    instanceId: String(payload.instanceId || message.instanceId || '').trim(),
    pageId: String(payload.pageId || message.pageId || meta.pageId || '').trim(),
    accountRef: String(payload.accountRef || message.accountRef || meta.accountRef || '').trim(),
    channel: String(
      (context && context.options && context.options.channel) ||
      (context && context.channel) ||
      ''
    ).toLowerCase()
  };
}

function isLiveConnectorTrigger(context) {
  const mode = String((context && context.trigger && context.trigger.mode) || '').toLowerCase();
  return mode === 'polling' || mode === 'webhook';
}

/** Lancement manuel / lot N>1 : relire le connecteur. Événement live 1 mail : passthrough. */
function dataWantsConnectorFetch(config, context) {
  if (!String((config && config.instanceId) || '').trim()) return false;
  if (!isLiveConnectorTrigger(context)) return true;
  const pollByCount = !config || config.pollByCount !== false;
  const limit = Number(config && (config.pollLimit != null ? config.pollLimit : config.limit));
  return pollByCount && Number.isFinite(limit) && limit > 1;
}

function dataConfigMatchesTrigger(config, triggerAccount) {
  const provider = String((config && config.provider) || '').toLowerCase();
  if (provider !== 'mail' && provider !== 'facebook' && provider !== 'http') return true;
  const t = triggerAccount || {};
  const cfgInst = String((config && config.instanceId) || '').trim();
  const cfgPage = String((config && config.pageId) || '').trim();
  const cfgRef = String((config && config.accountRef) || '').trim();
  if (t.channel && (t.channel === 'mail' || t.channel === 'facebook' || t.channel === 'http')) {
    if (provider !== t.channel) return false;
  }
  const hasTriggerAccount = !!(t.instanceId || t.pageId || t.accountRef);
  const hasNodeAccount = !!(cfgInst || cfgPage || cfgRef);
  if (!hasTriggerAccount) return true;
  if (!hasNodeAccount) return true;
  if (cfgInst && t.instanceId) return cfgInst === t.instanceId;
  if (cfgPage && t.pageId) return cfgPage === t.pageId;
  if (cfgRef && t.accountRef) return cfgRef === t.accountRef;
  return false;
}

function withIoDebug(output, request, response) {
  const next = output && typeof output === 'object' ? output : emptyDataTable();
  const fromCursor = response && response.debug ? response.debug : null;
  next.debug = {
    request: (fromCursor && fromCursor.request) || request || null,
    response: (fromCursor && fromCursor.response) || response || null
  };
  const err = (response && response.error)
    || (fromCursor && fromCursor.response && fromCursor.response.error)
    || next.error;
  if (err) next.error = String(err);
  return next;
}

function looksLikeMailRows(list) {
  return Array.isArray(list) && list.some((row) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
    return !!(row.to || row.body || row.subject || row.mail || row.liste_mail);
  });
}

function tableFromCompose(prepared) {
  const src = prepared && typeof prepared === 'object' ? prepared : {};
  const rendered = String(src.rendered == null ? '' : src.rendered);
  const zones = src.zones && typeof src.zones === 'object' ? src.zones : {};
  const rows = rowsFromComposeResult({ ...src, ...zones, zones });
  const hasZoneValue = Object.keys(zones).some((k) => {
    const v = zones[k];
    if (Array.isArray(v)) return v.length > 0;
    return v != null && String(v).trim() !== '';
  });
  const emptyNote = 'Aucun champ à interpoler : l’action laisse passer le flux.';
  const emptyMode = src.mode === 'empty' && !rows.length;
  const emptyError = !rows.length && src.error && /Aucun champ à interpoler/.test(String(src.error));
  if (emptyMode || emptyError) {
    return {
      type: 'compose-result',
      success: true,
      mode: 'empty',
      prepared: true,
      result: src.result,
      prompt: src.prompt || '',
      rendered: '',
      zones: {},
      channel: src.channel,
      note: emptyError ? emptyNote : (src.note || emptyNote),
      __durable: Array.isArray(src.__durable) ? src.__durable : [],
      debug: src.debug || {
        request: { templates: src.prompt ? { prompt: src.prompt } : {} }
      }
    };
  }
  const error = src.error || null;
  const fallback = (!rows.length && !error && hasZoneValue)
    ? [{
      ...zones,
      rendered
    }]
    : rows;
  const bag = asDataTable(error ? [] : fallback, {
    success: !error,
    empty: !!error || !fallback.length,
    error,
    note: error || src.note || undefined,
    mode: src.mode,
    prepared: true,
    result: src.result,
    prompt: src.prompt,
    rendered,
    zones,
    channel: src.channel,
    __durable: Array.isArray(src.__durable) ? src.__durable : [],
    debug: src.debug || {
      request: { templates: src.prompt ? { prompt: src.prompt } : {} }
    }
  });
  const mailRows = looksLikeMailRows(src.to) ? src.to : (looksLikeMailRows(fallback) ? fallback : null);
  if (mailRows) {
    bag.to = mailRows;
    bag.items = mailRows;
    bag.item = mailRows[0];
    bag.itemsCount = mailRows.length;
    bag.length = mailRows.length;
  }
  return bag;
}

async function fetchFromInstance(executor, context, config, provider) {
  const instanceId = String(config.instanceId || '').trim();
  const request = {
    provider,
    instanceId: instanceId || null,
    accountRef: String(config.accountRef || '').trim() || null,
    entrepriseId: context.entrepriseId || null,
    mailbox: String(config.mailbox || '').trim() || null,
    pollByCount: config.pollByCount !== false,
    pollLimit: config.pollLimit != null ? config.pollLimit : config.limit,
    pollByDate: config.pollByDate === true,
    unseenOnly: config.unseenOnly === true,
    fromContains: String(config.fromContains || '') || null,
    subjectContains: String(config.subjectContains || '') || null,
    kinds: Array.isArray(config.kinds) ? config.kinds : [],
    triggerMode: context.trigger && context.trigger.mode
  };
  if (!instanceId || !executor || !executor.database) {
    return withIoDebug(emptyDataTable({
      provider,
      channel: provider,
      fetched: true,
      empty: true,
      error: 'instanceId manquant',
      note: 'Aucun compte (instanceId) sur le bloc Entrées.'
    }), request, { error: 'instanceId manquant' });
  }
  const { ConnectorInstanceService } = require('../../connectors/ConnectorInstanceService');
  const { ConnectorRuntime } = require('../../connectors/ConnectorRuntime');
  const svc = new ConnectorInstanceService(executor.database);
  const connectorHint = provider === 'mail'
    ? 'mail-in'
    : (provider === 'facebook' ? 'facebook' : (provider === 'http' ? 'http-generic' : ''));
  let instance = await svc.resolve(instanceId, context.entrepriseId, {
    accountRef: config.accountRef,
    pageId: config.pageId,
    mailbox: config.mailbox,
    connectorId: connectorHint
  });
  if (!instance) {
    return withIoDebug(emptyDataTable({
      provider,
      channel: provider,
      instanceId,
      fetched: true,
      empty: true,
      error: 'instance introuvable',
      note: 'Instance connecteur introuvable pour cet identifiant / cette entité.'
    }), request, { error: 'instance introuvable', instanceId, accountRef: request.accountRef, entrepriseId: context.entrepriseId });
  }
  request.connectorId = instance.connectorId;
  request.instanceName = instance.name || null;
  request.accountRef = (instance.settings && instance.settings.accountRef) || request.accountRef;
  request.resolvedId = instance._id || 'synthetic';
  const mailbox = String(config.mailbox || '').trim();
  if (mailbox) {
    instance = {
      ...instance,
      settings: { ...(instance.settings || {}), mailbox }
    };
  }
  if (provider === 'mail') {
    const { overlayMailInstanceFromDataConfig } = require('../../connectors/mail-query-helper');
    instance = overlayMailInstanceFromDataConfig(instance, config);
    request.mailbox = (instance.settings && instance.settings.mailbox) || request.mailbox;
    request.pollLimit = (instance.settings && instance.settings.pollLimit) || request.pollLimit;
  }
  const runtime = new ConnectorRuntime(executor.database);
  const result = await runtime.ingestPoll(instance);
  const { messageMatchesKinds } = require('../dataContracts');
  const kinds = Array.isArray(config.kinds) ? config.kinds : [];
  const messages = (result.messages || []).filter((msg) => messageMatchesKinds(msg, kinds));
  const channel = providerFromConnectorId(instance.connectorId) || provider;
  const cursor = result.cursor || {};
  const response = {
    note: cursor.note || cursor.error || null,
    rawCount: cursor.count != null ? cursor.count : (result.messages || []).length,
    matched: messages.length,
    kinds,
    ...(cursor.debug && cursor.debug.response ? cursor.debug.response : {}),
    error: cursor.error || null
  };
  if ((response.mailboxExists === 0 || response.mailboxExists === false) && !response.error) {
    response.error = 'Boîte IMAP introuvable';
  }
  const reqOut = (cursor.debug && cursor.debug.request)
    ? { ...request, ...cursor.debug.request }
    : request;
  if (!messages.length) {
    return withIoDebug(emptyDataTable({
      provider,
      channel,
      instanceId,
      fetched: true,
      passthrough: false,
      error: response.error || undefined,
      note: cursor.note || cursor.error || 'Aucun mail trouvé.'
    }), reqOut, response);
  }
  return withIoDebug(toDataMessage({ items: messages }, provider, channel, {
    instanceId,
    fetched: true,
    passthrough: false,
    note: cursor.note || undefined
  }), reqOut, response);
}

function parseJsonPayload(raw) {
  const text = String(raw == null ? '' : raw).trim();
  if (!text) return { text: '', json: null, items: [] };
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return { text, json: parsed, items: parsed };
    }
    if (parsed && typeof parsed === 'object') {
      const items = Array.isArray(parsed.items)
        ? parsed.items
        : (Array.isArray(parsed.intentions) ? parsed.intentions : [parsed]);
      return {
        text: String(parsed.text || parsed.body || parsed.message || text),
        json: parsed,
        items
      };
    }
    return { text: String(parsed), json: parsed, items: [{ text: String(parsed) }] };
  } catch {
    return { text, json: null, items: [{ text }] };
  }
}

function getDocModelService() {
  try {
    const { getModelService } = require('../../../modules/agent-documentaire/service-container');
    return getModelService();
  } catch {
    return null;
  }
}

function typeFromV3Field(f) {
  const raw = String((f && (f.typeRef || f.uiType || f.type)) || 'text');
  const aliases = {
    string: 'text',
    Texte: 'text',
    TextArea: 'textarea',
    Lien: 'url',
    Number: 'number',
    Boolean: 'boolean',
    Date: 'date',
    DateTime: 'datetime',
    Fichier: 'file',
    Image: 'image',
    Couleur: 'color',
    Enum: 'enum',
    Connection: 'connection',
    Secret: 'secret'
  };
  return aliases[raw] || String(raw || 'text').toLowerCase() || 'text';
}

function fieldEnum(f) {
  if (!f || typeof f !== 'object') return [];
  if (Array.isArray(f.enum) && f.enum.length) return f.enum.map(String);
  if (Array.isArray(f.allowedValues) && f.allowedValues.length) return f.allowedValues.map(String);
  const fromVal = f.validation && f.validation.allowedValues;
  const fromOv = f.validationOverrides && f.validationOverrides.allowedValues;
  if (Array.isArray(fromVal) && fromVal.length) return fromVal.map(String);
  if (Array.isArray(fromOv) && fromOv.length) return fromOv.map(String);
  return [];
}

function flattenV3Element(el, fields) {
  const values = el && el.values && typeof el.values === 'object' ? el.values : null;
  const src = values || (el && typeof el === 'object' ? el : {});
  const row = { id: String((el && (el._id || el.id)) || src.id || '') };
  const keys = fields.length
    ? fields.map((f) => f.key).filter(Boolean)
    : Object.keys(src).filter((k) => !['_id', 'id', 'values', 'createdAt', 'updatedAt', 'entrepriseId'].includes(k));
  keys.forEach((k) => {
    if (src[k] !== undefined) row[k] = src[k];
    else if (el && el[k] !== undefined) row[k] = el[k];
  });
  return row;
}

function mapCollectionModel(model, elements) {
  if (!model) return null;
  const fields = (Array.isArray(model.fields) ? model.fields : [])
    .map((f) => {
      const mapped = {
        key: String((f && (f.name || f.key)) || ''),
        label: String((f && (f.label || f.name || f.key)) || ''),
        type: typeFromV3Field(f),
        table: !!(f && f.table),
        unit: String((f && (f.unit || (f.validationOverrides && f.validationOverrides.unit))) || ''),
        required: !!(f && f.required)
      };
      const choices = fieldEnum(f);
      if (choices.length) {
        mapped.enum = choices;
        if (mapped.type === 'text' || mapped.type === 'string') mapped.type = 'enum';
      }
      return mapped;
    })
    .filter((f) => f.key);
  const rawRows = Array.isArray(elements)
    ? elements
    : (Array.isArray(model.variants)
      ? model.variants
      : (Array.isArray(model.items) ? model.items : (Array.isArray(model.elements) ? model.elements : [])));
  return {
    modelName: String(model.name || model.slug || model.namespace || ''),
    modelFields: fields,
    modelRows: sortCollectionRows(rawRows).map((row) => flattenV3Element(row, fields)),
    collectionId: String(model._id || model.id || ''),
    collectionNamespace: String(model.slug || model.namespace || ''),
    referenceFields: Array.isArray(model.referenceFields) ? model.referenceFields : []
  };
}

async function loadV3Collection(entrepriseId, config) {
  const id = String((config && config.collectionId) || '').trim();
  const slug = String((config && config.collectionNamespace) || '').trim();
  if (!id && !slug) return null;
  try {
    const database = require('../../../config/database');
    const { ObjectId } = require('mongodb');
    const db = await database.getEntrepriseDb(entrepriseId);
    if (!db) return null;
    let col = null;
    if (id && ObjectId.isValid(id) && String(id).length === 24) {
      col = await db.collection('collections').findOne({ _id: new ObjectId(id) });
    }
    if (!col && slug) {
      col = await db.collection('collections').findOne({ slug })
        || await db.collection('collections').findOne({ name: slug });
    }
    if (!col && slug) {
      try {
        const { migrateV1ModelsToV3 } = require('../../../modules/doc-template/services/V1ModelMigrationService');
        await migrateV1ModelsToV3(db, entrepriseId);
      } catch (migrateErr) {
        console.warn('Migration V1 → V3 (runtime):', migrateErr.message);
      }
      col = await db.collection('collections').findOne({ slug })
        || await db.collection('collections').findOne({ name: slug });
    }
    if (!col) return null;
    const colId = collectionIdOf(col) || String(col._id);
    let elements = await db.collection(`collection_data_${colId}`).find({}).toArray();
    let fieldsModel = col;
    const parentId = parentIdOf(col);
    if (parentId) {
      let parent = null;
      if (ObjectId.isValid(parentId) && String(parentId).length === 24) {
        parent = await db.collection('collections').findOne({ _id: new ObjectId(parentId) });
      }
      if (!parent) {
        parent = await db.collection('collections').findOne({ _id: parentId })
          || await db.collection('collections').findOne({ slug: parentId })
          || await db.collection('collections').findOne({ name: parentId });
      }
      if (parent) {
        const parentColId = collectionIdOf(parent) || String(parent._id);
        const parentElements = sortCollectionRows(
          await db.collection(`collection_data_${parentColId}`).find({}).toArray()
        );
        fieldsModel = { ...col, fields: mergeCollectionFields(parent.fields, col.fields) };
        elements = joinSatelliteElements(parentElements, elements, parent.fields, col.fields);
      }
    }
    return mapCollectionModel(fieldsModel, elements);
  } catch (err) {
    console.warn('Collection V3:', err.message);
    return null;
  }
}

async function loadV1Collection(namespace) {
  const ns = String(namespace || '').trim();
  if (!ns) return null;
  const svc = getDocModelService();
  if (!svc) return null;
  try {
    return mapCollectionModel(await svc.getModel(ns));
  } catch {
    return null;
  }
}

function emitJsonModel(config) {
  const fields = Array.isArray(config.modelFields) ? config.modelFields : [];
  const rows = Array.isArray(config.modelRows) ? config.modelRows : [];
  const items = rows.map((row) => (row && typeof row === 'object' ? { ...row } : {}));
  const firstKey = fields[0] && fields[0].key;
  const firstRow = items[0] || null;
  const asIntentions = looksLikeIntentionList(items);
  const firstText = asIntentions
    ? ''
    : (firstRow
      ? String((firstRow.text != null && firstRow.text !== '')
        ? firstRow.text
        : (firstKey && firstRow[firstKey] != null ? firstRow[firstKey] : ''))
      : '');
  const extra = {
    provider: 'json',
    channel: 'json',
    resourceType: asIntentions ? 'intentions' : undefined,
    name: asIntentions ? String(config.modelName || 'Liste d’intentions') : undefined,
    text: firstText,
    subject: asIntentions
      ? String(config.modelName || 'Liste d’intentions')
      : ((firstRow && firstRow.subject) || String(config.modelName || 'Liste')),
    json: items,
    intentions: asIntentions ? items : undefined,
    modelFields: fields,
    modelName: String(config.modelName || ''),
    schemaSlug: String(config.schemaSlug || ''),
    payload: JSON.stringify(items, null, 2)
  };
  const colId = String(config.collectionId || '').trim();
  if (colId) extra.collectionId = colId;
  const colNs = String(config.collectionNamespace || '').trim();
  if (colNs) extra.collectionNamespace = colNs;
  return asDataTable(items, extra);
}

async function loadAtelierListCollection(entrepriseId, config) {
  const {
    getAtelierPreset,
    ensureAtelierCollection,
    listAtelierRows,
    hookScopeOf
  } = require('../atelierPresets');
  const presetId = String((config && config.presetId) || '').trim();
  const slug = String((config && config.collectionNamespace) || '').trim();
  let id = '';
  const fromPreset = getAtelierPreset(presetId);
  if (fromPreset && fromPreset.kind === 'list') id = fromPreset.id;
  else if (slug === 'atelier-hook' || slug === 'hook') id = 'hook';
  else if (slug.indexOf('atelier-') === 0) {
    const raw = getAtelierPreset(slug.slice('atelier-'.length));
    if (raw && raw.kind === 'list') id = raw.id;
  }
  if (!id || !entrepriseId) return null;
  const pack = await ensureAtelierCollection(entrepriseId, id);
  if (!pack) return null;
  let rows = await listAtelierRows(entrepriseId, pack.collectionId);
  const scope = String((config && config.hookScope) || '').trim().toLowerCase();
  if (scope === 'app' || scope === 'editor') {
    rows = (rows || []).filter((row) => hookScopeOf(row && row.surface, row) === scope);
  }
  return mapCollectionModel({
    _id: pack.collectionId,
    slug: pack.slug,
    name: pack.name,
    fields: pack.fields
  }, rows);
}

async function loadPresetAsCollection(entrepriseId, presetId) {
  const bundle = await ensurePresetCollection(entrepriseId, presetId || 'mail');
  if (!bundle || !bundle.collection) return null;
  return mapCollectionModel(bundle.collection, bundle.elements);
}

function applyCollectionReadFilter(mapped, config, executor, context) {
  const src = mapped && typeof mapped === 'object' ? mapped : {};
  const matchField = String((config && (config.matchField || config.keyField)) || '').trim();
  const matchValue = resolveCollectionMatchValue(executor, config, context, matchField);
  const rows = filterCollectionRows(
    src.modelRows,
    matchField,
    matchValue,
    config && config.readMode
  );
  return { ...src, modelRows: rows };
}

async function runJsonData(config, flow, executor, context) {
  const bound = resolveJsonCollectionRef(flow, config);
  const cfg = {
    ...(config || {}),
    collectionId: bound.collectionId || String((config && config.collectionId) || '').trim(),
    collectionNamespace: bound.collectionNamespace || String((config && config.collectionNamespace) || '').trim()
  };
  const entrepriseId = flow && flow.entrepriseId;
  const presetId = String((cfg.presetId) || '').trim();
  let schemaSlug = String((cfg.schemaSlug) || '').trim();
  if (!schemaSlug && String(cfg.collectionNamespace || '') === 'atelier-design-page-web') {
    schemaSlug = 'design';
  }
  let mapped = null;
  if (entrepriseId && schemaSlug) {
    try {
      const { loadSchemaFieldsAsCollection } = require('../atelierPresets');
      mapped = await loadSchemaFieldsAsCollection(entrepriseId, schemaSlug);
    } catch (err) {
      console.warn('Schéma atelier:', err.message);
    }
  }
  if (!mapped) {
    mapped = (entrepriseId && (await loadV3Collection(entrepriseId, cfg)))
      || (await loadV1Collection(cfg.collectionNamespace));
  }
  if (!mapped && entrepriseId) {
    mapped = await loadAtelierListCollection(entrepriseId, config);
  }
  if (!mapped && entrepriseId && presetId) {
    mapped = await loadPresetAsCollection(entrepriseId, presetId);
  }
  if (mapped) return emitJsonModel(applyCollectionReadFilter({ ...cfg, ...mapped }, cfg, executor, context));
  const fields = Array.isArray(config.modelFields) ? config.modelFields : [];
  const rows = Array.isArray(config.modelRows) ? config.modelRows : [];
  if (fields.length || rows.length) {
    return emitJsonModel(applyCollectionReadFilter(config, config, executor, context));
  }
  const parsed = parseJsonPayload(config.payload || config.rawText || '');
  const items = parsed.items.length ? parsed.items : (parsed.text ? [{ text: parsed.text }] : []);
  const matchField = String((config && (config.matchField || config.keyField)) || '').trim();
  const matchValue = resolveCollectionMatchValue(executor, config, context, matchField);
  const filtered = filterCollectionRows(items, matchField, matchValue, config && config.readMode);
  return asDataTable(filtered, {
    provider: 'json',
    channel: 'json',
    text: parsed.text,
    json: parsed.json,
    payload: String(config.payload || config.rawText || '')
  });
}

async function runDatabaseData(executor, config, flow) {
  const source = String(config.dbSource || config.source || 'intentions').toLowerCase();
  const entrepriseId = flow && flow.entrepriseId;
  const presetId = String(config.presetId || (source === 'intention-preset' || source === 'preset' ? 'mail' : '') || '').trim();

  if (entrepriseId && (source === 'intention-preset' || source === 'preset')) {
    const mapped = await loadPresetAsCollection(entrepriseId, presetId || 'mail');
    if (mapped) {
      return emitJsonModel({
        ...config,
        ...mapped,
        provider: 'json'
      });
    }
  }

  let intentions = [];
  let resolvedSource = source;
  let resolvedPreset = presetId || null;

  if (source === 'intention-preset' || source === 'preset') {
    const preset = getPreset(presetId || 'mail');
    intentions = preset ? preset.intentions : [];
    resolvedSource = 'intention-preset';
    resolvedPreset = preset ? preset.id : String(presetId || 'mail');
  } else if (source === 'intentions' || source === 'agent-intentions') {
    const flowId = flow && (flow._id || flow.id);
    if (executor && executor.brickConfig && flowId) {
      const doc = await executor.brickConfig.getConfig(String(flowId), 'analyse-intention');
      const cfg = (doc && doc.config) || {};
      intentions = Array.isArray(cfg.intentions) ? cfg.intentions : [];
    }
    resolvedSource = 'intentions';
    if (!intentions.length) {
      const fallback = getPreset('mail');
      intentions = fallback ? fallback.intentions : [];
      resolvedSource = 'intentions-default';
    }
  } else {
    return emptyDataTable({
      provider: 'database',
      channel: 'database',
      note: `Source base inconnue : ${source}`
    });
  }

  const list = normalizeIntentions(intentions);
  return asDataTable(list, {
    provider: 'database',
    channel: 'database',
    resourceType: 'intentions',
    name: 'Liste d’intentions',
    text: '',
    subject: resolvedSource === 'intention-preset' ? `Preset ${resolvedPreset || ''}` : 'Intentions de l’agent',
    json: list,
    intentions: list,
    source: resolvedSource,
    presetId: resolvedPreset
  });
}

function looksLikeJsonCollectionData(config) {
  const cfg = config || {};
  if (String(cfg.collectionId || '').trim()) return true;
  if (String(cfg.collectionNamespace || '').trim()) return true;
  if (String(cfg.presetId || '').trim()) return true;
  if (String(cfg.schemaSlug || '').trim()) return true;
  if (Array.isArray(cfg.modelFields) && cfg.modelFields.length) return true;
  if (Array.isArray(cfg.modelRows) && cfg.modelRows.length) return true;
  return false;
}

function resolveDataReadProvider(config) {
  const raw = String((config && config.provider) || '').trim().toLowerCase();
  const hasInstance = !!String((config && config.instanceId) || '').trim();
  if (raw === 'collection') return 'json';
  if (raw === 'json' || raw === 'flow' || raw === 'flux' || raw === 'database') return raw;
  if (raw === 'mail' || raw === 'facebook' || raw === 'http') {
    if (!hasInstance && looksLikeJsonCollectionData(config)) return 'json';
    return raw;
  }
  if (!raw && hasInstance) return 'mail';
  if (!raw || looksLikeJsonCollectionData(config)) return 'json';
  return raw;
}

async function runData(executor, context, config, flow) {
  const provider = resolveDataReadProvider(config);

  if (provider === 'json') {
    return runJsonData(config, flow, executor, context);
  }
  if (provider === 'flow' || provider === 'flux') {
    const { readFlowInput } = require('../flowImport');
    return readFlowInput(context, config);
  }
  if (provider === 'database') {
    return runDatabaseData(executor, config, flow);
  }

  const triggerAccount = triggerAccountFromContext(context);
  const matchesTrigger = dataConfigMatchesTrigger(config, triggerAccount);
  const wantsFetch = dataWantsConnectorFetch(config, context);

  // Événement live (1 mail) : garder le message injecté. Lancer manuel / lot N : relire IMAP.
  if (
    context.message && typeof context.message === 'object' &&
    matchesTrigger && !wantsFetch
  ) {
    return withIoDebug(toDataMessage(context.message, provider, context.channel || provider, {
      passthrough: true
    }), {
      provider,
      triggerMode: context.trigger && context.trigger.mode,
      passthrough: true
    }, {
      reason: 'passthrough — événement live, pas de relecture IMAP',
      itemsCount: Array.isArray(context.message.items) ? context.message.items.length : 1
    });
  }

  const hasTriggerAccount = !!(triggerAccount.instanceId || triggerAccount.pageId || triggerAccount.accountRef);
  if (hasTriggerAccount && !matchesTrigger && (provider === 'mail' || provider === 'facebook' || provider === 'http')) {
    return emptyDataTable({
      provider,
      channel: provider,
      note: 'Autre compte — ce bloc Entrées n’est pas celui du déclencheur.'
    });
  }

  if (provider === 'mail' || provider === 'facebook' || provider === 'http') {
    try {
      const fetched = await fetchFromInstance(executor, context, config, provider);
      if (fetched) return fetched;
    } catch (err) {
      return withIoDebug(emptyDataTable({
        provider,
        channel: provider,
        error: err.message,
        note: `Lecture connecteur impossible : ${err.message}`
      }), {
        provider,
        instanceId: String(config.instanceId || '') || null,
        pollLimit: config.pollLimit,
        triggerMode: context.trigger && context.trigger.mode
      }, { error: err.message, stack: String(err.stack || '').split('\n').slice(0, 6) });
    }
    return withIoDebug(emptyDataTable({
      provider,
      channel: provider,
      note: 'Aucun message en contexte — déclenchez via webhook connecteur, ou lancez avec une instance qui a des données.'
    }), {
      provider,
      instanceId: String(config.instanceId || '') || null,
      wantsFetch,
      triggerMode: context.trigger && context.trigger.mode
    }, { error: 'fetchFromInstance a renvoyé null' });
  }

  throw new Error(`Provider données inconnu : ${provider}`);
}

async function runIa(executor, flow, config, context, extras) {
  const writeMode = String((config && config.writeMode) || 'merge').toLowerCase() === 'replace'
    ? 'replace'
    : 'merge';
  const result = await executor.runIaExecute(flow, config || {}, context, extras || {});
  if (result && typeof result === 'object') result.__writeMode = writeMode;
  return result;
}


async function runSubAgent(executor, flow, config, context, extras = {}) {
  const { AgentFlowService } = require('../AgentFlowService');
  const flowService = new AgentFlowService(executor.database);
  const subFlowId = String((config && config.subFlowId) || '').trim();
  const subTemplateId = String((config && config.subTemplateId) || '').trim();
  const envelope = extras.canvasNode || null;
  let sub = null;
  let localInner = null;
  if (subFlowId) sub = await flowService.getFlowById(subFlowId);
  if (!sub && subTemplateId && flow.entrepriseId) {
    sub = await flowService.findByTemplateId(flow.entrepriseId, subTemplateId);
  }
  if (!sub) {
    const {
      isLocalInsertable,
      innerNodesOf,
      buildSyntheticSubFlow,
      innerEntryNodeIds
    } = require('../innerSubAgent');
    if (!envelope || !isLocalInsertable(envelope)) {
      throw new Error('Sous-agent introuvable. Créez-le depuis Agents IA (console).');
    }
    const canvas = (flow.canvas && Array.isArray(flow.canvas.nodes)) ? flow.canvas.nodes : [];
    localInner = innerNodesOf(canvas, envelope.id);
    if (!localInner.length) {
      throw new Error('Sous-agent local vide. Dépliez-le et ajoutez des blocs, ou sauvez-le.');
    }
    sub = buildSyntheticSubFlow(flow, envelope, localInner);
    sub.__localInner = true;
    sub.__startNodeIds = innerEntryNodeIds(localInner);
  }
  if (!sub.__localInner && String(sub._id) === String(flow._id)) {
    throw new Error('Un agent ne peut pas s’importer lui-même.');
  }
  const { prepareSubAgentFlow, hookValueMap } = require('../hookValue');
  const { visibleHooks, ensureFlowHooks } = require('../hookList');
  const hookValues = (config && (config.hookValues || config.hook)) || {};
  const target = sub.__localInner ? sub : prepareSubAgentFlow(sub, hookValues);
  if (!sub.__localInner) applyChildChoices(target, config && config.childChoices);
  ensureFlowHooks(flow);
  ensureFlowHooks(target);
  const familyHooks = visibleHooks(target, { parent: flow });
  const child = await executor.execute(target, {
    triggerMode: 'subagent',
    triggeredBy: extras.triggeredBy || null,
    triggerPayload: {
      parentFlowId: String(flow._id || ''),
      parentRunId: extras.runId || '',
      hookSurface: String((config && (config.executionSurface || config.hookSurface)) || '').trim(),
      executionSurface: String((config && config.executionSurface) || '').trim(),
      hookValues,
      hook: hookValues,
      hooks: familyHooks,
      blockEvent: 'run',
      blockId: extras.nodeId || (envelope && envelope.id) || '',
      message: context.message,
      previous: context.previous,
      startNodeIds: sub.__startNodeIds || undefined
    }
  });
  const fresh = sub.__localInner ? null : await flowService.getFlowById(sub._id);
  const exportsMap = (fresh && fresh.exports) || (sub.exports) || {};
  const preferred = String((config && (config.exportName || config.name)) || '').trim();
  const names = Object.keys(exportsMap);
  const firstName = (preferred && exportsMap[preferred])
    ? preferred
    : (exportsMap.hook ? 'hook' : (exportsMap.chrome ? 'chrome' : (names[0] || '')));
  const first = firstName ? exportsMap[firstName] : null;
  const extraExport = {};
  if (first && typeof first === 'object') {
    Object.keys(first).forEach((k) => {
      if (['html', 'css', 'surface', 'label', 'updatedAt', 'type', 'success', 'provider', 'preview'].indexOf(k) >= 0) return;
      extraExport[k] = first[k];
    });
  }
  if (sub.__localInner) {
    const steps = Array.isArray(child && child.steps) ? child.steps : [];
    const last = steps.slice().reverse().find((s) => s && s.status === 'completed' && s.output && typeof s.output === 'object');
    if (last && last.output) {
      Object.keys(last.output).forEach((k) => {
        if (k === 'type' || String(k).indexOf('__') === 0) return;
        extraExport[k] = last.output[k];
      });
    }
  }
  const hook = hookValueMap(target);
  if (child && child.status === 'waiting_human') {
    const paused = (Array.isArray(child.steps) ? child.steps : [])
      .find((s) => s && s.status === 'waiting_human');
    const output = (paused && paused.output) || {};
    return {
      __waitingHuman: true,
      type: 'subagent-pause',
      title: sub.name || 'Sous-agent',
      instructions: output.instructions || ('Validez le sous-agent « ' + (sub.name || '') + ' ».'),
      subFlowId: sub.__localInner ? '' : String(sub._id),
      local: !!sub.__localInner,
      subRunId: child._id ? String(child._id) : '',
      exportName: firstName || null,
      html: first && first.html,
      css: first && first.css,
      exports: exportsMap,
      hook,
      hooks: familyHooks,
      ...extraExport,
      ...output
    };
  }
  return {
    type: 'subagent-result',
    success: !!(child && child.status === 'completed'),
    subFlowId: sub.__localInner ? '' : String(sub._id),
    local: !!sub.__localInner,
    subRunId: child && child._id ? String(child._id) : '',
    status: child && child.status,
      exportName: firstName || null,
      html: first && first.html,
      css: first && first.css,
      surface: first && first.surface,
      label: first && first.label,
      hookMounted: !!(first && first.surface),
      exports: exportsMap,
      hook,
      hooks: familyHooks,
      ...extraExport
    };
  }

async function runAction(executor, flow, config, context, extras) {
  const cfg = normalizeActionConfig(config);
  const op = String(cfg.actionId || '').toLowerCase();
  const entrepriseId = flow.entrepriseId;
  const writeMode = cfg.writeMode || 'merge';

  let result;
  if (op === 'ia.compose' || op === 'ia.generate' || op === 'ia.intention' || op === 'analyse-intention' || op === 'analyse.run') {
    const { foldVizMapsIntoCompose, vizNodesForAction } = require('../vizMapCompose');
    const composeCfg = foldVizMapsIntoCompose(cfg, vizNodesForAction(flow, cfg, extras));
    result = tableFromCompose(executor.prepareCompose(composeCfg, context));
    const vizId = String((cfg && (cfg.visualizationId || cfg.productionTemplateId)) || '').trim();
    if (vizId && result) {
      const { renderProductionTemplate, getProductionTemplate } = require('../productionTemplates');
      const zones = (result.zones && typeof result.zones === 'object') ? result.zones : {};
      const html = renderProductionTemplate(vizId, { ...result, ...zones });
      if (html) {
        result.html = html;
        result.visualizationId = vizId;
        const prod = getProductionTemplate(vizId);
        if (prod && prod.title) result.visualizationTitle = prod.title;
      }
    }
    if (result && (result.html == null || result.html === '')) {
      const prev = (context && context.previous) || {};
      result.html = String(prev.html || prev.HTML || '');
      if (!result.css) result.css = String(prev.css || prev.CSS || '');
    }
    if (cfg.templateId) {
      const bound = await executor.boundTemplate(flow, cfg, context);
      if (bound && (bound.html || bound.text)) {
        result.html = bound.html || bound.text;
        result.templateId = bound.templateId || cfg.templateId;
      }
    }
  } else if (op === 'route-intention' || op === 'route.resolve') {
    result = await executor.runRouteIntention(flow, cfg, context);
  } else if (op === 'table.group' || op === 'table.group-by') {
    const { runTableGroup } = require('../tableGroup');
    result = await runTableGroup(executor, flow, cfg, context);
  } else if (op === 'table.unique-to' || op === 'table.destinataires' || op === 'table.unique-destinataire') {
    const { runTableUniqueTo } = require('../tableGroup');
    result = await runTableUniqueTo(executor, flow, cfg, context);
  } else if (op === 'http' || op === 'emit.http') {
    result = await executor.runHttpEmit(entrepriseId, cfg, context);
  } else if (op === 'backup' || op === 'backup.run') {
    result = await executor.runDataBackup(entrepriseId, cfg, context);
  } else if (op === 'mail.save-attachments' || op === 'mail-save-attachments') {
    result = await executor.runMailSaveAttachments(entrepriseId, cfg, context);
  } else if (op === 'mail.delete' || op === 'mail-delete') {
    result = await executor.runMailDelete(entrepriseId, cfg, context);
  } else if (op === 'mail.mark-seen' || op === 'mail.mark-unseen' || op === 'mail.move') {
    result = await executor.runMailImapAction(entrepriseId, cfg, context, op);
  } else if (op === 'mail.pick' || op === 'facebook.pick') {
    result = await executor.runPickFields(cfg, context, op);
  } else if (op === 'facebook.hide-comment' || op === 'facebook.like' || op === 'facebook.delete') {
    result = await executor.runFacebookAction(entrepriseId, cfg, context, op);
  } else if (op === 'surface.hook') {
    const { resolveSlot, resolveSlotNonEmpty } = require('../inputMapping');
    const surface = resolveSlotNonEmpty(executor, cfg, 'surface', context)
      || String(cfg.surface || '').trim()
      || 'tab';
    const label = resolveSlotNonEmpty(executor, cfg, 'label', context) || surface;
    const htmlSlot = resolveSlot(executor, cfg, 'html', context);
    const cssSlot = resolveSlot(executor, cfg, 'css', context);
    const html = htmlSlot.mapped ? String(htmlSlot.value == null ? '' : htmlSlot.value) : '';
    const css = cssSlot.mapped ? String(cssSlot.value == null ? '' : cssSlot.value) : '';
    result = {
      type: 'surface-hook',
      surface,
      label,
      hookMounted: true,
      success: true,
      html,
      css
    };
  } else {
    throw new Error(`Opération action inconnue : ${op}`);
  }

  if (result && typeof result === 'object') {
    result.__writeMode = writeMode;
  }
  if (isChoiceAction(config)) {
    result = applyChoiceToResult(result, config);
  }
  return attachOutputFunctions(result, cfg);
}

async function hydrateOutputConfig(executor, context, config) {
  const next = { ...(config || {}) };
  const instanceId = String(next.instanceId || '').trim();
  if (!instanceId || !executor || !executor.database) return next;
  try {
    const { ConnectorInstanceService } = require('../../connectors/ConnectorInstanceService');
    const svc = new ConnectorInstanceService(executor.database);
    const instance = await svc.resolve(instanceId, context.entrepriseId, {
      accountRef: next.accountRef,
      pageId: next.pageId,
      connectorId: next.connectorId
        || (String(next.provider || '').toLowerCase() === 'mail' ? 'mail-out' : '')
    });
    if (!instance) return next;
    const settings = instance.settings || {};
    if (!String(next.accountRef || '').trim() && settings.accountRef) {
      next.accountRef = String(settings.accountRef);
    }
    if (!String(next.pageId || '').trim() && settings.pageId) {
      next.pageId = String(settings.pageId);
    }
    if (!String(next.emitUrl || '').trim() && settings.emitUrl) {
      next.emitUrl = String(settings.emitUrl);
    }
    if (!String(next.provider || '').trim()) {
      const p = providerFromConnectorId(instance.connectorId);
      next.provider = p === 'http' ? 'webhook' : (p || next.provider);
    }
  } catch {
    // instance synthétique (mail-out-account:…, fb-page:…) : accountRef / pageId déjà sur le nœud
  }
  return next;
}

function incomingMappedFunctionIds(flow, outputId, context) {
  const want = String(outputId || '').trim();
  if (!want) return [];
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const running = runningWriteAction(flow, outputId, context);
  const ids = [];
  nodes.forEach((n) => {
    if (!n || n.brickId !== 'action') return;
    if (running && String(n.id) !== String(running.id)) return;
    const nexts = allOutgoingIds(n).map(String);
    if (nexts.indexOf(want) < 0) return;
    const fn = n.config && n.config.outputMaps && n.config.outputMaps[want]
      ? String(n.config.outputMaps[want].functionId || '').trim()
      : '';
    if (fn) ids.push(fn);
  });
  return ids;
}

async function runOutput(executor, flow, config, context, extras = {}) {
  const hydrated = await hydrateOutputConfig(executor, context, config);
  const outputId = (extras && extras.canvasNode && extras.canvasNode.id)
    || (extras && extras.nodeId)
    || (config && config.id)
    || '';
  const cfg = applyResolvedOutputFunction(hydrated, context, {
    outputId,
    incomingFunctionIds: incomingMappedFunctionIds(flow, outputId, context)
  });
  const connectorId = String(cfg.connectorId || '').toLowerCase();
  let provider = String(cfg.provider || (connectorId === 'collection' ? 'collection' : '')).toLowerCase();
  if (!provider) {
    if (String(cfg.collectionId || '').trim()
      || String(cfg.collectionNamespace || '').trim()
      || (Array.isArray(cfg.modelFields) && cfg.modelFields.length)) {
      provider = 'collection';
    } else {
      provider = 'mail';
    }
  }
  const entrepriseId = flow.entrepriseId;

  if (provider === 'collection' || connectorId === 'collection') {
    return writeCollectionOutput(executor, flow, mergeIncomingWriteMap(flow, outputId, cfg, context), context);
  }
  if (provider === 'flow' || provider === 'flux' || connectorId === 'flow' || connectorId === 'flux') {
    const { writeFlowExport } = require('../flowExport');
    return writeFlowExport(executor, flow, cfg, context);
  }
  if (provider === 'parametre' || provider === 'parameter' || provider === 'self'
      || connectorId === 'parametre' || connectorId === 'parameter' || connectorId === 'self') {
    const { writeParameterExport } = require('../flowExport');
    return writeParameterExport(executor, flow, cfg, context);
  }
  if (provider === 'mail') {
    return executor.runMailOut(entrepriseId, cfg, context);
  }
  if (provider === 'facebook') {
    const action = String(cfg.action || 'reply').toLowerCase();
    const operation = action === 'publish' ? 'emit.publish' : 'emit.reply';
    return executor.runFacebookOut(entrepriseId, cfg, context, operation);
  }
  if (provider === 'webhook' || provider === 'http') {
    return executor.runHttpEmit(entrepriseId, cfg, context);
  }
  if (provider === 'disk') {
    const fs = require('fs');
    const path = require('path');
    const filePath = String(cfg.path || '').trim();
    if (!filePath) throw new Error('Sortie disque : chemin requis');
    let content =
      executor.readContextField(context, 'editedHtml') ||
      executor.readContextField(context, 'draftHtml') ||
      executor.readContextField(context, 'body') ||
      executor.readContextField(context, 'text') ||
      (context.message && context.message.text) ||
      '';
    if (cfg.templateId) {
      const bound = await executor.boundTemplate({ entrepriseId }, cfg, context);
      if (bound) content = bound.html || bound.text || content;
    }
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, String(content), 'utf8');
    return {
      type: 'output-disk-result',
      success: true,
      provider: 'disk',
      path: filePath,
      bytes: Buffer.byteLength(String(content), 'utf8')
    };
  }

  throw new Error(`Provider sortie inconnu : ${provider}`);
}

module.exports = {
  FAMILIES,
  isFamilyBrick,
  dispatchFamily,
  tableFromCompose,
  runData,
  resolveDataReadProvider
};
