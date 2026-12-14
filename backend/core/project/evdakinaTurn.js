/**
 * Un message du lobby lance le flux Evdakina.
 * Le cas et les vues viennent des lignes lues par le bloc Schémas.
 * La bulle affichée vient d'un bloc Visualisation. Sans lui, pas de réponse.
 * Le run démarre tout de suite : le canvas suit les blocs pendant qu'ils tournent.
 * Fichier : backend/core/project/evdakinaTurn.js
 */

const database = require('../../config/database');
const { AgentFlowService } = require('../agent-flow/AgentFlowService');
const { FlowExecutor } = require('../agent-flow/FlowExecutor');

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function textOf(output) {
  if (!output) return '';
  if (typeof output === 'string') return output.trim();
  const response = output.response || output.text || output.reply || '';
  return String(response || '').trim();
}

function clipText(value, max) {
  const text = String(value == null ? '' : value).trim();
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function rowLine(row) {
  if (row == null || row === '') return '';
  if (typeof row !== 'object') return String(row).trim();
  const cells = row.cells && typeof row.cells === 'object' ? row.cells : row;
  return Object.keys(cells)
    .filter((key) => key !== 'index' && key !== 'cells' && cells[key] != null && cells[key] !== '' && typeof cells[key] !== 'object')
    .map((key) => `${key}: ${cells[key]}`)
    .join(' · ');
}

function pushLine(list, value, max) {
  const text = clipText(value, max);
  if (text && !list.includes(text)) list.push(text);
}

function traceStep(output) {
  const flux = [];
  const response = [];
  if (!output || typeof output !== 'object') {
    pushLine(response, textOf(output), 800);
    return { flux, response };
  }
  pushLine(flux, output.prompt, 800);
  if (output.rendered !== output.prompt) pushLine(flux, output.rendered, 800);
  const mapped = output.__mapped;
  if (mapped && typeof mapped === 'object') {
    Object.keys(mapped).forEach((key) => {
      const slot = mapped[key];
      const value = slot && typeof slot === 'object' ? slot.value : slot;
      if (value != null && value !== '') pushLine(flux, `${key}: ${value}`, 300);
    });
  }
  const incoming = Array.isArray(output.__incomingTables) ? output.__incomingTables : [];
  incoming.forEach((table) => {
    (Array.isArray(table.items) ? table.items : []).slice(0, 12).forEach((row) => {
      pushLine(flux, rowLine(row), 300);
    });
  });
  pushLine(response, textOf(output), 800);
  rowsOf(output).slice(0, 12).forEach((row) => pushLine(response, rowLine(row), 300));
  return { flux, response };
}

function rowsOf(output) {
  if (!output || typeof output !== 'object') return [];
  const rows = output.items || output.modelRows || output.json;
  return Array.isArray(rows) ? rows : [];
}

function nodesOf(flow) {
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const byId = {};
  nodes.forEach((node) => {
    if (node && node.id) byId[node.id] = node;
  });
  return byId;
}

function shownText(output) {
  if (!output || typeof output !== 'object') return '';
  const kind = String(output.type || '');
  if (kind !== 'visualization' && kind !== 'atelier-pause') return '';
  const value = output.value && typeof output.value === 'object' ? output.value : {};
  const affichage = String(output.affichage || value.affichage || '').trim();
  if (affichage) return clipText(affichage, 800);
  const html = String(output.html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (html) return clipText(html, 800);
  if (typeof output.value === 'string') return clipText(output.value, 800);
  if (value && typeof value === 'object') {
    return clipText(value.response || value.text || value.reply || '', 800);
  }
  return '';
}

function shownSteps(flow, traced) {
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const byId = {};
  nodes.forEach((node) => {
    if (!node) return;
    if (node.id) byId[node.id] = node;
    if (node.slug) byId[node.slug] = node;
  });
  const out = [];
  traced.forEach((step) => {
    const node = byId[step.id] || {};
    const output = step.output;
    const kind = output && String(output.type || '');
    const isViz = node.brickId === 'visualization'
      || kind === 'visualization'
      || kind === 'atelier-pause';
    if (!isViz) return;
    const text = shownText(output);
    if (!text) return;
    out.push({
      from: node.name || 'Visualisation',
      text,
      exit: '',
      handoff: false
    });
  });
  return out;
}

function caseName(text, rows) {
  const lines = String(text || '').split('\n').map((line) => line.trim()).filter(Boolean);
  const named = rows.map((row) => ({
    nom: String((row && (row.nom || row.name)) || '').trim(),
    row
  })).filter((item) => item.nom);
  const hit = named.find((item) => lines.some((line) => fold(line) === fold(item.nom)));
  return hit ? hit.nom : (lines[0] || '');
}

function resultOf(flow, run, pinned) {
  const byId = nodesOf(flow);
  const steps = ((run && run.steps) || []).map((step) => {
    const node = byId[step.stepId] || {};
    const trace = traceStep(step.output);
    return {
      id: node.slug || step.stepId || '',
      title: node.name || step.brickId || 'Étape',
      detail: textOf(step.output),
      flux: trace.flux,
      response: trace.response,
      output: step.output || null
    };
  });
  const schemas = steps.find((step) => step.id === 'schemas');
  const analyse = steps.find((step) => step.id === 'analyse');
  const rows = rowsOf(schemas && schemas.output);
  const cas = caseName(analyse && analyse.detail, rows);
  const row = rows.find((item) => fold(item.nom || item.name) === fold(cas)) || null;
  const vues = String((row && row.vues) || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const projet = !!(row && fold(row.nom || row.name) === 'projet');
  const workspace = {
    cas: row ? String(row.nom || row.name) : (cas || ''),
    vues,
    title: (projet && pinned && pinned.name) || (row ? String(row.nom || row.name) : cas)
  };
  if (projet && pinned) {
    workspace.projet = {
      nom: pinned.name || '',
      type: '',
      rattache: true,
      emplacement: ''
    };
  }
  return {
    exit: workspace.cas,
    project: projet ? (pinned || null) : null,
    created: false,
    steps: shownSteps(flow, steps),
    workspace,
    run: {
      flowId: String((flow && (flow._id || flow.id)) || ''),
      runId: String((run && (run._id || run.id)) || ''),
      steps: steps.map((step) => ({
        id: step.id,
        title: step.title,
        detail: step.detail,
        flux: step.flux,
        response: step.response
      })),
      workspace
    }
  };
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitRun(service, runId) {
  const started = Date.now();
  while (Date.now() - started < 120000) {
    const run = await service.getRunById(runId);
    if (!run) throw fail(502, 'Run introuvable');
    if (run.status && run.status !== 'running') return run;
    await wait(400);
  }
  throw fail(504, 'Evdakina trop longue');
}

async function turn({ entrepriseId, message, pinned, onRun, suite }) {
  const text = String(message || '').trim();
  if (!text) throw fail(400, 'Message vide');
  await database.connect();
  const service = new AgentFlowService(database);
  const flow = await service.findByTemplateId(entrepriseId, 'pool:evdakina');
  if (!flow) throw fail(404, 'Le flux Evdakina est introuvable');
  const executor = new FlowExecutor(database);
  const run = await executor.start(flow, {
    triggerMode: 'chat',
    triggeredBy: 'lobby',
    triggerPayload: { text, channel: 'chat', suite: suite ? 'oui' : '' }
  });
  const flowId = String(flow._id || flow.id || '');
  const runId = String((run && (run._id || run.id)) || '');
  if (typeof onRun === 'function') onRun({ flowId, runId });
  const finished = await waitRun(service, runId);
  if (!finished || finished.status === 'failed') {
    throw fail(502, (finished && finished.error) || 'Evdakina indisponible');
  }
  return resultOf(flow, finished, pinned || null);
}

module.exports = { resultOf, turn };
