/**
 * FICHIER : modules/prospect/frontend/assets/js/relation-chaine.js
 * RÔLE : Recherche centrale d'une chaîne devis, commande, facture, échange, DocHub.
 */
(function initChaine(global) {
  'use strict';

  var lastQuery = '';
  var lastData = null;
  var filter = 'tous';
  var sort = 'temps';

  function request(path, options) {
    return global.ProspectRequest(path, options);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function when(value) {
    if (!value) return '';
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  }

  function gderpi(query) {
    var base = String((global.PROSPECT_CONFIG && global.PROSPECT_CONFIG.gderpiUrl) || 'gderpi.php');
    return base + (base.indexOf('?') >= 0 ? '&' : '?') + query + '&from=relation';
  }

  function docHref(item) {
    if (!item) return '';
    if (item.mailId || item.kind === 'mail') {
      var mail = item.mailId || item.id;
      if (mail) return gderpi('email=' + encodeURIComponent(mail));
    }
    if (!item.id && item.kind !== 'facture') return '';
    if (item.kind === 'devis') return gderpi('devis=' + encodeURIComponent(item.id));
    if (item.kind === 'facture' && item.commandeId) {
      var facture = 'nav=facturation&commande=' + encodeURIComponent(item.commandeId);
      if (item.id) facture += '&facture=' + encodeURIComponent(item.id);
      return gderpi(facture);
    }
    if (item.kind === 'commande' && item.id) return gderpi('commandeClient=' + encodeURIComponent(item.id));
    if (item.kind === 'frs' && item.id) return gderpi('commandeFrs=' + encodeURIComponent(item.id));
    if ((item.kind === 'dochub' || item.projet) && item.id) return 'doc-hub.php?projet=' + encodeURIComponent(item.id);
    return '';
  }

  function canal(item) {
    var names = {
      devis: 'Devis', facture: 'Facture', commande: 'Commande', frs: 'Fournisseur',
      mail: 'Mail', sms: 'Texto', tel: 'Appel', note: 'Note', offre: 'Offre',
      dochub: 'Dossier', dossier: 'Dossier', demande: 'Demande'
    };
    return names[item.kind] || item.libelle || '—';
  }

  function etat(value) {
    var names = {
      brouillon: 'Brouillon', envoye: 'Envoyé', accepte: 'Accepté', refuse: 'Refusé',
      expire: 'Expiré', payee: 'Payée'
    };
    return names[value] || value || '—';
  }

  function isEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
  }

  function contactOf(item) {
    if (item.contact) return item.contact;
    if (isEmail(item.detail)) return item.detail;
    if (isEmail(item.titre)) return item.titre;
    return '';
  }

  function mailResume(item) {
    var subject = isEmail(item.titre) ? '' : (item.titre || '');
    var detail = isEmail(item.detail) ? '' : (item.detail || '');
    if (detail.indexOf('Devis ') === 0 || detail.indexOf('Facture ') === 0 || detail.indexOf('Commande') === 0) {
      return detail;
    }
    var mark = '';
    if (item.numero && item.cote === 'gdri') mark = 'Devis ' + item.numero;
    else if (item.numero && item.cote === 'frs') mark = 'Commande fournisseur ' + item.numero;
    else if (item.numero) mark = item.numero;
    var body = detail || subject;
    if (mark && body && body.toUpperCase().indexOf(mark.toUpperCase()) !== 0) return mark + ' — ' + body;
    return body || mark || 'Mail';
  }

  function resumeOf(item) {
    if (item.kind === 'mail') return mailResume(item);
    if (item.detail) return item.detail;
    if (item.numero && (item.kind === 'devis' || item.kind === 'facture' || item.kind === 'commande' || item.kind === 'frs')) {
      return item.numero;
    }
    return item.titre || item.numero || '—';
  }

  function row(item) {
    var href = docHref(item);
    var resume = resumeOf(item);
    var text = href ? '<a href="' + esc(href) + '">' + esc(resume) + '</a>' : esc(resume);
    return '<tr><td>' + esc(when(item.at) || '—') + '</td><td>' + esc(canal(item)) + '</td><td>'
      + esc(contactOf(item) || '—') + '</td><td>' + text + '</td><td>'
      + esc(etat(item.statut)) + '</td><td>' + esc(item.action || '—') + '</td></tr>';
  }

  function table(rows) {
    var body = rows.length ? rows.map(row).join('') : '<tr><td colspan="6">Rien de ce côté.</td></tr>';
    return '<div class="prospect-table-wrap"><table class="prospect-table"><thead><tr>'
      + '<th>Date</th><th>Canal</th><th>Contact</th><th>Résumé</th><th>État</th><th>Action</th>'
      + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }

  function tabs(labels, current, attr, label) {
    return '<div class="relation-suivi-tabs" role="tablist" aria-label="' + label + '">' + labels.map(function (item) {
      var on = item[0] === current ? ' is-active' : '';
      return '<button type="button" ' + attr + '="' + item[0] + '" role="tab" aria-selected="' + (item[0] === current ? 'true' : 'false') + '" class="' + on.trim() + '">'
        + item[1] + '</button>';
    }).join('') + '</div>';
  }

  function modes() {
    return tabs([
      ['tous', 'Tous'],
      ['gdri', 'GDRI'],
      ['client', 'Client'],
      ['frs', 'Fournisseur'],
      ['dochub', 'DocHub']
    ], filter, 'data-chaine-filter', 'Filtre')
      + tabs([['temps', 'Temps'], ['acteur', 'Acteur']], sort, 'data-chaine-sort', 'Tri');
  }

  function withContacts(rows) {
    var byNumero = {};
    rows.forEach(function (item) {
      var who = contactOf(item);
      if (who && item.numero && !byNumero[item.numero]) byNumero[item.numero] = who;
    });
    return rows.map(function (item) {
      if (contactOf(item) || !item.numero || !byNumero[item.numero]) return item;
      var copy = {};
      Object.keys(item).forEach(function (key) { copy[key] = item[key]; });
      copy.contact = byNumero[item.numero];
      return copy;
    });
  }

  function rowsFor(data) {
    var rows = withContacts((data.chaine || []).slice());
    if (filter === 'gdri' || filter === 'client' || filter === 'frs') {
      rows = rows.filter(function (item) { return item.cote === filter; });
    }
    return rows;
  }

  function actorBlocks(rows) {
    var groups = {};
    var order = [];
    rows.forEach(function (item) {
      var name = contactOf(item) || 'Sans acteur';
      if (!groups[name]) {
        groups[name] = [];
        order.push(name);
      }
      groups[name].push(item);
    });
    order.sort(function (a, b) {
      if (a === 'Sans acteur') return 1;
      if (b === 'Sans acteur') return -1;
      return a.toLowerCase() < b.toLowerCase() ? -1 : a.toLowerCase() > b.toLowerCase() ? 1 : 0;
    });
    return order.map(function (name) {
      return '<section class="relation-chaine-acteur"><h3>' + esc(name) + '</h3>' + table(groups[name]) + '</section>';
    }).join('');
  }

  function dochubRows(data) {
    var projet = ((data.dochub || {}).projets || [])[0] || {};
    return ((data.dochub || {}).audiences || []).map(function (group) {
      return {
        kind: 'dochub',
        id: projet.id || '',
        projet: true,
        at: '',
        contact: group.label || '',
        detail: (group.pieces || []).map(function (piece) { return piece.fichier || piece.slot; }).filter(Boolean).join(', '),
        statut: '',
        action: ''
      };
    });
  }

  function paint(data) {
    var host = document.getElementById('relation-chaine-result');
    if (!host) return;
    lastData = data;
    if (!data || !data.chaine || !data.chaine.length) {
      host.innerHTML = '<p class="prospect-hint">Aucun dossier pour ce numéro.</p>';
      return;
    }
    var rows = filter === 'dochub' ? dochubRows(data) : rowsFor(data);
    var body = rows.length && sort === 'acteur' ? actorBlocks(rows) : table(rows);
    host.innerHTML = modes()
      + (data.resume ? '<p>' + esc(data.resume) + '</p>' : '')
      + body;
  }

  function search(query) {
    var host = document.getElementById('relation-chaine-result');
    lastQuery = String(query || '').trim();
    if (lastQuery.length < 2) {
      if (host) host.innerHTML = '<p class="prospect-hint is-error">Indiquez un numéro.</p>';
      return Promise.resolve();
    }
    if (host) host.innerHTML = '<p class="prospect-hint">Recherche…</p>';
    return request('/chaine?q=' + encodeURIComponent(lastQuery)).then(function (body) {
      paint(body.data);
    }).catch(function (error) {
      if (host) host.innerHTML = '<p class="prospect-hint is-error">' + esc(error.message || 'Recherche impossible.') + '</p>';
    });
  }

  function bind() {
    var form = document.getElementById('relation-chaine-form');
    if (form) {
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        var input = document.getElementById('relation-chaine-q');
        search(input ? input.value : '');
      });
    }
    document.addEventListener('click', function (event) {
      var pickedFilter = event.target.closest('[data-chaine-filter]');
      if (pickedFilter && lastData) {
        filter = pickedFilter.getAttribute('data-chaine-filter') || 'tous';
        paint(lastData);
        return;
      }
      var pickedSort = event.target.closest('[data-chaine-sort]');
      if (pickedSort && lastData) {
        sort = pickedSort.getAttribute('data-chaine-sort') || 'temps';
        paint(lastData);
        return;
      }
      var pill = event.target.closest('[data-chaine]');
      if (pill) {
        var nav = document.querySelector('[data-relation="chaine"]');
        if (!nav) return;
        nav.setAttribute('data-chaine-q', pill.getAttribute('data-chaine') || '');
        nav.click();
      }
    });
    document.addEventListener('relation:chaine', function (event) {
      var asked = event.detail && event.detail.q;
      var input = document.getElementById('relation-chaine-q');
      if (asked) {
        if (input) input.value = asked;
        search(asked);
        return;
      }
      if (input) input.focus();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(window);
