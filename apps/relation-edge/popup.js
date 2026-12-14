/**
 * FICHIER : apps/relation-edge/popup.js
 * RÔLE : Affiche le contact en attente et ouvre la page Li-Loo.
 */
(function () {
  'use strict';

  var ROWS = [
    ['titre', 'Titre'],
    ['nomUsage', 'Nom d’usage'],
    ['nomNaissance', 'Nom de naissance'],
    ['prenom', 'Prénom'],
    ['email', 'E-mail'],
    ['telephone', 'Téléphone'],
    ['nationalite', 'Nationalité'],
    ['dateNaissance', 'Naissance'],
    ['villeNaissance', 'Ville naissance'],
    ['codePostalNaissance', 'CP naissance'],
    ['paysNaissance', 'Pays naissance'],
    ['adresse', 'Adresse'],
    ['complementAdresse', 'Complément'],
    ['ville', 'Ville'],
    ['codePostal', 'Code postal'],
    ['pays', 'Pays']
  ];

  function text(id, value) {
    var node = document.getElementById(id);
    if (node) node.textContent = value;
  }

  function draw(payload) {
    var contact = payload && payload.contact;
    var list = document.getElementById('fields');
    if (!contact) {
      text('status', 'Aucun contact en attente.');
      list.hidden = true;
      list.innerHTML = '';
      return;
    }
    var who = [contact.prenom, contact.nomUsage].filter(Boolean).join(' ') || 'Contact';
    text('status', who + ' sera saisi à l’ouverture du formulaire.');
    list.hidden = false;
    list.innerHTML = ROWS.filter(function (row) {
      return contact[row[0]];
    }).map(function (row) {
      return '<dt>' + row[1] + '</dt><dd>' + String(contact[row[0]])
        .replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</dd>';
    }).join('');
  }

  chrome.runtime.sendMessage({ type: 'liloo-get' }, function (response) {
    draw(response && response.payload);
  });

  document.getElementById('open').addEventListener('click', function () {
    chrome.tabs.create({ url: 'https://app.li-loo.fr/user/contacts/create' });
  });

  document.getElementById('clear').addEventListener('click', function () {
    chrome.runtime.sendMessage({ type: 'liloo-clear' }, function () {
      draw(null);
    });
  });
})();
