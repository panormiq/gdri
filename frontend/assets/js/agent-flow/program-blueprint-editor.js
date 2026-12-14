/**
 * Éditeur du mode program-blueprint.
 * Réutilise la coque de l'éditeur agent, mais possède son état et ses API.
 * Expose window.AgentProgramBlueprint.
 */
(function() {
  'use strict';

  var cfg = window.AGENT_FLOW_EDITOR || {};
  var API = String(cfg.apiBase || '').replace(/\/$/, '') + '/agent-flows';
  var Contracts = window.AgentProgramBlueprintContracts;
  var LABELS = Contracts ? Contracts.LABELS : {};
  var state = {
    blueprint: null,
    selectedNodeId: null,
    busy: false
  };

  function shouldTakeOver() {
    return String(cfg.editorMode || '').toLowerCase() === 'program';
  }

  function headers() {
    return {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + String(cfg.jwt || '')
    };
  }

  function request(path, options) {
    var init = options || {};
    init.headers = Object.assign({}, headers(), init.headers || {});
    return fetch(API + path, init).then(function(response) {
      return response.json().catch(function() { return {}; }).then(function(body) {
        if (!response.ok || body.success === false) {
          var error = new Error(body.message || ('Erreur HTTP ' + response.status));
          error.status = response.status;
          throw error;
        }
        return body;
      });
    });
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function selectedNode() {
    var nodes = state.blueprint && state.blueprint.canvas
      ? state.blueprint.canvas.nodes || []
      : [];
    return nodes.find(function(node) { return node.id === state.selectedNodeId; }) || null;
  }

  function setStatus(message, kind) {
    var host = document.getElementById('programBlueprintStatus');
    if (!host) return;
    host.textContent = message || '';
    host.className = 'program-blueprint-status ' + (kind || '');
  }

  function setBusy(value) {
    state.busy = !!value;
    document.querySelectorAll('[data-program-action]').forEach(function(element) {
      element.disabled = state.busy;
    });
  }

  function updateUrl(blueprintId) {
    if (!window.history || !window.history.replaceState) return;
    var url = new URL(window.location.href);
    url.searchParams.set('mode', 'program');
    url.searchParams.set('blueprintId', blueprintId);
    url.searchParams.delete('flowId');
    window.history.replaceState({}, '', url.toString());
    cfg.blueprintId = blueprintId;
  }

  function parentAllows(type, parent) {
    return !!Contracts && Contracts.parentAllows(type, parent);
  }

  function childrenOf(parentId) {
    return (state.blueprint.canvas.nodes || []).filter(function(node) {
      return node.parentId === parentId;
    });
  }

  function renderBranch(node) {
    var children = childrenOf(node.id);
    return [
      '<li class="program-tree-item">',
      '<button type="button" class="program-node-card',
      node.id === state.selectedNodeId ? ' is-selected' : '',
      '" data-program-node="', escapeHtml(node.id), '">',
      '<span class="program-node-type">', escapeHtml(LABELS[node.type] || 'Programme'), '</span>',
      '<strong>', escapeHtml(node.name), '</strong>',
      node.technology ? '<small>' + escapeHtml(node.technology) + '</small>' : '',
      '</button>',
      children.length
        ? '<ul class="program-tree-children">' + children.map(renderBranch).join('') + '</ul>'
        : '',
      '</li>'
    ].join('');
  }

  function renderCanvas() {
    var host = document.getElementById('agentCanvas');
    if (!host || !state.blueprint) return;
    var nodes = state.blueprint.canvas.nodes || [];
    var root = nodes.find(function(node) {
      return node.type === 'program' && !node.parentId;
    });
    host.className = 'agent-canvas program-blueprint-canvas';
    host.innerHTML = root
      ? '<ul class="program-tree-root">' + renderBranch(root) + '</ul>'
      : '<p class="empty">Aucun programme racine.</p>';
    host.querySelectorAll('[data-program-node]').forEach(function(button) {
      button.addEventListener('click', function() {
        state.selectedNodeId = button.getAttribute('data-program-node');
        renderAll();
      });
    });
  }

  function renderPalette() {
    var host = document.getElementById('agentPalette');
    if (!host || !state.blueprint) return;
    var parent = selectedNode();
    var buttons = Object.keys(LABELS).filter(function(type) {
      return parentAllows(type, parent);
    }).map(function(type) {
      return [
        '<button type="button" class="program-palette-item" data-program-add="',
        escapeHtml(type), '" data-program-action>',
        '<strong>+ ', escapeHtml(LABELS[type]), '</strong>',
        '<small>Enfant de ', escapeHtml(parent ? parent.name : ''), '</small>',
        '</button>'
      ].join('');
    });
    host.innerHTML = [
      '<section class="program-assistant">',
      '<label for="programAssistantInput">Assistant de conception</label>',
      '<textarea id="programAssistantInput" rows="4" placeholder="Ex. Ajoute un backend et propose sa technologie"></textarea>',
      '<button type="button" class="btn-agent" id="btnProgramRoute" data-program-action>Analyser la demande</button>',
      '<div id="programAssistantResult" class="program-assistant-result"></div>',
      '</section>',
      '<div class="program-palette-separator"></div>',
      buttons.length ? buttons.join('') : '<p class="empty">Sélectionnez un bloc pouvant recevoir des enfants.</p>'
    ].join('');
    host.querySelectorAll('[data-program-add]').forEach(function(button) {
      button.addEventListener('click', function() {
        addChild(button.getAttribute('data-program-add'));
      });
    });
    var routeButton = document.getElementById('btnProgramRoute');
    if (routeButton) routeButton.addEventListener('click', routeAssistant);
  }

  function renderInspector() {
    var host = document.getElementById('agentConfig');
    if (!host) return;
    var node = selectedNode();
    if (!node) {
      host.innerHTML = '<p class="empty">Sélectionnez un bloc.</p>';
      return;
    }
    host.innerHTML = [
      '<div class="program-inspector">',
      '<p class="program-node-type">', escapeHtml(LABELS[node.type] || 'Programme'), '</p>',
      '<label>Nom</label>',
      '<input id="programNodeName" class="form-control" value="', escapeHtml(node.name), '">',
      '<label>Responsabilité</label>',
      '<textarea id="programNodeResponsibility" class="form-control" rows="4">', escapeHtml(node.responsibility), '</textarea>',
      '<label>Technologie</label>',
      '<input id="programNodeTechnology" class="form-control" value="', escapeHtml(node.technology), '" placeholder="Ex. React, Node.js">',
      '<label>État</label>',
      '<select id="programNodeStatus" class="form-control">',
      ['proposed', 'reviewed', 'approved', 'ready-for-generation'].map(function(status) {
        return '<option value="' + status + '"' + (node.status === status ? ' selected' : '') + '>' + status + '</option>';
      }).join(''),
      '</select>',
      '<button type="button" class="btn-agent" id="btnProgramUpdateNode" data-program-action>Mettre à jour</button>',
      node.type !== 'program'
        ? '<button type="button" class="btn-agent-ghost btn-agent-danger" id="btnProgramDeleteNode" data-program-action>Supprimer</button>'
        : '',
      '</div>'
    ].join('');
    document.getElementById('btnProgramUpdateNode').addEventListener('click', updateSelectedNode);
    var remove = document.getElementById('btnProgramDeleteNode');
    if (remove) remove.addEventListener('click', deleteSelectedNode);
  }

  function renderAll() {
    if (!state.blueprint) return;
    var name = document.getElementById('agentName');
    if (name) name.value = state.blueprint.name || '';
    renderCanvas();
    renderPalette();
    renderInspector();
    setBusy(state.busy);
  }

  function applyOperations(operations) {
    if (!state.blueprint || state.busy) return Promise.resolve();
    setBusy(true);
    setStatus('Enregistrement…');
    return request('/program-blueprints/' + encodeURIComponent(state.blueprint._id) + '/operations', {
      method: 'POST',
      body: JSON.stringify({
        expectedRevision: state.blueprint.revision,
        operations: operations
      })
    }).then(function(body) {
      state.blueprint = body.blueprint;
      setStatus('Enregistré', 'success');
      renderAll();
      return body;
    }).catch(function(error) {
      setStatus(error.message, 'error');
      throw error;
    }).finally(function() {
      setBusy(false);
    });
  }

  function addChild(type) {
    var parent = selectedNode();
    if (!parentAllows(type, parent)) return;
    var name = window.prompt('Nom du bloc ' + LABELS[type] + ' :', LABELS[type]);
    if (!name) return;
    applyOperations([{
      operation: 'createNode',
      node: {
        type: type,
        parentId: parent.id,
        name: name,
        position: { x: 0, y: 0 }
      }
    }]).then(function(body) {
      var result = body.results && body.results[0];
      if (result && result.id) state.selectedNodeId = result.id;
      renderAll();
    }).catch(function() {});
  }

  function updateSelectedNode() {
    var node = selectedNode();
    if (!node) return;
    var changes = {
      name: document.getElementById('programNodeName').value,
      responsibility: document.getElementById('programNodeResponsibility').value,
      technology: document.getElementById('programNodeTechnology').value,
      status: document.getElementById('programNodeStatus').value
    };
    applyOperations([{ operation: 'updateNode', nodeId: node.id, changes: changes }])
      .catch(function() {});
  }

  function deleteSelectedNode() {
    var node = selectedNode();
    if (!node || node.type === 'program') return;
    if (!window.confirm('Supprimer ce bloc et tous ses enfants ?')) return;
    var parentId = node.parentId;
    applyOperations([{ operation: 'deleteNode', nodeId: node.id }]).then(function() {
      state.selectedNodeId = parentId;
      renderAll();
    }).catch(function() {});
  }

  function routeAssistant() {
    var input = document.getElementById('programAssistantInput');
    var output = document.getElementById('programAssistantResult');
    var message = input ? input.value.trim() : '';
    if (!message || !output || state.busy) return;
    setBusy(true);
    output.textContent = 'Analyse…';
    request('/program-scripts/route', {
      method: 'POST',
      body: JSON.stringify({
        message: message,
        context: {
          blueprintId: String(state.blueprint._id || ''),
          phase: state.blueprint.phase,
          activeScriptId: state.blueprint.activeScript && state.blueprint.activeScript.scriptId,
          selectedNode: selectedNode(),
          blueprintSummary: state.blueprint.name + ' — ' + (state.blueprint.description || '')
        }
      })
    }).then(function(body) {
      var result = body.data || {};
      var script = result.scriptId || (result.draftScript && result.draftScript.label) || 'Aucun script';
      output.innerHTML = [
        '<strong>', escapeHtml(script), '</strong>',
        '<span>Confiance : ', Math.round((result.confidence || 0) * 100), '%</span>',
        result.message ? '<p>' + escapeHtml(result.message) + '</p>' : '',
        result.draftScript ? '<em>Script temporaire à valider — non exécuté.</em>' : ''
      ].join('');
    }).catch(function(error) {
      output.textContent = error.message;
    }).finally(function() {
      setBusy(false);
    });
  }

  function saveBlueprint() {
    if (!state.blueprint || state.busy) return;
    var name = document.getElementById('agentName');
    state.blueprint.name = name && name.value.trim() ? name.value.trim() : state.blueprint.name;
    var root = state.blueprint.canvas.nodes.find(function(node) { return node.type === 'program'; });
    if (root) root.name = state.blueprint.name;
    setBusy(true);
    request('/program-blueprints/' + encodeURIComponent(state.blueprint._id), {
      method: 'PUT',
      body: JSON.stringify({
        expectedRevision: state.blueprint.revision,
        blueprint: state.blueprint
      })
    }).then(function(body) {
      state.blueprint = body.blueprint;
      setStatus('Enregistré', 'success');
      renderAll();
    }).catch(function(error) {
      setStatus(error.message, 'error');
    }).finally(function() {
      setBusy(false);
    });
  }

  function configureShell() {
    document.body.classList.add('program-blueprint-mode');
    var title = document.querySelector('.agent-editor-toolbar h1');
    var sub = document.querySelector('.agent-editor-toolbar .sub');
    if (title) title.textContent = cfg.blueprintId ? 'Éditer un programme' : 'Créer un programme';
    if (sub) sub.textContent = 'Blueprint · surfaces · modules · fichiers · communications';
    var paletteTitle = document.querySelector('.agent-palette-head h3');
    if (paletteTitle) paletteTitle.textContent = 'Assistant et blocs';
    ['btnRunAgent', 'btnStopRun', 'btnClearRun', 'btnLivePreview', 'agentInteractionMode', 'agentEnabled', 'agentImageUrl']
      .forEach(function(id) {
        var element = document.getElementById(id);
        if (element) element.style.display = 'none';
      });
    var tabs = document.getElementById('agentEditorTabs');
    var context = document.querySelector('.agent-editor-context');
    if (tabs) tabs.style.display = 'none';
    if (context) context.style.display = 'none';
    var hookButton = document.getElementById('btnHookPalette');
    var launchButton = document.getElementById('btnPaletteLaunchApp');
    if (hookButton) hookButton.style.display = 'none';
    if (launchButton) launchButton.style.display = 'none';
    var status = document.createElement('span');
    status.id = 'programBlueprintStatus';
    status.className = 'program-blueprint-status';
    var actions = document.querySelector('.agent-editor-actions');
    if (actions) actions.insertBefore(status, actions.firstChild);
    var save = document.getElementById('btnSaveAgent');
    if (save) {
      save.setAttribute('data-program-action', '');
      save.addEventListener('click', saveBlueprint);
    }
  }

  function loadOrCreate() {
    if (cfg.blueprintId) {
      return request('/program-blueprints/' + encodeURIComponent(cfg.blueprintId))
        .then(function(body) { return body.blueprint; });
    }
    return request('/program-blueprints', {
      method: 'POST',
      body: JSON.stringify({ name: 'Nouveau programme' })
    }).then(function(body) {
      updateUrl(String(body.blueprint._id));
      return body.blueprint;
    });
  }

  function boot() {
    configureShell();
    setStatus('Chargement…');
    loadOrCreate().then(function(blueprint) {
      state.blueprint = blueprint;
      var root = blueprint.canvas.nodes.find(function(node) { return node.type === 'program'; });
      state.selectedNodeId = root ? root.id : null;
      setStatus('Prêt', 'success');
      renderAll();
    }).catch(function(error) {
      setStatus(error.message, 'error');
      var canvas = document.getElementById('agentCanvas');
      if (canvas) canvas.innerHTML = '<p class="empty">' + escapeHtml(error.message) + '</p>';
    });
  }

  window.AgentProgramBlueprint = {
    shouldTakeOver: shouldTakeOver,
    boot: boot
  };
})();
