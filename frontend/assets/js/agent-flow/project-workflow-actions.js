/**
 * Ajout, suppression et contrat d'un workflow global.
 * Fichier : frontend/assets/js/agent-flow/project-workflow-actions.js
 */

(function () {
  function bindProjectWorkflowActions(bag) {
    const state = bag.state;
    const form = bag.form;
    const saveButton = form.querySelector('[type="submit"]');

    async function send(url, method, payload) {
      const response = await fetch(url, {
        method,
        headers: bag.headers(payload != null),
        body: payload == null ? undefined : JSON.stringify(payload)
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.message || 'Action impossible');
      return body;
    }

    function applyWorkflow(body, stepId) {
      state.workflow = body.workflow;
      if (stepId) state.selected = stepId;
      if (state.selected && !bag.stepById(state.selected)) state.selected = '';
      bag.paint();
    }

    function path(suffix) {
      return `${bag.api}/workflows/${encodeURIComponent(state.currentId)}${suffix || ''}`;
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!state.workflow || !state.currentId || state.busy) return;
      state.busy = true;
      saveButton.disabled = true;
      bag.showMessage('');
      try {
        applyWorkflow(await send(path(), 'PUT', { steps: state.workflow.steps }));
        bag.showMessage('Modèle enregistré.', true);
      } catch (error) {
        bag.showMessage(error.message || 'Enregistrement impossible', false);
      } finally {
        state.busy = false;
        saveButton.disabled = false;
      }
    });

    bag.app.querySelector('[data-workflow-add]').addEventListener('click', () => {
      bag.createForm.hidden = false;
      bag.createForm.querySelector('[name="title"]').focus();
    });

    bag.createForm.querySelector('[data-create-cancel]').addEventListener('click', () => {
      bag.createForm.hidden = true;
    });

    bag.createForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (state.busy) return;
      const name = bag.createForm.querySelector('[name="title"]').value.trim();
      if (!name) return;
      state.busy = true;
      try {
        const body = await send(`${bag.api}/workflows`, 'POST', { title: name });
        bag.createForm.hidden = true;
        bag.createForm.reset();
        state.catalog = state.catalog.concat([{
          id: body.workflow.id,
          title: body.workflow.title,
          status: 'actif',
          locked: false
        }]);
        await bag.openWorkflow(body.workflow.id);
        bag.showMessage('Workflow créé.', true);
      } catch (error) {
        bag.showMessage(error.message || 'Création impossible', false);
      } finally {
        state.busy = false;
      }
    });

    bag.deleteButton.addEventListener('click', async () => {
      const item = state.catalog.find((entry) => entry.id === state.currentId);
      if (!item || item.locked || state.busy) return;
      if (!window.confirm(`Supprimer le workflow « ${item.title} » ?`)) return;
      state.busy = true;
      try {
        await send(path(), 'DELETE');
        state.catalog = state.catalog.filter((entry) => entry.id !== state.currentId);
        state.currentId = '';
        state.workflow = null;
        state.selected = '';
        const next = state.catalog.find((entry) => entry.status === 'actif') || state.catalog[0];
        if (next) await bag.openWorkflow(next.id);
        else {
          bag.paint();
          bag.app.dispatchEvent(new CustomEvent('workflow-open', { detail: { id: '', ready: false } }));
        }
        bag.showMessage('Workflow supprimé.', true);
      } catch (error) {
        bag.showMessage(error.message || 'Suppression impossible', false);
      } finally {
        state.busy = false;
      }
    });

    bag.draftButton.addEventListener('click', async () => {
      if (!state.currentId || state.busy) return;
      state.busy = true;
      bag.draftButton.disabled = true;
      try {
        const body = await send(path('/draft'), 'POST', {});
        const item = state.catalog.find((entry) => entry.id === state.currentId);
        if (item) item.status = 'actif';
        bag.note.textContent = 'Modèle partagé. Enregistrer modifie ce workflow pour les projets qui n\'ont pas encore leur copie.';
        applyWorkflow(body);
        bag.app.dispatchEvent(new CustomEvent('workflow-open', {
          detail: { id: state.currentId, ready: !!(body.workflow.steps || []).length }
        }));
        bag.app.dispatchEvent(new CustomEvent('workflow-open', {
          detail: { id: state.currentId, ready: !!(body.workflow.steps || []).length }
        }));
      } catch (error) {
        bag.showMessage(error.message || 'Écriture impossible', false);
      } finally {
        state.busy = false;
        bag.draftButton.disabled = false;
      }
    });

    bag.tools.addEventListener('click', async (event) => {
      const button = event.target.closest('[data-add-step]');
      if (!button || !state.currentId || state.busy) return;
      state.busy = true;
      try {
        const body = await send(path('/steps'), 'POST', { kind: button.getAttribute('data-add-step') });
        applyWorkflow(body, body.stepId);
        const field = form.querySelector('[name="title"]');
        if (!form.hidden && field) field.focus();
      } catch (error) {
        bag.showMessage(error.message || 'Ajout impossible', false);
      } finally {
        state.busy = false;
      }
    });

    form.addEventListener('click', async (event) => {
      const dropNeed = event.target.closest('[data-need-remove]');
      const addNeed = event.target.closest('[data-need-add]');
      const dropStep = event.target.closest('[data-step-delete]');
      if ((!dropNeed && !addNeed && !dropStep) || !state.currentId || state.busy) return;
      if (dropStep && !window.confirm('Supprimer cette étape ?')) return;
      state.busy = true;
      try {
        let body;
        if (dropStep) {
          body = await send(path(`/steps/${encodeURIComponent(state.selected)}`), 'DELETE');
          state.selected = '';
        } else if (addNeed) {
          body = await send(path(`/steps/${encodeURIComponent(state.selected)}/needs`), 'POST', {});
        } else {
          const needId = dropNeed.getAttribute('data-need-remove');
          body = await send(path(`/steps/${encodeURIComponent(state.selected)}/needs/${encodeURIComponent(needId)}`), 'DELETE');
        }
        applyWorkflow(body);
      } catch (error) {
        bag.showMessage(error.message || 'Action impossible', false);
      } finally {
        state.busy = false;
      }
    });
  }

  window.bindProjectWorkflowActions = bindProjectWorkflowActions;
}());
