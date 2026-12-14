/**
 * Étapes : le canvas d'agent, réduit à la zone visible, avec le run en cours.
 * Classes et pastilles : agent-node, is-run-*, agent-node-run-badge, agent-run-status.
 * Fichier : frontend/assets/js/agent-flow/project-workflow-where.js
 */
(function (global) {
  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
  }

  function brickOf(bricks, id) {
    return (Array.isArray(bricks) ? bricks : []).find((brick) => brick.id === id) || null;
  }

  function itemsOf(workflow, bricks) {
    const blocks = workflow && Array.isArray(workflow.blocks) ? workflow.blocks : [];
    if (blocks.length) {
      return blocks.map((block) => {
        const brick = brickOf(bricks, block.brickId);
        const emoji = (brick && brick.canvas && brick.canvas.iconEmoji) || '🔧';
        return {
          id: block.id,
          title: String(block.title || '').trim() || (brick && brick.name) || block.brickId,
          kind: (brick && brick.kind) || 'action',
          brickId: block.brickId,
          emoji,
          x: Number(block.x) || 0,
          y: Number(block.y) || 0
        };
      });
    }
    return ((workflow && workflow.steps) || []).map((step, index) => ({
      id: step.id,
      title: step.title || 'Étape',
      kind: 'action',
      brickId: '',
      emoji: '🔧',
      x: 36,
      y: 36 + index * 110
    }));
  }

  function marked(items, cursor) {
    const list = Array.isArray(items) ? items : [];
    const known = !!(cursor && list.some((item) => item.id === cursor.id));
    const index = known ? list.findIndex((item) => item.id === cursor.id) : -1;
    const status = known ? String(cursor.status || '') : '';
    return list.map((item, at) => {
      let mark = '';
      if (status && at < index) mark = 'completed';
      else if (status && at === index) mark = status;
      return Object.assign({}, item, { mark });
    });
  }

  function badge(status, error) {
    if (status === 'running') {
      return ' <span class="agent-node-run-badge"><span class="agent-busy-spin" aria-hidden="true"></span>en cours</span>';
    }
    if (status === 'failed') {
      return ' <span class="agent-node-run-badge">' + escapeHtml(String(error || 'erreur').slice(0, 32)) + '</span>';
    }
    if (status === 'completed') return ' <span class="agent-node-run-badge">ok</span>';
    if (status === 'cancelled') return ' <span class="agent-node-run-badge">annulé</span>';
    if (status === 'waiting_human') return ' <span class="agent-node-run-badge">validation</span>';
    return '';
  }

  function statusBar(nodes) {
    const current = nodes.find((node) => node.mark === 'running' || node.mark === 'failed' || node.mark === 'completed');
    const status = current ? current.mark : '';
    if (!status) return '';
    const done = nodes.filter((node) => node.mark === 'completed').length;
    const label = status === 'running'
      ? ('Run… ' + done + '/' + nodes.length)
      : status === 'completed'
        ? ('Terminé · ' + done + ' bloc(s)')
        : status === 'failed'
          ? 'Échec'
          : status;
    const spin = status === 'running'
      ? '<span class="agent-busy-spin" aria-hidden="true"></span>'
      : '';
    return '<div class="agent-run-status is-' + escapeHtml(status) + '">' + spin +
      '<span data-run-label>' + escapeHtml(label) + '</span></div>';
  }

  function nodeHtml(node, href) {
    const mark = node.mark ? ' is-run-' + node.mark : '';
    const input = node.brickId === 'trigger' || node.kind === 'trigger'
      ? ''
      : '<span class="agent-node-port agent-node-port--left agent-node-port--in" data-port="left" aria-hidden="true"></span>';
    return '<a class="agent-node kind-' + escapeHtml(node.kind || 'action') + mark + '" data-id="' + escapeHtml(node.id) +
      '" href="' + escapeHtml(href) + '" style="left:' + node.x + 'px;top:' + node.y + 'px">' +
      input +
      '<div class="agent-node-head"><span class="emoji">' + escapeHtml(node.emoji) + '</span>' +
      '<div class="agent-node-identity-mini"><div class="agent-node-title-row"><div class="agent-node-title">' +
      escapeHtml(node.title) + badge(node.mark) +
      '</div></div></div></div>' +
      '<span class="agent-node-port agent-node-port--right agent-node-port--out" data-port="right" data-port-id="main" aria-hidden="true"></span>' +
      '</a>';
  }

  function html(workflow, cursor, href, bricks) {
    const nodes = marked(itemsOf(workflow, bricks), cursor);
    if (!nodes.length) return '<p class="agent-canvas-empty">Aucune étape.</p>';
    const width = nodes.reduce((max, node) => Math.max(max, node.x + 220), 240);
    const height = nodes.reduce((max, node) => Math.max(max, node.y + 140), 280);
    return statusBar(nodes) +
      '<div class="agent-canvas-wrap"><div class="agent-canvas-scroll">' +
      '<div class="agent-canvas" style="width:' + width + 'px;height:' + height + 'px">' +
      nodes.map((node) => nodeHtml(node, href)).join('') +
      '</div></div></div>';
  }

  const api = { itemsOf, marked, html };
  global.ProjectFlowWhere = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
