/**
 * FICHIER : apps/relation-edge/background.js
 * RÔLE : Garde le contact envoyé par Relation et prévient les onglets Li-Loo.
 */
importScripts('contact-map.js');

var KEY = 'lilooContact';
var map = globalThis.RelationLilooMap;

function read(send) {
  chrome.storage.local.get(KEY, function (data) {
    send(data[KEY] || null);
  });
}

function publish(payload) {
  chrome.tabs.query({ url: 'https://app.li-loo.fr/*' }, function (tabs) {
    (tabs || []).forEach(function (tab) {
      chrome.tabs.sendMessage(tab.id, { type: 'liloo-apply', payload: payload }, function () {
        void chrome.runtime.lastError;
      });
    });
  });
}

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (!message || !message.type) return;
  if (message.type === 'liloo-get') {
    read(function (payload) {
      sendResponse({ ok: true, payload: payload });
    });
    return true;
  }
  if (message.type === 'liloo-clear') {
    chrome.storage.local.remove(KEY, function () {
      publish(null);
      sendResponse({ ok: true });
    });
    return true;
  }
  if (message.type === 'liloo-set') {
    var contact = map.normalize(message.contact);
    if (!map.hasIdentity(contact)) {
      sendResponse({ ok: false, error: 'Contact vide.' });
      return;
    }
    var payload = { contact: contact, sentAt: Date.now() };
    chrome.storage.local.set({ lilooContact: payload }, function () {
      publish(payload);
      sendResponse({ ok: true, payload: payload });
    });
    return true;
  }
});
