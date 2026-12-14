/**
 * FICHIER : modules/prospect/frontend/assets/js/appel-commands.js
 * RÔLE : Comprend une phrase dite après un appel (dossier, client, note, texto).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.AppelCommands = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  var PICKS = { premier: 0, deuxieme: 1, troisieme: 2, quatrieme: 3, cinquieme: 4 };

  function fold(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/['’]/g, ' ')
      .replace(/[^a-z0-9+ ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function phoneDigits(value) {
    var digits = String(value || '').replace(/\D/g, '');
    if (digits.indexOf('0033') === 0) digits = '0' + digits.slice(4);
    else if (digits.indexOf('33') === 0 && digits.length >= 11) digits = '0' + digits.slice(2);
    if (digits.length === 9) digits = '0' + digits;
    return digits;
  }

  function samePhone(left, right) {
    var a = phoneDigits(left);
    var b = phoneDigits(right);
    if (a.length < 9 || b.length < 9) return false;
    return a.slice(-9) === b.slice(-9);
  }

  function targetOf(word) {
    return word === 'projet' ? 'dossier' : word;
  }

  function parseCommand(input) {
    var text = fold(input);
    if (!text) return { type: 'empty' };
    if (/^(enregistre|c est tout|stop|arrete|termine)$/.test(text)) return { type: 'commit' };
    if (/^(annule|efface)$/.test(text)) return { type: 'cancel' };

    var spoken = text.match(/^(?:le |la )?(premier|deuxieme|troisieme|quatrieme|cinquieme)$/);
    if (spoken) return { type: 'pick', index: PICKS[spoken[1]] };
    var numbered = text.match(/^(?:numero|choix) (\d+)$/);
    if (numbered) return { type: 'pick', index: Math.max(0, Number(numbered[1]) - 1) };

    var phone = text.match(/^(?:le )?(?:numero|appel|dernier appel) (.+)$/);
    if (phone) return { type: 'phone', digits: phoneDigits(phone[1]) };

    var received = text.match(/^(?:texto|sms|message) recu(?: (.*))?$/);
    if (received) return { type: 'sms', sens: 'recu', text: (received[1] || '').trim() };

    var prepared = text.match(/^(?:envoie|envoyer|prepare|ecris) (?:un )?(?:texto|sms)(?: (.*))?$/);
    if (prepared) return { type: 'sms', sens: 'pret', text: (prepared[1] || '').trim() };
    var bareSms = text.match(/^(?:texto|sms)(?: (.*))?$/);
    if (bareSms) return { type: 'sms', sens: 'pret', text: (bareSms[1] || '').trim() };

    var created = text.match(/^(?:cree|creer|nouveau|nouvelle) (?:un |une |le |la )?(dossier|client|projet) (.+)$/);
    if (created) return { type: 'create', target: targetOf(created[1]), name: created[2] };

    var both = text.match(/^(?:pour |dans )?(?:le |la |un |une )?(dossier|client|projet) (.+?) (?:rajoute|ajoute|note|dicte) (.+)$/);
    if (both) {
      return { type: 'select-note', target: targetOf(both[1]), query: both[2], text: both[3] };
    }

    var selected = text.match(/^(?:selectionne |ouvre |pour |dans |choisis )?(?:le |la |un |une )?(dossier|client|projet) (.+)$/);
    if (selected) return { type: 'select', target: targetOf(selected[1]), query: selected[2] };

    var note = text.match(/^(?:rajoute|ajoute|note|dicte)(?: (.*))?$/);
    if (note) return { type: 'note', text: (note[1] || '').trim() };

    return { type: 'talk', text: text };
  }

  return { fold: fold, phoneDigits: phoneDigits, samePhone: samePhone, parseCommand: parseCommand };
});
