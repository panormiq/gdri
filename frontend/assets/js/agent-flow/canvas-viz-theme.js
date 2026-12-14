/**
 * RÔLE : zone de configuration générale du site (palette, typo, boutons, champs).
 * EXPOSE : window.AgentFlowVizTheme
 * NE PAS : toucher au canvas, appeler l’API.
 */
(function (global) {
  var GROUPS = [
    { id: 'identity', label: 'Identité' },
    { id: 'palette', label: 'Palette' },
    { id: 'type', label: 'Typographie' },
    { id: 'buttons', label: 'Boutons' },
    { id: 'fields', label: 'Champs' },
    { id: 'layout', label: 'Mise en page' }
  ];

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function groupLabel(id) {
    var hit = GROUPS.filter(function (g) { return g.id === id; })[0];
    return hit ? hit.label : id;
  }

  function groupedFields(fields) {
    var seen = {};
    var groups = [];
    (fields || []).forEach(function (field) {
      if (!field || !field.key) return;
      var id = String(field.group || 'layout').trim() || 'layout';
      if (!seen[id]) {
        seen[id] = { id: id, label: groupLabel(id), fields: [] };
        groups.push(seen[id]);
      }
      seen[id].fields.push(field);
    });
    return groups;
  }

  function hexOf(record, key, fallback) {
    var v = record && record[key] != null ? String(record[key]).trim() : '';
    return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) ? v : fallback;
  }

  function previewHtml(record) {
    var r = record || {};
    var primary = hexOf(r, 'primary', '#7c3aed');
    var secondary = hexOf(r, 'secondary', '#0ea5e9');
    var bg = hexOf(r, 'background', '#0f172a');
    var surface = hexOf(r, 'surface', '#111827');
    var text = hexOf(r, 'text', '#e2e8f0');
    var muted = hexOf(r, 'muted', '#94a3b8');
    var border = hexOf(r, 'border', '#1f2937');
    var danger = hexOf(r, 'danger', '#b91c1c');
    var font = String(r.fontFamily || 'Inter, Segoe UI, system-ui, sans-serif');
    var titleFont = String(r.headingFont || font);
    var h1 = String(r.titleSize || '1.75rem');
    var body = String(r.bodySize || '1rem');
    var radiusBtn = String(r.buttonRadius || '10px');
    var radiusField = String(r.fieldRadius || '8px');
    var fieldBg = hexOf(r, 'fieldBg', '#020617');
    var html = '<div id="vizThemePreview" class="agent-theme-preview" style="margin:0 0 16px;border-radius:12px;overflow:hidden;border:1px solid #334155;background:'
      + escapeHtml(bg) + ';font-family:' + escapeHtml(font) + ';font-size:' + escapeHtml(body) + ';color:' + escapeHtml(text) + ';">';
    html += '<div style="display:flex;align-items:center;gap:8px;padding:10px 14px;background:'
      + escapeHtml(primary) + ';color:#fff;font-family:' + escapeHtml(titleFont) + ';font-weight:800;">'
      + escapeHtml(r.brand || 'Marque') + '</div>';
    html += '<div style="padding:14px 16px;">';
    html += '<div style="font-family:' + escapeHtml(titleFont) + ';font-size:' + escapeHtml(h1)
      + ';font-weight:800;letter-spacing:-.03em;line-height:1.15;margin:0 0 6px;">Titre de page</div>';
    html += '<p style="margin:0 0 12px;color:' + escapeHtml(muted) + ';font-size:.85em;">Texte courant · secondaire ' + escapeHtml(secondary) + '</p>';
    html += '<label style="display:block;margin:0 0 12px;font-size:.75rem;font-weight:700;">Champ'
      + '<input type="text" disabled value="Exemple" style="display:block;width:100%;margin-top:4px;padding:8px 10px;border-radius:'
      + escapeHtml(radiusField) + ';border:1px solid ' + escapeHtml(border) + ';background:'
      + escapeHtml(fieldBg) + ';color:' + escapeHtml(text) + ';font:inherit;"></label>';
    html += '<div style="display:flex;gap:8px;flex-wrap:wrap;">';
    html += '<span style="display:inline-flex;align-items:center;padding:8px 14px;border-radius:'
      + escapeHtml(radiusBtn) + ';background:' + escapeHtml(primary) + ';color:#fff;font-weight:700;font-size:.8rem;">Bouton</span>';
    html += '<span style="display:inline-flex;align-items:center;padding:8px 14px;border-radius:'
      + escapeHtml(radiusBtn) + ';background:transparent;color:' + escapeHtml(text) + ';border:1px solid '
      + escapeHtml(border) + ';font-weight:700;font-size:.8rem;">Secondaire</span>';
    html += '<span style="display:inline-flex;align-items:center;padding:8px 14px;border-radius:'
      + escapeHtml(radiusBtn) + ';background:' + escapeHtml(danger) + ';color:#fff;font-weight:700;font-size:.8rem;">Danger</span>';
    html += '</div></div></div>';
    return html;
  }

  function fieldHtml(field, value, renderField) {
    if (typeof renderField === 'function') return renderField(field, value);
    var key = field && field.key ? field.key : '';
    return '<label class="form-group">' + escapeHtml((field && field.label) || key)
      + '<input class="form-control" data-atelier-field="' + escapeHtml(key) + '" value="'
      + escapeHtml(value == null ? '' : value) + '"></label>';
  }

  function fieldsHtml(fields, record, renderField) {
    var src = record || {};
    var html = previewHtml(src);
    html += '<p class="empty" style="margin:0 0 12px;">Configuration générale du site. Ces jetons s’appliquent à toute l’app (couleurs, titres, boutons, champs).</p>';
    groupedFields(fields).forEach(function (group) {
      html += '<section class="agent-theme-group" data-theme-group="' + escapeHtml(group.id) + '">';
      html += '<h4 class="agent-theme-group__title">' + escapeHtml(group.label) + '</h4>';
      if (group.id === 'palette') html += '<div class="agent-theme-swatches">';
      group.fields.forEach(function (field) {
        html += fieldHtml(field, src[field.key], renderField);
      });
      if (group.id === 'palette') html += '</div>';
      html += '</section>';
    });
    return html;
  }

  function readRecord(host) {
    var values = {};
    if (!host) return values;
    host.querySelectorAll('[data-atelier-field], [data-setting]').forEach(function (el) {
      var key = el.getAttribute('data-atelier-field') || el.getAttribute('data-setting');
      if (!key) return;
      if (el.type === 'checkbox') values[key] = !!el.checked;
      else values[key] = el.value;
    });
    return values;
  }

  function bindPreview(host) {
    if (!host || host.getAttribute('data-theme-preview') === '1') return;
    host.setAttribute('data-theme-preview', '1');
    host.addEventListener('input', function () {
      var preview = host.querySelector('#vizThemePreview');
      if (!preview) return;
      var wrap = document.createElement('div');
      wrap.innerHTML = previewHtml(readRecord(host));
      if (wrap.firstChild) preview.replaceWith(wrap.firstChild);
    });
  }

  function mergeIntoDesign(design, record) {
    var next = Object.assign({}, design || {}, record || {});
    var colors = Object.assign({}, (design && design.colors) || {});
    ['primary', 'secondary', 'background', 'surface', 'text', 'muted'].forEach(function (key) {
      if (record && record[key]) colors[key] = record[key];
    });
    next.colors = colors;
    if (record && record.logoUrl != null) next.logoUrl = record.logoUrl;
    if (record && record.brand != null) next.brand = record.brand;
    if (record && Array.isArray(record.zones)) next.zones = record.zones;
    next.theme = record || (design && design.theme) || {};
    return next;
  }

  var api = {
    GROUPS: GROUPS,
    groupedFields: groupedFields,
    previewHtml: previewHtml,
    fieldsHtml: fieldsHtml,
    bindPreview: bindPreview,
    mergeIntoDesign: mergeIntoDesign,
    readRecord: readRecord
  };
  global.AgentFlowVizTheme = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
