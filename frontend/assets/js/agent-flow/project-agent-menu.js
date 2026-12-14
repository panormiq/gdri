/**
 * Menu Agent du projet : agents de l'éditeur et leur comportement.
 * Fichier : frontend/assets/js/agent-flow/project-agent-menu.js
 */

(function () {
  const app = document.getElementById('projectEditor');
  const panel = app && app.querySelector('[data-project-panel="agent"]');
  if (!app || !panel) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const editor = app.dataset.editor || '';
  const list = panel.querySelector('[data-editor-agents]');
  const sheet = panel.querySelector('[data-editor-behavior]');
  let flows = [];
  let selected = '';

  function headers() {
    return { Authorization: `Bearer ${token}` };
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function clip(value) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    if (text.length <= 320) return text;
    return `${text.slice(0, 319)}…`;
  }

  function nodesOf(flow) {
    const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
    return nodes.filter((node) => node && !node.innerOf);
  }

  function behavior(flow) {
    const nodes = nodesOf(flow);
    const conditional = nodes.some((node) => node.brickId === 'condition');
    const lines = [];
    let asked = false;
    nodes.forEach((node) => {
      const config = node.config || {};
      if (node.brickId === 'ia') {
        const title = conditional && !asked ? 'Question' : 'Étape';
        asked = true;
        lines.push({
          title,
          text: clip(config.prompt) || 'Prompt pas encore écrit.'
        });
      } else if (node.brickId === 'condition') {
        if (config.mode === 'case' && Array.isArray(config.cases) && config.cases.length) {
          config.cases.forEach((item) => {
            const label = clip(item && (item.label || item.value));
            if (label) lines.push({ title: 'Si', text: label });
          });
        } else {
          const test = [config.field, config.op || 'contient', config.value].filter(Boolean).join(' ');
          lines.push({ title: 'Si', text: clip(test) || 'Branche pas encore écrite.' });
        }
      }
    });
    return {
      kind: conditional ? 'Workflow conditionnel' : (lines.length ? 'Workflow fixe' : 'Comportement'),
      lines
    };
  }

  function paintList() {
    if (!flows.length) {
      list.innerHTML = '<p class="project-agent-empty">Aucun agent. Crée-le dans l\'éditeur.</p>';
      return;
    }
    list.innerHTML = flows.map((flow) => {
      const id = String(flow._id || '');
      const on = id === selected ? ' is-selected' : '';
      return `<button type="button" class="project-agent-row${on}" data-editor-pick="${escapeHtml(id)}">` +
        `<strong>${escapeHtml(flow.name || 'Agent')}</strong>` +
        `<em>${escapeHtml(behavior(flow).kind)}</em>` +
        `</button>`;
    }).join('');
  }

  function paintSheet() {
    const flow = flows.find((item) => String(item._id) === selected);
    if (!flow) {
      sheet.innerHTML = '<p class="project-agent-empty">Choisis un agent pour lire son comportement.</p>';
      return;
    }
    const report = behavior(flow);
    const href = `${editor}${editor.includes('?') ? '&' : '?'}flowId=${encodeURIComponent(flow._id)}`;
    const body = report.lines.length
      ? report.lines.map((line) => (
        `<section><h3>${escapeHtml(line.title)}</h3><p>${escapeHtml(line.text)}</p></section>`
      )).join('')
      : '<p class="project-agent-empty">Le comportement se pose dans l\'éditeur : un bloc IA, et une condition si le workflow branche.</p>';
    sheet.innerHTML = `<p class="project-agent-kicker">${escapeHtml(report.kind)}</p>` +
      `<h2>${escapeHtml(flow.name || 'Agent')}</h2>` +
      (flow.description ? `<p class="project-agent-role">${escapeHtml(flow.description)}</p>` : '') +
      body +
      `<p><a href="${escapeHtml(href)}">Ouvrir dans l'éditeur</a></p>`;
  }

  function paint() {
    if (selected && !flows.some((flow) => String(flow._id) === selected)) selected = '';
    paintList();
    paintSheet();
  }

  function showMode(mode) {
    app.querySelectorAll('[data-project-mode]').forEach((button) => {
      const on = button.getAttribute('data-project-mode') === mode;
      button.classList.toggle('is-selected', on);
      button.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    app.querySelectorAll('[data-project-panel]').forEach((node) => {
      node.hidden = node.getAttribute('data-project-panel') !== mode;
    });
  }

  async function load() {
    const url = `${api.replace(/\/projects\/?$/, '/agent-flows/flows')}?scope=pool`;
    const response = await fetch(url, { headers: headers() });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Agents indisponibles');
    flows = Array.isArray(body.flows) ? body.flows : [];
    paint();
  }

  app.querySelectorAll('[data-project-mode]').forEach((button) => {
    button.addEventListener('click', () => {
      const mode = button.getAttribute('data-project-mode');
      showMode(mode);
      if (mode === 'agent') {
        load().catch((error) => {
          list.innerHTML = `<p class="project-agent-empty">${escapeHtml(error.message || 'Agents indisponibles')}</p>`;
        });
      }
    });
  });

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-editor-pick]');
    if (!button) return;
    selected = button.getAttribute('data-editor-pick') || '';
    paint();
  });

  const vue = new URLSearchParams(window.location.search).get('vue');
  if (vue === 'agent' || vue === 'workflow') {
    showMode('agent');
    load().catch((error) => {
      list.innerHTML = `<p class="project-agent-empty">${escapeHtml(error.message || 'Agents indisponibles')}</p>`;
    });
  }
}());
