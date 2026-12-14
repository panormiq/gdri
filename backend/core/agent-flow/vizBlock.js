/**
 * Bloc Visualisation du cas projet.
 * Mode projet : l'entrée Affichage porte le résultat, l'entrée Réflexion le stream.
 * Mode agent : template simple dans une popup, le temps d'une validation.
 * Un template déjà choisi (visualizationId) reste l'ancien chemin.
 */

const brick = require('./bricks/visualization/flow-node.json');

function schemaProps() {
  const op = brick.operations && brick.operations['visualization.run'];
  const schema = op && op.configSchema;
  return (schema && schema.properties) || {};
}

function enumOf(key) {
  const prop = schemaProps()[key] || {};
  return Array.isArray(prop.enum) ? prop.enum.map((item) => String(item)) : [];
}

function projectOf(config) {
  const allowed = enumOf('project');
  const id = String((config && config.project) || '').trim();
  const fallback = String((schemaProps().project && schemaProps().project.default) || allowed[0] || 'projet');
  return { id: allowed.indexOf(id) !== -1 ? id : fallback };
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isLegacyVizConfig(config) {
  const id = String((config && (config.visualizationId || config.productionTemplateId)) || '').trim();
  return !!id;
}

function vizModeOf(config) {
  return String((config && config.vizMode) || '').trim() === 'agent' ? 'agent' : 'projet';
}

function displayTypeOf(config) {
  const allowed = enumOf('displayType');
  const raw = String((config && config.displayType) || '').trim().toLowerCase();
  if (allowed.indexOf(raw) !== -1) return raw;
  return String((schemaProps().displayType && schemaProps().displayType.default) || allowed[0] || '');
}

function readBag(bag, key) {
  if (!bag || typeof bag !== 'object' || !key) return undefined;
  if (!Object.prototype.hasOwnProperty.call(bag, key)) return undefined;
  if (bag[key] == null) return undefined;
  const text = String(bag[key]).trim();
  return text ? bag[key] : undefined;
}

function chatOf(config, context) {
  const raw = String((config && config.chat) || '').trim();
  const prev = (context && context.previous) || {};
  const msg = (context && context.message) || {};
  if (raw) {
    const fromPrev = readBag(prev, raw);
    if (fromPrev !== undefined) return String(fromPrev);
    const fromMsg = readBag(msg, raw);
    if (fromMsg !== undefined) return String(fromMsg);
    return raw;
  }
  const text = readBag(msg, 'text');
  if (text !== undefined) return String(text);
  const prevText = readBag(prev, 'text');
  if (prevText !== undefined) return String(prevText);
  const prevChat = readBag(prev, 'chat');
  if (prevChat !== undefined) return String(prevChat);
  return '';
}

function paramOf(config, key) {
  return String((config && config[key]) || '').trim();
}

function projectNameOf(config) {
  return projectOf(config).id;
}

function varRows(config) {
  const list = Array.isArray(config && config.vars) ? config.vars : [];
  const values = config && config.varValues && typeof config.varValues === 'object' ? config.varValues : {};
  return list.filter((row) => row && row.key).map((row) => ({
    key: String(row.key),
    label: String(row.label || row.key),
    value: values[row.key] == null ? '' : String(values[row.key])
  }));
}

function popupHtml(title, template, rows, project) {
  const body = rows.map((row) => (
    `<p><strong>${escapeHtml(row.label)}</strong> ${escapeHtml(row.value)}</p>`
  )).join('');
  const lead = template ? `<p>${escapeHtml(template)}</p>` : '';
  return `<article class="agent-viz-popup" data-viz-mode="agent" data-project="${escapeHtml(project)}"><h2>${escapeHtml(title)}</h2><p data-viz-project="1">${escapeHtml(project)}</p>${lead}${body}</article>`;
}

function projectHtml(project, displayType, page, method, chat, reflexion, affichage, vue, affichageId) {
  const bits = [
    `<p data-viz-project="1">${escapeHtml(project)}</p>`,
    `<p data-viz-display="${escapeHtml(displayType)}">${escapeHtml(displayType)}</p>`
  ];
  if (vue) bits.push(`<p data-viz-vue="${escapeHtml(vue)}">${escapeHtml(vue)}</p>`);
  if (affichageId) bits.push(`<p data-viz-affichage-id="${escapeHtml(affichageId)}">${escapeHtml(affichageId)}</p>`);
  if (page) bits.push(`<p data-viz-page="${escapeHtml(page)}">${escapeHtml(page)}</p>`);
  if (method) bits.push(`<p data-viz-method="${escapeHtml(method)}">${escapeHtml(method)}</p>`);
  if (chat) bits.push(`<p data-viz-chat="1">${escapeHtml(chat)}</p>`);
  if (reflexion) bits.push(`<p data-viz-stream="1">${escapeHtml(reflexion)}</p>`);
  if (affichage) bits.push(`<div data-viz-affichage="1">${escapeHtml(affichage)}</div>`);
  return `<article class="agent-viz-projet" data-viz-mode="projet" data-project="${escapeHtml(project)}">${bits.join('')}</article>`;
}

function runProjectViz(config, context, ports) {
  const mode = vizModeOf(config);
  const project = projectNameOf(config);
  const chat = chatOf(config, context);
  const wired = ports && typeof ports === 'object' ? ports : {};
  const reflexion = String(wired.reflexion || (config && config.reflexion) || '').trim();
  const affichage = String(wired.affichage || (config && config.affichage) || '').trim();
  const vue = String(wired.vue || (config && config.vue) || '').trim();
  const affichageId = String(wired.affichageId || (config && config.affichageId) || '').trim();
  if (mode === 'agent') {
    const title = paramOf(config, 'popupTitle') || 'Validation';
    const template = paramOf(config, 'popupTemplate');
    const rows = varRows(config);
    return {
      type: 'visualization',
      vizMode: 'agent',
      project,
      surface: 'modal',
      displayType: '',
      chat,
      page: '',
      method: '',
      label: title,
      template,
      vars: rows,
      html: popupHtml(title, template, rows, project),
      css: '',
      hookMounted: true,
      success: true,
      value: { vizMode: 'agent', project, template, vars: rows, chat },
      __writeMode: 'merge'
    };
  }
  const knownViews = enumOf('displayType');
  const displayType = knownViews.indexOf(vue) !== -1 ? vue : displayTypeOf(config);
  const page = paramOf(config, 'page');
  const method = paramOf(config, 'method');
  return {
    type: 'visualization',
    vizMode: 'projet',
    project,
    surface: displayType,
    displayType,
    vue,
    affichageId,
    chat,
    page,
    method,
    label: project,
    reflexion,
    affichage,
    html: projectHtml(project, displayType, page, method, chat, reflexion, affichage, vue, affichageId),
    css: '',
    hookMounted: true,
    success: true,
    value: { vizMode: 'projet', project, displayType, vue, affichageId, chat, page, method, reflexion, affichage },
    __writeMode: 'merge'
  };
}

module.exports = {
  projectOf,
  isLegacyVizConfig,
  vizModeOf,
  displayTypeOf,
  projectNameOf,
  chatOf,
  runProjectViz
};
