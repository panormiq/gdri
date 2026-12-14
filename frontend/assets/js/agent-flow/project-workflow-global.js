/**
 * Édition du workflow global. Les textes du modèle partagé.
 * Fichier : frontend/assets/js/agent-flow/project-workflow-global.js
 */

(function () {
  const app = document.getElementById('globalWorkflow');
  if (!app) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const list = app.querySelector('[data-workflow-list]');
  const diagram = app.querySelector('[data-work-diagram]');
  const form = app.querySelector('[data-work-form]');
  const hint = app.querySelector('[data-work-hint]');
  const message = app.querySelector('[data-work-message]');
  const title = app.querySelector('[data-work-title]');
  const note = app.querySelector('[data-work-note]');
  const editTitle = app.querySelector('[data-edit-title]');
  const tools = app.querySelector('[data-work-tools]');
  const createForm = app.querySelector('[data-workflow-create]');
  const draftButton = app.querySelector('[data-workflow-draft]');
  const deleteButton = app.querySelector('[data-workflow-delete]');
  const stepDelete = app.querySelector('[data-step-delete]');
  const STATUS = { actif: 'Actif', todo: 'À écrire' };
  const PANEL = { start: 'Départ', handoff: 'Contrat', choice: 'Choix', gate: 'Porte' };
  const CONTRACT = {
    handoff: ['from', 'to', 'input', 'output', 'does', 'doesNot'],
    choice: ['from', 'to', 'input', 'output', 'accept', 'reject', 'does', 'doesNot'],
    gate: ['to', 'output', 'does', 'doesNot']
  };
  let catalog = [];
  let currentId = '';
  let workflow = null;
  let selected = '';
  let busy = false;

  function headers(json) {
    const head = { Authorization: `Bearer ${token}` };
    if (json) head['Content-Type'] = 'application/json';
    return head;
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

  function showMessage(text, ok) {
    message.hidden = !text;
    message.textContent = text || '';
    message.classList.toggle('is-ok', !!ok);
  }

  function stepById(id) {
    return (workflow && workflow.steps || []).find((step) => step.id === id) || null;
  }

  function card(step) {
    const on = step.id === selected ? ' is-selected' : '';
    const id = escapeHtml(step.id);
    if (step.kind === 'start') {
      return `<button type="button" class="work-card${on}" data-work-step="${id}">` +
        `<span>Départ</span><strong>${escapeHtml(step.title)}</strong>` +
        `<em>${escapeHtml(step.manner)}</em></button>`;
    }
    if (step.kind === 'choice') {
      return `<button type="button" class="work-card${on}" data-work-step="${id}">` +
        `<span>${escapeHtml(step.from)} → ${escapeHtml(step.to)}</span>` +
        `<strong>${escapeHtml(step.title)}</strong>` +
        `<div class="work-fork"><i>${escapeHtml(step.reject)}</i><i>${escapeHtml(step.accept)}</i></div>` +
        `</button>`;
    }
    if (step.kind === 'gate') {
      const needs = (step.needs || []).map((need) => (
        `<span>${escapeHtml(need.label)}<small>${escapeHtml(need.value)}</small></span>`
      )).join('<b>et</b>');
      return `<button type="button" class="work-card work-card-gate${on}" data-work-step="${id}">` +
        `<span>Les deux entrées</span><strong>${escapeHtml(step.to)}</strong>` +
        `<div class="work-needs">${needs}</div>` +
        `<em>${escapeHtml(step.output)}</em></button>`;
    }
    return `<button type="button" class="work-card${on}" data-work-step="${id}">` +
      `<span>${escapeHtml(step.from)} → ${escapeHtml(step.to)}</span>` +
      `<strong>${escapeHtml(step.title)}</strong>` +
      `<small>${escapeHtml(step.input)} → ${escapeHtml(step.output)}</small></button>`;
  }

  function paintList() {
    list.innerHTML = catalog.map((item) => {
      const on = item.id === currentId ? ' is-selected' : '';
      return `<button type="button" class="${on.trim()}" data-workflow-id="${escapeHtml(item.id)}">` +
        `<strong>${escapeHtml(item.title)}</strong>` +
        `<span>${escapeHtml(STATUS[item.status] || '')}</span></button>`;
    }).join('');
  }

  function paintDiagram() {
    const steps = (workflow && workflow.steps) || [];
    diagram.innerHTML = steps.map((step, index) => (
      card(step) + (index < steps.length - 1 ? '<div class="work-link" aria-hidden="true"></div>' : '')
    )).join('');
  }

  function showRow(name, visible) {
    form.querySelectorAll(`[data-work-row="${name}"]`).forEach((row) => {
      row.hidden = !visible;
    });
  }

  function linesOf(step, name) {
    return (step[name] || []).join('\n');
  }

  function paintForm() {
    const step = stepById(selected);
    const editable = !!(workflow && workflow.steps && workflow.steps.length);
    hint.hidden = !!step;
    form.hidden = !step || !editable;
    editTitle.textContent = step ? (PANEL[step.kind] || 'Contrat') : 'Contrat';
    stepDelete.hidden = !step || step.kind === 'start';
    if (!step) return;
    form.querySelector('[name="title"]').value = step.title || '';
    form.querySelector('[name="manner"]').value = step.manner || '';
    const fields = CONTRACT[step.kind] || [];
    ['from', 'to', 'input', 'output', 'accept', 'reject', 'does', 'doesNot'].forEach((key) => {
      const has = fields.includes(key);
      showRow(key, has);
      if (!has) return;
      const field = form.querySelector(`[name="${key}"]`);
      field.value = key === 'does' || key === 'doesNot' ? linesOf(step, key) : (step[key] || '');
    });
    const needs = form.querySelector('[data-work-needs]');
    const gate = step.kind === 'gate';
    needs.hidden = !gate;
    const canDrop = gate && (step.needs || []).length > 1;
    needs.innerHTML = gate ? step.needs.map((need) => (
      `<label>Entrée <input data-need="${escapeHtml(need.id)}" data-need-key="label" value="${escapeHtml(need.label)}" maxlength="80"></label>` +
      `<label>Fichier ou phrase <input data-need="${escapeHtml(need.id)}" data-need-key="value" value="${escapeHtml(need.value)}" maxlength="160"></label>` +
      (canDrop ? `<button type="button" class="is-ghost" data-need-remove="${escapeHtml(need.id)}">Retirer</button>` : '')
    )).join('') + '<button type="button" class="is-ghost" data-need-add>Ajouter une entrée</button>' : '';
  }

  function paint() {
    const item = catalog.find((entry) => entry.id === currentId);
    const written = !!(workflow && workflow.steps && workflow.steps.length);
    title.textContent = workflow && workflow.title ? workflow.title : (item ? item.title : 'Workflow');
    deleteButton.hidden = !item || item.locked || !currentId;
    draftButton.hidden = !item || item.status !== 'todo' || written;
    tools.hidden = !written;
    paintList();
    paintDiagram();
    paintForm();
  }

  function bindText(name) {
    const field = form.querySelector(`[name="${name}"]`);
    field.addEventListener('input', () => {
      const step = stepById(selected);
      if (!step || step[name] == null && name !== 'title' && name !== 'manner') return;
      step[name] = field.value;
      paintDiagram();
    });
  }

  async function openWorkflow(id) {
    currentId = id;
    selected = '';
    workflow = null;
    showMessage('');
    const item = catalog.find((entry) => entry.id === id);
    note.textContent = 'Chargement…';
    paint();
    try {
      const response = await fetch(`${api}/workflows/${encodeURIComponent(id)}`, { headers: headers(false) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Workflow indisponible');
      workflow = body.workflow;
      note.textContent = (workflow.steps || []).length
        ? 'Modèle partagé. Enregistrer modifie ce workflow pour les projets qui n\'ont pas encore leur copie.'
        : 'Ce workflow n\'est pas encore écrit.';
      paint();
      app.dispatchEvent(new CustomEvent('workflow-open', {
        detail: { id, ready: !!(workflow.steps || []).length }
      }));
    } catch (error) {
      note.textContent = item && item.status === 'todo'
        ? 'Ce workflow n\'est pas encore écrit.'
        : (error.message || 'Workflow indisponible');
      paint();
      app.dispatchEvent(new CustomEvent('workflow-open', { detail: { id, ready: false } }));
    }
  }

  app.addEventListener('workflow-graph', (event) => {
    const detail = event.detail || {};
    if (detail.id !== currentId || !detail.workflow) return;
    workflow = detail.workflow;
    if (selected && !stepById(selected)) selected = '';
    paint();
  });

  async function load() {
    const response = await fetch(`${api}/workflows`, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Workflows indisponibles');
    catalog = body.workflows || [];
    const first = catalog.find((item) => item.status === 'actif') || catalog[0];
    if (first) await openWorkflow(first.id);
    else paintList();
  }

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-workflow-id]');
    if (!button || busy) return;
    openWorkflow(button.getAttribute('data-workflow-id'));
  });

  diagram.addEventListener('click', (event) => {
    const button = event.target.closest('[data-work-step]');
    if (!button) return;
    selected = button.getAttribute('data-work-step');
    showMessage('');
    paint();
    const field = form.querySelector('[name="title"]');
    if (!form.hidden && field) field.focus();
  });

  ['title', 'manner', 'from', 'to', 'input', 'output', 'accept', 'reject'].forEach(bindText);

  function bindLines(name) {
    const field = form.querySelector(`[name="${name}"]`);
    field.addEventListener('input', () => {
      const step = stepById(selected);
      if (!step) return;
      step[name] = field.value.split('\n').map((line) => line.trim()).filter(Boolean);
    });
  }

  ['does', 'doesNot'].forEach(bindLines);

  form.querySelector('[data-work-needs]').addEventListener('input', (event) => {
    const field = event.target.closest('[data-need]');
    const step = stepById(selected);
    if (!field || !step || !step.needs) return;
    const need = step.needs.find((item) => item.id === field.getAttribute('data-need'));
    if (!need) return;
    need[field.getAttribute('data-need-key')] = field.value;
    paintDiagram();
  });

  window.bindProjectWorkflowCollections({
    api,
    form,
    headers,
    escapeHtml
  });

  window.bindProjectWorkflowActions({
    app,
    api,
    form,
    headers,
    showMessage,
    openWorkflow,
    paint,
    stepById,
    createForm,
    deleteButton,
    draftButton,
    tools,
    note,
    state: {
      get workflow() { return workflow; },
      set workflow(value) { workflow = value; },
      get currentId() { return currentId; },
      set currentId(value) { currentId = value; },
      get selected() { return selected; },
      set selected(value) { selected = value; },
      get busy() { return busy; },
      set busy(value) { busy = value; },
      get catalog() { return catalog; },
      set catalog(value) { catalog = value; }
    }
  });

  load().catch((error) => {
    note.textContent = error.message || 'Workflows indisponibles';
  });
}());
