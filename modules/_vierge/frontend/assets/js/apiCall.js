/**
 * FICHIER : modules/_vierge/frontend/assets/js/apiCall.js
 * RÔLE : fetch authentifié vers /api/vierge.
 *
 * ENTRÉES : window.VIERGE_CONFIG { apiBase, jwt } injecté par la page PHP.
 * Le chemin passé ici est relatif au module : apiCall('/items') → {apiBase}/vierge/items.
 */
(function initViergeApiCall(global) {
  'use strict';

  function apiCall(path, options) {
    var cfg = global.VIERGE_CONFIG || {};
    var base = String(cfg.apiBase || '').replace(/\/$/, '');
    var token = cfg.jwt || '';
    var suffix = path.charAt(0) === '/' ? path : '/' + path;
    var url = base + '/vierge' + suffix;

    var opts = Object.assign({ credentials: 'include' }, options || {});
    opts.headers = Object.assign(
      { 'Content-Type': 'application/json', Accept: 'application/json' },
      opts.headers || {}
    );
    if (token) {
      opts.headers.Authorization = 'Bearer ' + token;
    }

    return fetch(url, opts).then(function (res) {
      return res.text().then(function (text) {
        var body = {};
        if (text) {
          try {
            body = JSON.parse(text);
          } catch (parseError) {
            var invalid = new Error('Réponse API invalide (JSON attendu)');
            invalid.status = res.status;
            throw invalid;
          }
        }
        if (!res.ok || body.success === false) {
          var err = new Error(body.message || ('Erreur HTTP ' + res.status));
          err.status = res.status;
          throw err;
        }
        return body;
      });
    });
  }

  global.viergeApiCall = apiCall;
})(window);
