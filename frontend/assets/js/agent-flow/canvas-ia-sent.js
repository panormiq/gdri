/**
 * Texte envoyé au modèle, visible dans le panneau du bloc IA.
 * Fichier : frontend/assets/js/agent-flow/canvas-ia-sent.js
 */
window.AgentIaSent = {
  unresolvedNote: function (text) {
    var found = [];
    var re = /\{\{\s*([^{}]+?)\s*\}\}/g;
    var match;
    var source = String(text || '');
    while ((match = re.exec(source))) {
      var token = String(match[1] || '').trim();
      if (token && found.indexOf(token) < 0) found.push(token);
    }
    if (!found.length) return '';
    return 'Champs non remplis : ' + found.map(function (token) {
      return '{{' + token + '}}';
    }).join(', ') + '. Le modèle ne doit pas être appelé avec ce texte.';
  },

  emptyIoHtml: function (opts) {
    opts = opts || {};
    var escapeHtml = typeof opts.escapeHtml === 'function'
      ? opts.escapeHtml
      : function (value) {
        return String(value == null ? '' : value);
      };
    var sent = String(opts.sent || '').trim();
    var status = String(opts.status || '');
    var note = status === 'skipped'
      ? 'Ce bloc n’a pas été exécuté dans ce run.'
      : status === 'running'
        ? 'Exécution en cours.'
        : status === 'pending'
          ? 'Ce bloc n’a pas encore démarré.'
          : 'Aucune sortie enregistrée pour ce bloc.';
    var warn = window.AgentIaSent.unresolvedNote(sent);
    var html = '<div class="agent-run-preview' + (warn ? ' is-err' : '') + '">';
    html += '<h4>Entrée / sortie</h4>';
    html += '<p class="empty">' + escapeHtml(note) + '</p>';
    if (warn) html += '<p class="agent-run-preview-error">' + escapeHtml(warn) + '</p>';
    if (sent) {
      html += '<h5>Prompt préparé</h5>';
      html += '<pre class="agent-run-preview-body">' + escapeHtml(sent) + '</pre>';
    } else {
      html += '<p class="empty">Le prompt envoyé au modèle n’est pas encore disponible.</p>';
    }
    html += '</div>';
    return html;
  },

  html: function (opts) {
    opts = opts || {};
    var escapeHtml = typeof opts.escapeHtml === 'function'
      ? opts.escapeHtml
      : function (value) {
        return String(value == null ? '' : value)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      };
    var sent = String(opts.sent || '').trim();
    var draft = String(opts.draft || '').trim();
    var text = sent || draft;
    var title = sent ? 'Envoyé au modèle' : 'Texte du modèle';
    var note = sent
      ? 'Texte exact du dernier lancement.'
      : 'Gabarit du bloc. Les {{champs}} sont remplis au lancement.';
    var warn = window.AgentIaSent.unresolvedNote(text);
    var html = '<div class="agent-ia-sent">';
    html += '<h4>' + escapeHtml(title) + '</h4>';
    if (warn) html += '<p class="agent-run-preview-error">' + escapeHtml(warn) + '</p>';
    html += '<p class="empty">' + escapeHtml(note) + '</p>';
    if (!text) {
      html += '<p class="empty">Aucun texte. Le prompt du template n’est pas chargé, ou le bloc n’a pas encore été lancé.</p>';
    } else {
      html += '<pre class="agent-ia-sent-body">' + escapeHtml(text) + '</pre>';
    }
    html += '</div>';
    return html;
  }
};
