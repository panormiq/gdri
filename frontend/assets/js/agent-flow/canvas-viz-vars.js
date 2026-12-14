/**
 * RÔLE : variables propres (titre de page, nom d’élément…) pour pages / items génériques.
 * EXPOSE : window.AgentFlowVizVars
 * NE PAS : toucher au canvas, appeler l’API.
 */
(function (global) {
  var SUGGESTED = [
    { key: 'title', label: 'Titre de la page' },
    { key: 'zone_title', label: 'Titre de la zone' },
    { key: 'item_name', label: 'Nom d’un élément' },
    { key: 'item_name_plural', label: 'Nom des éléments' }
  ];

  var SKIP_MAP = { title: 1, logo: 1, collection: 1, value: 1 };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function slugKey(raw) {
    return String(raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40);
  }

  function actionKeys(node) {
    var vars = (node && node.config && Array.isArray(node.config.variables)) ? node.config.variables : [];
    var have = {};
    vars.forEach(function (v) {
      if (v && v.key) have[String(v.key)] = true;
    });
    return have;
  }

  function ensureVizVars(node) {
    if (!node || !node.config) return;
    if (!Array.isArray(node.config.vars)) node.config.vars = [];
    if (!node.config.varValues || typeof node.config.varValues !== 'object') node.config.varValues = {};
    if (!node.config.map || typeof node.config.map !== 'object') node.config.map = {};
  }

  function suggestedMissing(have) {
    return SUGGESTED.filter(function (row) {
      return !have[row.key] && !(row.key === 'title' && have.page_title);
    });
  }

  function chipsHtml(missing, attr, wrap) {
    if (!missing.length) return '';
    var html = wrap
      ? '<div class="agent-compose-ops" style="margin:8px 0 0;display:flex;flex-wrap:wrap;gap:6px;">'
      : '';
    missing.forEach(function (row) {
      html += '<button type="button" class="agent-compose-chip" ' + attr + '="'
        + escapeHtml(row.key) + '" data-chrome-label="' + escapeHtml(row.label) + '">'
        + escapeHtml(row.label) + '</button>';
    });
    if (wrap) html += '</div>';
    return html;
  }

  function actionAddHtml(node) {
    var missing = suggestedMissing(actionKeys(node));
    var html = '<p class="empty" style="margin:10px 0 0;">Variables propres (titre de page, nom des éléments…) pour des pages ou items génériques.</p>';
    html += chipsHtml(missing, 'data-add-chrome-var', true);
    html += '<button type="button" class="btn-agent-ghost" data-add-own-var="action" style="margin-top:8px;">+ Variable</button>';
    return html;
  }

  function suggestChipsHtml(node) {
    return chipsHtml(suggestedMissing(actionKeys(node)), 'data-add-chrome-var', false);
  }

  function mergeSlots(slots, node) {
    var list = Array.isArray(slots) ? slots.slice() : [];
    var seen = {};
    list.forEach(function (s) {
      if (s && s.key) seen[s.key] = true;
    });
    ensureVizVars(node);
    (node.config.vars || []).forEach(function (v) {
      if (!v || !v.key || seen[v.key] || SKIP_MAP[v.key]) return;
      seen[v.key] = true;
      list.push({ key: v.key, label: v.label || v.key });
    });
    SUGGESTED.forEach(function (row) {
      if (row.key === 'title' || seen[row.key]) return;
      seen[row.key] = true;
      list.push({ key: row.key, label: row.label, chrome: true });
    });
    return list;
  }

  function extrasHtml(node, helpers) {
    var h = helpers || {};
    var esc = h.escapeHtml || escapeHtml;
    var optionsHtml = typeof h.optionsHtml === 'function' ? h.optionsHtml : function () { return '<option value="">— saisir manuellement —</option>'; };
    var mappedValue = typeof h.mappedValue === 'function' ? h.mappedValue : function () { return ''; };
    ensureVizVars(node);
    var chromeSlots = SUGGESTED.filter(function (row) { return row.key !== 'title'; });
    var custom = (node.config.vars || []).filter(function (v) {
      return v && v.key && !SKIP_MAP[v.key] && !SUGGESTED.some(function (s) { return s.key === v.key; });
    });
    var rows = chromeSlots.concat(custom);
    var html = '<h4 class="agent-config-section">Variables propres</h4>';
    html += '<p class="empty" style="margin:0 0 8px;">Libellés de page / d’éléments, ou une variable à vous. Le métier vient de l’Action ; ici on relie ou on saisit.</p>';
    rows.forEach(function (slot) {
      var selected = mappedValue(node, slot);
      var literal = String((node.config.varValues && node.config.varValues[slot.key]) || '').trim();
      var showManual = !selected;
      html += '<div class="form-group"><label>' + esc(slot.label || slot.key) + '</label>';
      html += '<select data-key="vizMap:' + esc(slot.key) + '">' + optionsHtml(selected) + '</select>';
      html += '<input type="text" data-key="varValue:' + esc(slot.key) + '" maxlength="80" value="'
        + esc(literal) + '" placeholder="' + esc(slot.label || slot.key) + '"'
        + ' style="margin-top:6px;background:#111827;color:#e2e8f0;border-color:#1f2937;width:100%;'
        + (showManual ? '' : 'display:none;') + '">';
      html += '</div>';
    });
    html += '<button type="button" class="btn-agent-ghost" data-add-own-var="viz">+ Variable</button>';
    return html;
  }

  function addVizVar(node, key, label) {
    ensureVizVars(node);
    var k = slugKey(key);
    if (!k || SKIP_MAP[k]) return '';
    if (!(node.config.vars || []).some(function (v) { return v && v.key === k; })) {
      node.config.vars.push({ key: k, label: String(label || k) });
    }
    if (node.config.varValues[k] == null) node.config.varValues[k] = '';
    return k;
  }

  function setVarValue(node, key, value) {
    ensureVizVars(node);
    var k = String(key || '').trim();
    if (!k) return;
    node.config.varValues[k] = value;
  }

  function bind(host, node, api) {
    if (!host || !node) return;
    var hooks = api || {};
    var render = typeof hooks.render === 'function' ? hooks.render : function () {};
    host.querySelectorAll('[data-add-chrome-var]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        var key = btn.getAttribute('data-add-chrome-var') || '';
        var label = btn.getAttribute('data-chrome-label') || key;
        if (typeof hooks.addActionVar === 'function') hooks.addActionVar(key, label);
        else addVizVar(node, key, label);
        render();
      });
    });
    host.querySelectorAll('[data-add-own-var]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        var kind = btn.getAttribute('data-add-own-var') || '';
        var label = window.prompt('Nom de la variable (ex. Titre de la page, Nom d’un élément)', '');
        if (!label) return;
        var key = slugKey(label);
        if (!key) return;
        if (kind === 'action' && typeof hooks.addActionVar === 'function') hooks.addActionVar(key, label);
        else addVizVar(node, key, label);
        render();
      });
    });
    host.querySelectorAll('[data-key^="varValue:"]').forEach(function (input) {
      input.addEventListener('input', function () {
        setVarValue(node, String(input.getAttribute('data-key') || '').slice('varValue:'.length), input.value);
      });
      input.addEventListener('change', function () {
        setVarValue(node, String(input.getAttribute('data-key') || '').slice('varValue:'.length), input.value);
        render();
      });
    });
  }

  var api = {
    SUGGESTED: SUGGESTED,
    slugKey: slugKey,
    actionAddHtml: actionAddHtml,
    suggestChipsHtml: suggestChipsHtml,
    extrasHtml: extrasHtml,
    mergeSlots: mergeSlots,
    addVizVar: addVizVar,
    bind: bind
  };
  global.AgentFlowVizVars = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
