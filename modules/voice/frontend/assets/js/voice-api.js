/**
 * FICHIER : modules/voice/frontend/assets/js/voice-api.js
 * RÔLE : Appels authentifiés vers /api/voice.
 */
(function initVoiceApi(global) {
  'use strict';

  function endpoint(path) {
    var cfg = global.VOICE_CONFIG || {};
    var base = String(cfg.apiBase || '').replace(/\/$/, '');
    return base + '/voice' + path;
  }

  function headers(json) {
    var cfg = global.VOICE_CONFIG || {};
    var out = { Accept: 'application/json' };
    if (cfg.jwt) out.Authorization = 'Bearer ' + cfg.jwt;
    if (json) out['Content-Type'] = 'application/json';
    return out;
  }

  function read(res) {
    return res.text().then(function (text) {
      var body = {};
      if (text) {
        try { body = JSON.parse(text); } catch (error) {
          throw new Error('Réponse API invalide (' + res.status + ')');
        }
      }
      if (!res.ok || body.success === false) {
        throw new Error(body.message || ('Erreur HTTP ' + res.status));
      }
      return body;
    });
  }

  function request(path, options) {
    var opts = options || {};
    var body = opts.body;
    var json = body && !(body instanceof FormData);
    return fetch(endpoint(path), {
      method: opts.method || 'GET',
      credentials: 'include',
      headers: headers(json),
      body: json ? JSON.stringify(body) : body
    }).then(read);
  }

  function audioBlob(path) {
    return fetch(endpoint(path), {
      credentials: 'include',
      headers: headers(false)
    }).then(function (res) {
      if (!res.ok) throw new Error('Audio introuvable');
      return res.blob();
    });
  }

  global.VoiceRequest = request;
  global.VoiceAudio = audioBlob;
})(window);
