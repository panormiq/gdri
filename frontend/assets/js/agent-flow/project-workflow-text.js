/**
 * Éditeur du workflow en texte. Une étape est un champ.
 * Les couches du sous-workflow sont l'entrée, la sortie, la condition.
 * Fichier : frontend/assets/js/agent-flow/project-workflow-text.js
 */

(function () {
  const app = document.getElementById('globalWorkflow') || document.getElementById('agentDesk');
  const root = app && app.querySelector('[data-text-app]');
  if (!app || !root) return;

  const api = app.dataset.api;
  const token = app.dataset.token;
  const list = root.querySelector('[data-text-list]');
  const title = root.querySelector('[data-text-title]');
  const stepsBox = root.querySelector('[data-text-steps]');
  const form = root.querySelector('[data-layer-form]');
  const layerTitle = root.querySelector('[data-layer-title]');
  const layerNote = root.querySelector('[data-layer-note]');
  const message = root.querySelector('[data-text-message]');
  const pick = root.querySelector('[data-text-collection]');
  const schema = app.querySelector('[data-schema-app]');
  let catalog = [];
  let docs = {};
  let current = 'evdakina';
  let selected = 0;
  let busy = false;

  function headers(json) {
    const head = { Authorization: `Bearer ${token}` };
    if (json) head['Content-Type'] = 'application/json';
    return head;
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
  }

  function showMessage(text, ok) {
    message.hidden = !text;
    message.textContent = text || '';
    message.classList.toggle('is-ok', !!ok);
  }

  function lines(name) {
    return form.querySelector(`[name="${name}"]`).value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  }

  function doc() {
    return docs[current];
  }

  function childId() {
    const step = (doc() && doc().steps || [])[selected];
    return step && step.ref ? step.ref : '';
  }

  async function loadDoc(id) {
    if (docs[id]) return docs[id];
    const response = await fetch(`${api}/text-workflows/${encodeURIComponent(id)}`, { headers: headers(false) });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Texte indisponible');
    docs[id] = body.doc;
    return docs[id];
  }

  async function saveDoc(id) {
    const response = await fetch(`${api}/text-workflows/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: headers(true),
      body: JSON.stringify({ doc: docs[id] })
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.message || 'Enregistrement impossible');
    docs[id] = body.doc;
    return body.doc;
  }

  function paintList() {
    list.innerHTML = catalog.map((item) => {
      const on = item.id === current ? ' is-selected' : '';
      return `<button type="button" class="project-code-file${on}" data-text-id="${escapeHtml(item.id)}">` +
        `<strong>${escapeHtml(item.title)}</strong></button>`;
    }).join('');
  }

  function paintSteps() {
    const currentDoc = doc();
    title.textContent = currentDoc ? currentDoc.title : 'Workflow';
    const options = catalog.map((item) => (
      `<option value="${escapeHtml(item.id)}">${escapeHtml(item.title)}</option>`
    )).join('');
    stepsBox.innerHTML = (currentDoc && currentDoc.steps || []).map((step, index) => {
      const on = index === selected ? ' is-selected' : '';
      return `<div class="text-step${on}">` +
        `<input data-step-label="${index}" value="${escapeHtml(step.label)}" maxlength="160">` +
        `<select data-step-ref="${index}" aria-label="Sous-workflow">` +
        `<option value="">Sans sous-workflow</option>${options}</select></div>`;
    }).join('');
    stepsBox.querySelectorAll('[data-step-ref]').forEach((select) => {
      const index = Number(select.getAttribute('data-step-ref'));
      select.value = (currentDoc.steps[index] && currentDoc.steps[index].ref) || '';
    });
  }

  function paintLayers() {
    const id = childId();
    const child = id && docs[id];
    form.hidden = !child;
    layerNote.hidden = !!child;
    layerTitle.textContent = child ? child.title : 'Couches';
    if (!child) return;
    form.querySelector('[name="entree"]').value = (child.entree || []).join('\n');
    form.querySelector('[name="sortie"]').value = (child.sortie || []).join('\n');
    form.querySelector('[name="condition"]').value = (child.condition || []).join('\n');
  }

  function paint() {
    paintList();
    paintSteps();
    paintLayers();
  }

  async function openWorkflow(id) {
    current = id;
    selected = 0;
    showMessage('');
    await loadDoc(id);
    const ref = childId();
    if (ref) await loadDoc(ref);
    paint();
  }

  app.querySelectorAll('[data-workflow-mode]').forEach((button) => {
    button.addEventListener('click', () => {
      const mode = button.getAttribute('data-workflow-mode');
      app.querySelectorAll('[data-workflow-mode]').forEach((item) => {
        item.classList.toggle('is-selected', item === button);
      });
      root.hidden = mode !== 'texte';
      if (schema) schema.hidden = mode !== 'schema';
    });
  });

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-text-id]');
    if (!button || busy) return;
    openWorkflow(button.getAttribute('data-text-id')).catch((error) => {
      showMessage(error.message, false);
    });
  });

  function showStep(index) {
    selected = index;
    stepsBox.querySelectorAll('.text-step').forEach((row, at) => {
      row.classList.toggle('is-selected', at === selected);
    });
    const ref = childId();
    if (!ref || docs[ref]) {
      paintLayers();
      return;
    }
    loadDoc(ref).then(paintLayers).catch((error) => showMessage(error.message, false));
  }

  stepsBox.addEventListener('focusin', (event) => {
    const field = event.target.closest('[data-step-label]');
    if (!field) return;
    showStep(Number(field.getAttribute('data-step-label')));
  });

  stepsBox.addEventListener('input', (event) => {
    const field = event.target.closest('[data-step-label]');
    const currentDoc = doc();
    if (!field || !currentDoc) return;
    const index = Number(field.getAttribute('data-step-label'));
    currentDoc.steps[index].label = field.value;
  });

  stepsBox.addEventListener('change', (event) => {
    const select = event.target.closest('[data-step-ref]');
    const currentDoc = doc();
    if (!select || !currentDoc) return;
    const index = Number(select.getAttribute('data-step-ref'));
    currentDoc.steps[index].ref = select.value;
    showStep(index);
  });

  root.querySelector('[data-text-add]').addEventListener('click', () => {
    const currentDoc = doc();
    if (!currentDoc) return;
    currentDoc.steps.push({ label: '', ref: '' });
    selected = currentDoc.steps.length - 1;
    paint();
    const field = stepsBox.querySelector(`[data-step-label="${selected}"]`);
    if (field) field.focus();
  });

  form.addEventListener('input', () => {
    const child = docs[childId()];
    if (!child) return;
    child.entree = lines('entree');
    child.sortie = lines('sortie');
    child.condition = lines('condition');
  });

  root.querySelector('[data-text-insert]').addEventListener('click', () => {
    const slug = pick.value;
    const field = form.querySelector('[name="entree"]');
    if (!slug || !field) return;
    const token = `{objet collection.${slug}}`;
    const before = field.value;
    const gap = before && !/\n$/.test(before) ? '\n' : '';
    field.value = `${before}${gap}${token}`;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.focus();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy || !doc()) return;
    busy = true;
    showMessage('');
    try {
      const ref = childId();
      if (ref && docs[ref]) await saveDoc(ref);
      await saveDoc(current);
      showMessage('Texte enregistré.', true);
      paint();
    } catch (error) {
      showMessage(error.message || 'Enregistrement impossible', false);
    } finally {
      busy = false;
    }
  });

  fetch(api.replace(/\/projects\/?$/, '/doc-template/collections'), { headers: headers(false) })
    .then((response) => response.json().catch(() => ({})))
    .then((body) => {
      const options = (Array.isArray(body.data) ? body.data : []).map((item) => {
        const slug = String(item.slug || '').trim();
        if (!/^[a-z0-9_-]{1,80}$/i.test(slug)) return '';
        return `<option value="${escapeHtml(slug)}">${escapeHtml(item.name || slug)}</option>`;
      }).filter(Boolean);
      pick.innerHTML = options.length
        ? `<option value="">Choisir une collection</option>${options.join('')}`
        : '<option value="">Aucune collection</option>';
    })
    .catch(() => {
      pick.innerHTML = '<option value="">Collections indisponibles</option>';
    });

  fetch(`${api}/text-workflows`, { headers: headers(false) })
    .then((response) => response.json().catch(() => ({})))
    .then((body) => {
      catalog = body.workflows || [];
      const first = catalog.find((item) => item.id === 'evdakina') || catalog[0];
      if (!first) {
        title.textContent = 'Aucun texte';
        return;
      }
      return openWorkflow(first.id);
    })
    .catch((error) => {
      showMessage(error.message || 'Textes indisponibles', false);
    });
}());
