/**
 * FICHIER : apps/relation-edge/bridge.js
 * RÔLE : Reçoit sur la page Relation le contact à transmettre à Li-Loo.
 */
(function () {
  'use strict';

  window.addEventListener('message', function (event) {
    if (event.source !== window) return;
    var data = event.data;
    if (!data || data.source !== 'gdri-relation') return;
    if (data.type === 'liloo-ping') {
      window.postMessage({ source: 'gdri-relation-ext', type: 'liloo-pong' }, window.location.origin);
      return;
    }
    if (data.type !== 'liloo-fill') return;
    chrome.runtime.sendMessage({ type: 'liloo-set', contact: data.contact }, function (response) {
      var failed = chrome.runtime.lastError;
      window.postMessage({
        source: 'gdri-relation-ext',
        type: 'liloo-fill-ack',
        ok: !failed && !!(response && response.ok),
        error: failed ? failed.message : ((response && response.error) || '')
      }, window.location.origin);
    });
  });
})();
