/**
 * Entrées du bloc Visualisation.
 * Réflexion = lien porté par la sortie Stream. Affichage = les autres liens.
 * Fichier : backend/core/agent-flow/vizInputs.js
 */

const { incomingNodes, nodeNextIds, nodeNextFalseIds, nodeNextPortIds } = require('./flowGraph');

function textOf(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

function rowLine(row) {
  if (row == null || row === '') return '';
  if (typeof row !== 'object') return textOf(row);
  const cells = row.cells && typeof row.cells === 'object' ? row.cells : row;
  return Object.keys(cells)
    .filter((key) => key !== 'index' && key !== 'cells' && cells[key] != null && cells[key] !== '' && typeof cells[key] !== 'object')
    .map((key) => `${key}: ${cells[key]}`)
    .join(' · ');
}

function bagOf(previous, node) {
  const slug = String((node && node.slug) || '').trim();
  const ns = previous && previous.__ns && typeof previous.__ns === 'object' ? previous.__ns : {};
  if (slug && ns[slug] && typeof ns[slug] === 'object') return ns[slug];
  return null;
}

function displayText(bag) {
  if (!bag || typeof bag !== 'object') return textOf(bag);
  const kind = String(bag.type || '');
  if (kind === 'logic-if-result' || kind === 'logic-case-result' || kind === 'trigger-event') return '';
  const posted = textOf(bag.affichage);
  if (posted) return posted;
  const direct = textOf(bag.response) || textOf(bag.text) || textOf(bag.prompt);
  if (direct) return direct;
  if (Array.isArray(bag.items) && bag.items.length) {
    return bag.items.slice(0, 8).map(rowLine).filter(Boolean).join('\n');
  }
  return '';
}

function messageText(context) {
  const message = context && context.message;
  if (!message) return '';
  if (typeof message === 'string') return message.trim();
  return textOf(message.text) || textOf(message.response);
}

function wants(source, targetId) {
  const want = String(targetId || '');
  return {
    reflexion: nodeNextPortIds(source, 'stream').indexOf(want) !== -1,
    affichage: nodeNextIds(source).concat(nodeNextFalseIds(source)).indexOf(want) !== -1
  };
}

function edgeInput(source, targetId) {
  const hit = wants(source, targetId);
  if (hit.reflexion && !hit.affichage) return 'reflexion';
  return 'affichage';
}

function portsOf(flow, vizNode, context) {
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const previous = (context && context.previous) || {};
  const targetId = vizNode && vizNode.id;
  let reflexion = '';
  let affichage = '';
  let posted = '';
  let sawAffichage = false;
  incomingNodes(nodes, targetId).forEach((source) => {
    const bag = bagOf(previous, source);
    const hit = wants(source, targetId);
    const field = textOf(bag && bag.affichage);
    if (field) posted = field;
    if (hit.reflexion) {
      const piece = textOf(bag && bag.stream);
      if (piece) reflexion = piece;
    }
    if (hit.affichage || !hit.reflexion) {
      sawAffichage = true;
      const piece = displayText(bag);
      if (piece) affichage = piece;
    }
  });
  if (posted) affichage = posted;
  if (sawAffichage && !affichage) affichage = messageText(context);
  return { reflexion, affichage };
}

module.exports = { portsOf, edgeInput, displayText };
