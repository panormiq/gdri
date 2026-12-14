/**
 * FICHIER : modules/parc/frontend/assets/js/parc-app.js
 * RÔLE : Choix du client GDERPI et liste de ses machines.
 */
(function initParcApp(global) {
  'use strict';

  const state = { client: null, machines: [], machine: null };
  let clientRows = [];
  let clientTimer = null;
  let statusTimer = null;

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function status(message, kind) {
    const el = document.getElementById('parc-status');
    if (!el) return;
    el.hidden = !message;
    el.className = 'parc-status' + (kind === 'error' ? ' parc-status--error' : '');
    el.textContent = message || '';
    clearTimeout(statusTimer);
    if (message) {
      statusTimer = setTimeout(function () { el.hidden = true; }, 3200);
    }
  }

  function renderClient() {
    const add = document.getElementById('parc-machine-add');
    const title = document.getElementById('parc-machines-title');
    if (add) add.disabled = !state.client;
    if (title) {
      title.textContent = state.client
        ? 'Machines — ' + (state.client.displayName || 'Client')
        : 'Machines';
    }
    renderClientList();
  }

  function renderClientList() {
    const list = document.getElementById('parc-client-results');
    if (!list) return;
    if (!clientRows.length) {
      list.innerHTML = '<li class="parc-empty-row">Aucun client.</li>';
      return;
    }
    list.innerHTML = clientRows.map(function (client) {
      const active = state.client && state.client.clientId === client.clientId ? ' is-active' : '';
      const meta = [client.ville, client.email].filter(Boolean).join(' · ');
      return '<li><button type="button" class="parc-pick' + active + '" data-client-id="' +
        escapeHtml(client.clientId) + '" data-client-name="' + escapeHtml(client.displayName || '') +
        '" data-client-ville="' + escapeHtml(client.ville || '') + '"><strong>' +
        escapeHtml(client.displayName || 'Client') + '</strong>' +
        (meta ? '<small>' + escapeHtml(meta) + '</small>' : '') + '</button></li>';
    }).join('');
  }

  function renderMachines() {
    const list = document.getElementById('parc-machine-list');
    if (!list) return;
    if (!state.client) {
      list.innerHTML = '';
      return;
    }
    if (!state.machines.length) {
      list.innerHTML = '<li class="parc-hint">Aucune machine pour ce client.</li>';
      return;
    }
    list.innerHTML = state.machines.map(function (machine) {
      const active = state.machine && state.machine.machineId === machine.machineId ? ' is-active' : '';
      const serie = machine.numeroSerie ? 'n° ' + machine.numeroSerie : 'sans n° de série';
      return '<li><button type="button" class="parc-machine' + active + '" data-machine-id="' +
        escapeHtml(machine.machineId) + '"><strong>' + escapeHtml(machine.nom) + '</strong><small>' +
        escapeHtml(serie) + ' · ' + machine.ligneCount + ' ' +
        (Number(machine.ligneCount) === 1 ? 'pièce' : 'pièces') +
        '</small></button></li>';
    }).join('');
  }

  async function loadMachines() {
    if (!state.client) {
      state.machines = [];
      renderMachines();
      return;
    }
    const res = await global.ParcApi.call('/machines?clientId=' + encodeURIComponent(state.client.clientId));
    state.machines = res.data || [];
    renderMachines();
  }

  async function openMachine(id) {
    const res = await global.ParcApi.call('/machines/' + encodeURIComponent(id));
    state.machine = res.data;
    renderMachines();
    global.ParcDetail.render(state.machine);
  }

  async function searchClients(q) {
    const res = await global.ParcApi.call('/clients' + (q ? '?q=' + encodeURIComponent(q) : ''));
    clientRows = res.data || [];
    renderClientList();
  }

  async function addMachine() {
    if (!state.client) return;
    const res = await global.ParcApi.call('/machines', {
      method: 'POST',
      body: { clientId: state.client.clientId, nom: 'Nouvelle machine' }
    });
    state.machine = res.data;
    await loadMachines();
    global.ParcDetail.render(state.machine);
    status('Machine créée.');
  }

  function bind() {
    const search = document.getElementById('parc-client-search');
    search.addEventListener('input', function () {
      clearTimeout(clientTimer);
      const value = search.value.trim();
      clientTimer = setTimeout(function () {
        searchClients(value).catch(function (error) { status(error.message, 'error'); });
      }, 200);
    });
    document.getElementById('parc-client-results').addEventListener('click', function (event) {
      const button = event.target.closest('[data-client-id]');
      if (!button) return;
      state.client = {
        clientId: button.getAttribute('data-client-id'),
        displayName: button.getAttribute('data-client-name'),
        ville: button.getAttribute('data-client-ville')
      };
      state.machine = null;
      document.getElementById('parc-client-results').innerHTML = '';
      renderClient();
      global.ParcDetail.render(null);
      loadMachines().catch(function (error) { status(error.message, 'error'); });
    });
    document.getElementById('parc-machine-list').addEventListener('click', function (event) {
      const button = event.target.closest('[data-machine-id]');
      if (!button) return;
      openMachine(button.getAttribute('data-machine-id')).catch(function (error) {
        status(error.message, 'error');
      });
    });
    document.getElementById('parc-machine-add').addEventListener('click', function () {
      addMachine().catch(function (error) { status(error.message, 'error'); });
    });
  }

  global.ParcApp = {
    state: state,
    escapeHtml: escapeHtml,
    status: status,
    loadMachines: loadMachines,
    openMachine: openMachine
  };

  document.addEventListener('DOMContentLoaded', function () {
    global.ParcDetail.bind();
    bind();
    renderClient();
    searchClients('').catch(function (error) { status(error.message, 'error'); });
  });
})(window);
