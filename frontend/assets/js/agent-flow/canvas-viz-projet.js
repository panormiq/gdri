/**
 * RÔLE : lecture de la vue Projet — liens, entrées/sorties, contrat de données.
 * EXPOSE : window.AgentFlowVizProjet
 * NE PAS : dessiner le canvas, enregistrer le flux.
 */
(function (global) {
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function clip(value) {
    var text = String(value || '').replace(/\s+/g, ' ').trim();
    if (text.length <= 80) return text;
    return text.slice(0, 79) + '…';
  }

  function linkLine(row) {
    var name = escapeHtml((row && row.name) || 'Bloc');
    var port = row && row.port ? ' · ' + escapeHtml(row.port) : '';
    return '<div class="agent-conn-row"><strong>' + name + '</strong><span>' + port.replace(/^ · /, '') + '</span></div>';
  }

  function section(title, body) {
    return '<h4 class="agent-config-section">' + escapeHtml(title) + '</h4>' + body;
  }

  function linkBlock(title, rows, empty) {
    if (!rows || !rows.length) {
      return '<p class="empty" style="margin:0 0 8px;">' + escapeHtml(empty) + '</p>';
    }
    return '<p class="empty" style="margin:0 0 4px;">' + escapeHtml(title) + '</p>'
      + rows.map(linkLine).join('');
  }

  function panelHtml(pack) {
    var data = pack || {};
    var html = '<div class="agent-viz-hook" style="margin:0 0 12px;padding:10px;border:1px solid #1f2937;border-radius:8px;background:#0f172a;">';
    html += '<p class="empty" style="margin:0 0 10px;">Vue <strong style="color:#e2e8f0;">Projet</strong>. Liens, entrées / sorties, et contrat de données.</p>';
    html += section('Liens',
      linkBlock('Vers ce bloc', data.incoming, 'Aucun lien entrant.')
      + linkBlock('Depuis ce bloc', data.outgoing, 'Aucun lien sortant.'));
    var inputs = data.inputs || [];
    var io = '';
    if (!inputs.length) {
      io += '<p class="empty" style="margin:0 0 8px;">Aucune entrée sur ce bloc.</p>';
    } else {
      inputs.forEach(function (row) {
        var value = clip(row && row.value);
        io += '<div class="agent-conn-row"><span>' + escapeHtml((row && row.label) || '') + '</span><strong>'
          + (value ? escapeHtml(value) : '—') + '</strong></div>';
      });
    }
    var outputs = data.outputs || [];
    if (outputs.length) {
      io += '<p class="empty" style="margin:8px 0 4px;">Sortie</p>';
      outputs.forEach(function (row) {
        io += '<div class="agent-conn-row"><span>' + escapeHtml((row && row.label) || '') + '</span><strong>'
          + escapeHtml((row && row.key) || '') + '</strong></div>';
      });
    }
    html += section('I/O', io);
    var fields = data.contract || [];
    var contract = '';
    if (!fields.length) {
      contract = '<p class="empty" style="margin:0;">Aucun champ du contrat de données. Reliez un bloc Entrées.</p>';
    } else {
      fields.forEach(function (row) {
        var from = row && row.from ? ' · ' + row.from : '';
        contract += '<div class="agent-conn-row"><span>' + escapeHtml((row && (row.label || row.key)) || '') + '</span><strong>'
          + escapeHtml((row && row.key) || '') + escapeHtml(from) + '</strong></div>';
      });
    }
    html += section('Contrat de données', contract);
    html += '</div>';
    return html;
  }

  var api = { panelHtml: panelHtml };
  global.AgentFlowVizProjet = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
