/**
 * FICHIER : modules/prospect/frontend/assets/js/prospect-api.js
 * RÔLE : Appels authentifiés vers /api/prospect.
 */
(function initProspectApi(global) {
  'use strict';

  function request(path, options) {
    var cfg = global.PROSPECT_CONFIG || {};
    var base = String(cfg.apiBase || '').replace(/\/$/, '');
    var opts = options || {};
    var headers = { Accept: 'application/json' };
    if (cfg.jwt) headers.Authorization = 'Bearer ' + cfg.jwt;
    if (opts.body) headers['Content-Type'] = 'application/json';
    return fetch(base + '/prospect' + path, {
      method: opts.method || 'GET',
      credentials: 'include',
      cache: opts.cache || 'default',
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (res) {
      return res.text().then(function (text) {
        var body = {};
        if (text) {
          try { body = JSON.parse(text); } catch (e) {
            throw new Error('Réponse API invalide (' + res.status + ')');
          }
        }
        if (!res.ok || body.success === false) {
          throw new Error(body.message || ('Erreur HTTP ' + res.status));
        }
        return body;
      });
    });
  }

  global.ProspectRequest = request;
})(window);
