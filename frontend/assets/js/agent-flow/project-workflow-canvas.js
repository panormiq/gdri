/**
 * Canvas du workflow projet : poser les familles de l'éditeur d'agent et lire leur contrat.
 * Les actions (réglages, exécution) restent hors de ce panneau.
 * Expose window.ProjectFlowCanvas.
 * Fichier : frontend/assets/js/agent-flow/project-workflow-canvas.js
 */

(function () {
  const BADGE = { data: 'tableau', action: 'quoi', validation: 'comment', visualization: 'où' };

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
  }

  function lines(list) {
    return (Array.isArray(list) ? list : [])
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join('');
  }

  function mount(host) {
    const palette = host.querySelector('[data-flow-palette]');
    const canvas = host.querySelector('[data-flow-canvas]');
    const board = host.querySelector('[data-flow-board]');
    const contract = host.querySelector('[data-work-contract]');
    const hint = host.querySelector('[data-work-hint]');
    let bricks = [];
    let blocks = [];
    let selected = '';
    let cursor = null;
    let seq = 1;
    let dragging = false;

    function brickOf(id) {
      return bricks.find((brick) => brick.id === id) || null;
    }

    function blockOf(id) {
      return blocks.find((block) => block.id === id) || null;
    }

    function labelOf(block) {
      const title = String(block.title || '').trim();
      if (title) return title;
      const brick = brickOf(block.brickId);
      return (brick && brick.name) || block.brickId;
    }

    function nextId() {
      const ids = new Set(blocks.map((block) => block.id));
      let id = `bloc-${seq}`;
      while (ids.has(id)) {
        seq += 1;
        id = `bloc-${seq}`;
      }
      seq += 1;
      return id;
    }

    function copyBlocks() {
      return blocks.map((block) => {
        const item = { id: block.id, brickId: block.brickId, x: block.x, y: block.y };
        if (block.title) item.title = block.title;
        if (block.nextIds.length) item.nextIds = block.nextIds.slice();
        if (block.brickId === 'condition' && block.nextFalseIds.length) item.nextFalseIds = block.nextFalseIds.slice();
        return item;
      });
    }

    function fresh(block) {
      return {
        id: block.id,
        brickId: block.brickId,
        x: block.x,
        y: block.y,
        title: block.title || '',
        nextIds: Array.isArray(block.nextIds) ? block.nextIds.slice() : [],
        nextFalseIds: Array.isArray(block.nextFalseIds) ? block.nextFalseIds.slice() : []
      };
    }

    function grow() {
      const width = blocks.reduce((max, block) => Math.max(max, block.x + 220), 0);
      const height = blocks.reduce((max, block) => Math.max(max, block.y + 120), 0);
      board.style.minWidth = width ? `${width}px` : '100%';
      board.style.minHeight = height ? `${height}px` : '100%';
    }

    function paintPalette() {
      if (!bricks.length) {
        palette.innerHTML = '<p class="project-workflow-note">Aucune famille disponible.</p>';
        return;
      }
      palette.innerHTML = bricks.map((brick) => {
        const emoji = (brick.canvas && brick.canvas.iconEmoji) || '🔧';
        const badge = BADGE[brick.id] ? `<span>${escapeHtml(BADGE[brick.id])}</span>` : '';
        return `<div class="project-flow-brick" draggable="true" data-brick="${escapeHtml(brick.id)}" title="${escapeHtml(brick.description || '')}">` +
          `<i>${escapeHtml(emoji)}</i><strong>${escapeHtml(brick.name)}</strong>${badge}</div>`;
      }).join('');
    }

    function ports(block) {
      const input = block.brickId === 'trigger'
        ? ''
        : '<span class="agent-node-port agent-node-port--left agent-node-port--in" data-port-in="main" aria-hidden="true"></span>';
      if (block.brickId === 'condition') {
        return input +
          '<button type="button" class="agent-node-port agent-node-port-named agent-node-port--out agent-node-port--right" data-port-out="true" data-port-id="true" title="Si oui"></button>' +
          '<button type="button" class="agent-node-port agent-node-port-named agent-node-port--out agent-node-port--right" data-port-out="false" data-port-id="false" title="Si non"></button>';
      }
      return input +
        '<button type="button" class="agent-node-port agent-node-port--out agent-node-port--right" data-port-out="main" data-port-id="main" title="Suite"></button>';
    }

    function paintRun() {
      board.querySelectorAll('.agent-node').forEach((node) => {
        node.classList.remove('is-run-running', 'is-run-completed', 'is-run-failed');
      });
      if (!cursor || !cursor.id) return;
      const index = blocks.findIndex((block) => block.id === cursor.id);
      if (index < 0) return;
      blocks.forEach((block, at) => {
        const node = board.querySelector(`[data-block="${block.id}"]`);
        if (!node) return;
        if (cursor.status && at < index) node.classList.add('is-run-completed');
        else if (at === index && cursor.status) node.classList.add(`is-run-${cursor.status}`);
      });
    }

    function portPoint(blockId, port) {
      const node = board.querySelector(`[data-block="${blockId}"]`);
      if (!node) return null;
      const el = port === 'in'
        ? node.querySelector('[data-port-in]')
        : node.querySelector(`[data-port-out="${port}"]`);
      if (!el) return null;
      const boardRect = board.getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      return {
        x: rect.left + rect.width / 2 - boardRect.left,
        y: rect.top + rect.height / 2 - boardRect.top,
        side: port === 'in' ? 'left' : 'right'
      };
    }

    function curve(from, to) {
      if (window.AgentFlowLinkPath) return window.AgentFlowLinkPath.buildCurvePath(from, to);
      return `M${from.x} ${from.y} L${to.x} ${to.y}`;
    }

    function paintLinks() {
      let svg = board.querySelector('svg.connections');
      if (!svg) {
        svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'connections');
        board.prepend(svg);
      }
      const paths = [];
      blocks.forEach((source) => {
        const outs = [{ ids: source.nextIds, port: source.brickId === 'condition' ? 'true' : 'main', kind: '' }];
        if (source.brickId === 'condition') outs.push({ ids: source.nextFalseIds, port: 'false', kind: ' is-false' });
        outs.forEach((out) => {
          out.ids.forEach((targetId) => {
            const start = portPoint(source.id, out.port);
            const end = portPoint(targetId, 'in');
            if (!start || !end) return;
            const key = `${source.id}|${out.port}|${targetId}`;
            paths.push(
              `<path class="connection-direct${out.kind}" d="${curve(start, end)}"></path>` +
              `<path class="connection-hit" data-cut="${key}" d="${curve(start, end)}"></path>`
            );
          });
        });
      });
      svg.innerHTML = paths.join('');
    }
    function paintBoard() {
      grow();
      if (!blocks.length) {
        board.innerHTML = '<p class="project-flow-empty">Pose un bloc depuis la palette. Tire un point pour relier.</p>';
        return;
      }
      board.innerHTML = blocks.map((block) => {
        const brick = brickOf(block.brickId);
        const on = block.id === selected ? ' selected' : '';
        const condition = block.brickId === 'condition' ? ' agent-node--condition' : '';
        return `<article class="agent-node kind-${escapeHtml(block.brickId)}${condition}${on}" data-block="${escapeHtml(block.id)}" style="left:${block.x}px;top:${block.y}px">` +
          `<button type="button" class="agent-node-delete" data-block-remove aria-label="Retirer">×</button>` +
          ports(block) +
          `<div class="agent-node-head"><span class="emoji">${escapeHtml((brick && brick.canvas && brick.canvas.iconEmoji) || '🔧')}</span>` +
          `<div class="agent-node-identity-mini"><div class="agent-node-title">${escapeHtml(labelOf(block))}</div>` +
          `<div class="agent-node-ns">${escapeHtml((brick && brick.name) || block.brickId)}</div></div></div></article>`;
      }).join('');
      paintRun();
      paintLinks();
    }

    function paintContract() {
      const block = blockOf(selected);
      hint.hidden = !!block;
      contract.hidden = !block;
      if (!block) {
        contract.innerHTML = '';
        return;
      }
      const brick = brickOf(block.brickId);
      const role = (brick && brick.roleContract) || {};
      const purpose = role.purpose || (brick && brick.description) || 'Contrat absent pour cette famille.';
      contract.innerHTML = `<p class="project-flow-purpose">${escapeHtml(purpose)}</p>` +
        `<label>Nom sur le canvas <input data-block-title value="${escapeHtml(block.title || '')}" maxlength="80" placeholder="${escapeHtml((brick && brick.name) || '')}"></label>` +
        section('Fait', role.does) +
        section('Ne fait pas', role.doesNot) +
        section('Contraintes', role.constraints) +
        `<button type="button" class="is-danger" data-contract-remove>Retirer le bloc</button>`;
    }

    function section(title, list) {
      const items = lines(list);
      if (!items) return '';
      return `<h3>${escapeHtml(title)}</h3><ul>${items}</ul>`;
    }

    function place(brickId, x, y) {
      const brick = brickOf(brickId);
      if (!brick) return;
      blocks.push(fresh({
        id: nextId(),
        brickId: brick.id,
        x: Math.max(0, Math.round(x)),
        y: Math.max(0, Math.round(y)),
        title: '',
        nextIds: [],
        nextFalseIds: []
      }));
      selected = blocks[blocks.length - 1].id;
      paintBoard();
      paintContract();
    }

    function point(event) {
      const rect = board.getBoundingClientRect();
      return {
        x: event.clientX - rect.left - 90,
        y: event.clientY - rect.top - 24
      };
    }

    palette.addEventListener('dragstart', (event) => {
      const item = event.target.closest('[data-brick]');
      if (!item) return;
      dragging = true;
      event.dataTransfer.setData('text/brick-id', item.getAttribute('data-brick'));
      event.dataTransfer.effectAllowed = 'copy';
    });

    palette.addEventListener('dragend', () => {
      setTimeout(() => { dragging = false; }, 0);
    });

    palette.addEventListener('click', (event) => {
      if (dragging) return;
      const item = event.target.closest('[data-brick]');
      if (!item) return;
      const index = blocks.length;
      place(item.getAttribute('data-brick'), 48 + (index % 4) * 28, 48 + index * 36);
    });

    canvas.addEventListener('dragover', (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    });

    canvas.addEventListener('drop', (event) => {
      event.preventDefault();
      const brickId = event.dataTransfer.getData('text/brick-id');
      if (!brickId) return;
      const at = point(event);
      place(brickId, at.x, at.y);
    });

    canvas.addEventListener('pointerdown', (event) => {
      if (event.target.closest('[data-block]')) return;
      selected = '';
      paintContract();
      board.querySelectorAll('.selected').forEach((node) => node.classList.remove('selected'));
    });

    board.addEventListener('pointerdown', (event) => {
      const port = event.target.closest('[data-port-out]');
      if (port) {
        event.preventDefault();
        event.stopPropagation();
        const node = port.closest('[data-block]');
        const source = node && blockOf(node.getAttribute('data-block'));
        if (!source) return;
        const name = port.getAttribute('data-port-out');
        function drag(ev) {
          const end = point(ev);
          paintLinks();
          const svg = board.querySelector('svg.connections');
          const start = portPoint(source.id, name);
          if (!svg || !start) return;
          const preview = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          preview.setAttribute('class', 'connection-preview');
          preview.setAttribute('d', curve(start, { x: end.x + 90, y: end.y + 24, side: 'left' }));
          svg.appendChild(preview);
        }
        function finish(ev) {
          window.removeEventListener('pointermove', drag);
          window.removeEventListener('pointerup', finish);
          const hit = document.elementFromPoint(ev.clientX, ev.clientY);
          const targetNode = hit && hit.closest('[data-block]');
          const targetId = targetNode && targetNode.getAttribute('data-block');
          const target = targetId && blockOf(targetId);
          if (target && target.id !== source.id && target.brickId !== 'trigger' && !reaches(target.id, source.id)) {
            const list = name === 'false' ? source.nextFalseIds : source.nextIds;
            if (!list.includes(target.id)) list.push(target.id);
          }
          paintLinks();
        }
        window.addEventListener('pointermove', drag);
        window.addEventListener('pointerup', finish);
        return;
      }
      const node = event.target.closest('[data-block]');
      if (!node || event.target.closest('[data-block-remove]')) return;
      const block = blockOf(node.getAttribute('data-block'));
      if (!block) return;
      const same = selected === block.id;
      selected = block.id;
      if (!same) paintContract();
      board.querySelectorAll('.selected').forEach((item) => item.classList.remove('selected'));
      node.classList.add('selected');
      const startX = event.clientX;
      const startY = event.clientY;
      const originX = block.x;
      const originY = block.y;
      function move(ev) {
        block.x = Math.max(0, Math.round(originX + ev.clientX - startX));
        block.y = Math.max(0, Math.round(originY + ev.clientY - startY));
        node.style.left = `${block.x}px`;
        node.style.top = `${block.y}px`;
        paintLinks();
      }
      function up() {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        grow();
      }
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });

    board.addEventListener('click', (event) => {
      const cut = event.target.closest('[data-cut]');
      if (cut) {
        const [sourceId, port, targetId] = cut.getAttribute('data-cut').split('|');
        const source = blockOf(sourceId);
        if (!source) return;
        const list = port === 'false' ? source.nextFalseIds : source.nextIds;
        source.nextIds = port === 'false' ? source.nextIds : list.filter((id) => id !== targetId);
        if (port === 'false') source.nextFalseIds = list.filter((id) => id !== targetId);
        paintLinks();
        return;
      }
      const button = event.target.closest('[data-block-remove]');
      if (!button) return;
      const node = button.closest('[data-block]');
      remove(node && node.getAttribute('data-block'));
    });

    contract.addEventListener('input', (event) => {
      const field = event.target.closest('[data-block-title]');
      const block = blockOf(selected);
      if (!field || !block) return;
      block.title = field.value;
      const strong = board.querySelector(`[data-block="${block.id}"] .agent-node-title`);
      if (strong) strong.textContent = labelOf(block);
    });

    contract.addEventListener('click', (event) => {
      if (!event.target.closest('[data-contract-remove]')) return;
      remove(selected);
    });

    function reaches(fromId, targetId, seen) {
      const bag = seen || new Set();
      if (fromId === targetId) return true;
      if (bag.has(fromId)) return false;
      bag.add(fromId);
      const block = blockOf(fromId);
      if (!block) return false;
      return block.nextIds.concat(block.nextFalseIds).some((id) => reaches(id, targetId, bag));
    }

    function remove(id) {
      if (!id) return;
      blocks = blocks.filter((block) => block.id !== id);
      blocks.forEach((block) => {
        block.nextIds = block.nextIds.filter((item) => item !== id);
        block.nextFalseIds = block.nextFalseIds.filter((item) => item !== id);
      });
      if (selected === id) selected = '';
      paintBoard();
      paintContract();
    }

    return {
      setBricks(list) {
        bricks = Array.isArray(list) ? list : [];
        paintPalette();
        paintBoard();
        paintContract();
      },
      setBlocks(list) {
        blocks = (Array.isArray(list) ? list : []).map(fresh);
        selected = blockOf(selected) ? selected : '';
        paintBoard();
        paintContract();
      },
      setCursor(next) {
        cursor = next && next.id ? { id: next.id, status: next.status || '' } : null;
        paintRun();
      },
      blocks: copyBlocks
    };
  }

  window.ProjectFlowCanvas = { mount };
}());
