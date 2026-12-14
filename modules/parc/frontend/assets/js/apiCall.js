/**
 * FICHIER : modules/parc/frontend/assets/js/apiCall.js
 * RÔLE : Fetch authentifié vers /api/parc.
 */
(function initParcApi(global) {
  'use strict';

  function apiCall(path, options) {
    const cfg = global.PARC_CONFIG || {};
    const base = String(cfg.apiBaseUrl || cfg.apiBase || '').replace(/\/$/, '');
    const token = cfg.jwtToken || cfg.jwt || '';
    const url = base + '/parc' + (path.charAt(0) === '/' ? path : '/' + path);
    const opts = Object.assign({ credentials: 'include' }, options || {});
    opts.headers = Object.assign(
      { 'Content-Type': 'application/json', Accept: 'application/json' },
      opts.headers || {}
    );
    if (token) opts.headers.Authorization = 'Bearer ' + token;
    if (opts.body && typeof opts.body !== 'string') opts.body = JSON.stringify(opts.body);

    return fetch(url, opts).then(function (res) {
      return res.text().then(function (text) {
        let body = {};
        if (text) {
          try {
            body = JSON.parse(text);
          } catch (parseError) {
            const err = new Error('Réponse API Parc invalide (' + res.status + ')');
            err.status = res.status;
            throw err;
          }
        }
        if (!res.ok || body.success === false) {
          const err = new Error(body.message || ('Erreur HTTP ' + res.status));
          err.status = res.status;
          throw err;
        }
        return body;
      });
    });
  }

  global.ParcApi = { call: apiCall };
})(window);
