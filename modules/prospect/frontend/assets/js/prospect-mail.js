/**
 * FICHIER : modules/prospect/frontend/assets/js/prospect-mail.js
 * RÔLE : Aperçu et envoi de vérification du modèle Prospect automatisme.
 */
(function initProspectMail(global) {
  'use strict';

  function request(path, options) {
    return global.ProspectRequest(path, options);
  }

  function status(text, isError) {
    var node = document.getElementById('prospect-mail-status');
    if (!node) return;
    node.textContent = text || '';
    node.className = 'prospect-hint' + (isError ? ' is-error' : '');
  }

  function bind() {
    var frame = document.getElementById('prospect-mail-frame');
    var button = document.getElementById('prospect-mail-send');
    if (!frame && !button) return;
    request('/modele').then(function (body) {
      var data = body.data || {};
      if (frame) frame.srcdoc = data.html || '';
      var subject = document.getElementById('prospect-mail-subject');
      if (subject) subject.textContent = data.sujet || '';
      var sign = document.getElementById('prospect-mail-sign');
      if (sign) sign.textContent = (data.signature || []).join(' · ');
    }).catch(function (error) {
      status(error.message || 'Modèle indisponible.', true);
    });
    if (!button) return;
    button.addEventListener('click', function () {
      button.disabled = true;
      status('Envoi du modèle…', false);
      request('/modele/envoyer', { method: 'POST', body: {} }).then(function (body) {
        status(body.message || 'Modèle envoyé.', false);
      }).catch(function (error) {
        status(error.message || 'Envoi du modèle impossible.', true);
      }).then(function () {
        button.disabled = false;
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(window);
