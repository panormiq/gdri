/**
 * FICHIER : modules/_vierge/frontend/assets/js/module-app.js
 * RÔLE : Écran minimal — charge GET /items et affiche la liste.
 *
 * Dépend de apiCall.js (window.viergeApiCall), chargé avant ce fichier.
 */
(function initViergeApp(global) {
  'use strict';

  var statusBox = document.getElementById('vierge-status');
  var list = document.getElementById('vierge-list');
  var button = document.getElementById('vierge-btn-load');

  function setStatus(message, type) {
    if (!statusBox) return;
    statusBox.className = 'alert alert-' + (type || 'secondary');
    statusBox.textContent = message;
  }

  function render(items) {
    if (!list) return;
    if (!items.length) {
      list.innerHTML = '<li>Aucun élément.</li>';
      return;
    }
    list.innerHTML = items.map(function (item) {
      var title = item.title ? String(item.title) : '(sans titre)';
      return '<li>' + title.replace(/[&<>]/g, function (ch) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch];
      }) + '</li>';
    }).join('');
  }

  if (!button || typeof global.viergeApiCall !== 'function') {
    setStatus('Page incomplète : apiCall.js n’est pas chargé.', 'warning');
    return;
  }

  button.addEventListener('click', function () {
    setStatus('Chargement…', 'info');
    button.disabled = true;
    global.viergeApiCall('/items')
      .then(function (body) {
        var items = Array.isArray(body.data) ? body.data : [];
        render(items);
        setStatus(items.length + ' élément(s).', 'success');
      })
      .catch(function (error) {
        setStatus(error.message || 'Erreur de chargement.', 'danger');
      })
      .then(function () {
        button.disabled = false;
      });
  });
})(window);
