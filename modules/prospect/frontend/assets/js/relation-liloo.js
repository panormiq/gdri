/**
 * FICHIER : modules/prospect/frontend/assets/js/relation-liloo.js
 * RÔLE : Envoie un contact Relation à l'extension Edge Li-Loo.
 */
(function initRelationLiloo(global) {
  'use strict';

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function payloadOf(contact) {
    var src = contact || {};
    return {
      titre: src.titre || src.civilite || '',
      nom: src.nom || '',
      prenom: src.prenom || '',
      email: src.email || '',
      telephone: src.telephone || '',
      nomNaissance: src.nomNaissance || '',
      represente: !!src.represente,
      nationalite: src.nationalite || '',
      dateNaissance: src.dateNaissance || '',
      villeNaissance: src.villeNaissance || '',
      codePostalNaissance: src.codePostalNaissance || '',
      paysNaissance: src.paysNaissance || '',
      adresse: src.adresse || '',
      complementAdresse: src.complementAdresse || '',
      ville: src.ville || '',
      codePostal: src.codePostal || '',
      pays: src.pays || ''
    };
  }

  function usable(payload) {
    return !!(payload.nom || payload.prenom || payload.email || payload.telephone);
  }

  function button(contact) {
    var payload = payloadOf(contact);
    if (!usable(payload)) return '';
    return '<button type="button" class="btn btn-outline btn-sm" data-liloo-send="'
      + esc(JSON.stringify(payload)) + '">Li-Loo</button>';
  }

  function toast(message, error) {
    var node = document.getElementById('relation-toast');
    if (!node) return;
    node.hidden = !message;
    node.textContent = message || '';
    node.className = 'relation-toast' + (error ? ' is-error' : '');
  }

  function send(contact) {
    var payload = payloadOf(contact);
    return new Promise(function (resolve) {
      if (!usable(payload)) {
        resolve({ ok: false, message: 'Ce contact n’a ni nom, ni e-mail, ni téléphone.' });
        return;
      }
      var timer = setTimeout(function () {
        global.removeEventListener('message', onMessage);
        resolve({
          ok: false,
          message: 'Extension Edge absente. Chargez le dossier apps/relation-edge dans edge://extensions.'
        });
      }, 800);
      function onMessage(event) {
        if (event.source !== global) return;
        var data = event.data;
        if (!data || data.source !== 'gdri-relation-ext' || data.type !== 'liloo-fill-ack') return;
        clearTimeout(timer);
        global.removeEventListener('message', onMessage);
        resolve(data.ok
          ? { ok: true, message: 'Contact envoyé. Ouvrez la création Li-Loo : le formulaire se remplit.' }
          : { ok: false, message: data.error || 'Envoi refusé par l’extension.' });
      }
      global.addEventListener('message', onMessage);
      global.postMessage({ source: 'gdri-relation', type: 'liloo-fill', contact: payload }, global.location.origin);
    });
  }

  document.addEventListener('click', function (event) {
    var buttonNode = event.target.closest('[data-liloo-send]');
    if (!buttonNode) return;
    var raw = buttonNode.getAttribute('data-liloo-send') || '';
    var contact = null;
    try {
      contact = JSON.parse(raw);
    } catch (error) {
      toast('Contact illisible.', true);
      return;
    }
    buttonNode.disabled = true;
    send(contact).then(function (result) {
      toast(result.message, !result.ok);
    }).finally(function () {
      buttonNode.disabled = false;
    });
  });

  global.RelationLiloo = { send: send, button: button };
})(window);
