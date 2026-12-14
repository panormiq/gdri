/**
 * FICHIER : modules/prospect/frontend/assets/js/prospect-fiches.js
 * RÔLE : Liste des prospects à contacter, filtre, fiche sélectionnée.
 */
(function initProspectFiches(global) {
  'use strict';

  var devisChoices = [];
  var selected = new Map();
  var known = new Map();
  var fiches = [];
  var busy = false;
  var selectedId = '';
  var openDropId = '';
  var pageOpen = false;
  var returnTo = 'prospect-fiches';
  var STATUTS = {
    interesse: 'Intéressé',
    pas_interesse: 'Pas intéressé',
    incertain: 'Incertain',
    actif: 'Actif',
    a_suivre: 'À suivre',
    inactif: 'Inactif',
    reference: 'Référencé',
    a_consulter: 'À consulter'
  };
  var ACTIONS = {
    a_relancer: 'À relancer',
    attente_retour: 'En attente de retour',
    perdu: 'Perdu',
    attente_ref: 'En attente de réf pour le client',
    attente_tarif: 'En attente de tarif',
    attente_delai: 'En attente de délai',
    arrete: 'Ne fournit plus'
  };
  var STATUTS_BY = {
    prospect: ['interesse', 'pas_interesse', 'incertain'],
    client: ['actif', 'a_suivre', 'inactif'],
    fournisseur: ['reference', 'a_consulter', 'inactif']
  };
  var ACTIONS_BY = {
    prospect: ['a_relancer', 'attente_retour', 'perdu'],
    client: ['attente_ref', 'attente_retour', 'perdu'],
    fournisseur: ['attente_tarif', 'attente_delai', 'arrete']
  };
  global.RelationStates = { statuts: STATUTS, actions: ACTIONS, statutsBy: STATUTS_BY, actionsBy: ACTIONS_BY };

  function request(path, options) {
    return global.ProspectRequest(path, options);
  }

  function el(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function keyOf(row) {
    return String((row && (row.siren || row.siret)) || '');
  }

  function boxes() {
    return Array.prototype.slice.call(document.querySelectorAll('[data-prospect-pick]'));
  }

  function syncToolbar() {
    var list = boxes();
    var toolbar = el('prospect-toolbar');
    if (toolbar) toolbar.hidden = list.length === 0;
    var checkedOnPage = list.filter(function (box) { return box.checked; }).length;
    var master = el('prospect-check-page');
    if (master) {
      master.checked = list.length > 0 && checkedOnPage === list.length;
      master.indeterminate = checkedOnPage > 0 && checkedOnPage < list.length;
    }
    var count = el('prospect-selected-count');
    if (count) {
      var total = selected.size;
      count.textContent = total ? total + ' sélectionnée' + (total > 1 ? 's' : '') : '';
    }
    var button = el('prospect-fiche-validate');
    if (button) button.disabled = busy || selected.size === 0;
    markValidated();
  }

  function markValidated() {
    var roles = {};
    fiches.forEach(function (fiche) {
      roles[fiche.siren] = fiche.role;
    });
    boxes().forEach(function (box) {
      var cell = box.parentNode;
      if (!cell) return;
      var previous = cell.querySelector('.prospect-validated');
      if (previous) previous.remove();
      var role = roles[box.getAttribute('data-prospect-pick')];
      if (role == null) return;
      var tag = document.createElement('span');
      tag.className = 'prospect-validated';
      tag.textContent = role === 'fournisseur' ? 'Fournisseur' : role === 'client' ? 'Client' : 'Fiche';
      cell.appendChild(tag);
    });
  }

  function serviceKey(service) {
    if (service === 'Direction') return 'dirigeant';
    if (service === 'RH') return 'rh';
    if (service === 'Achats') return 'acheteur';
    return 'autre';
  }

  function dateFr(value) {
    if (!value) return '';
    var date = new Date(value);
    return isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR');
  }

  function mailHref(mailId, ficheId, contactId) {
    var base = String((global.PROSPECT_CONFIG || {}).gderpiUrl || 'gderpi.php');
    if (!mailId) return '';
    var url = base + (base.indexOf('?') >= 0 ? '&' : '?') + 'email=' + encodeURIComponent(mailId) + '&from=relation';
    if (ficheId) url += '&fiche=' + encodeURIComponent(ficheId);
    if (contactId) url += '&contact=' + encodeURIComponent(contactId);
    return url;
  }

  function contactDrop(fiche, contact) {
    if (!contact.contactId || openDropId !== contact.contactId) return '';
    var rows = (fiche.suivis || []).filter(function (item) { return item.contactId === contact.contactId; });
    var knownMails = {};
    rows.forEach(function (item) { if (item.mailId) knownMails[item.mailId] = true; });
    var letters = (fiche.courriers || []).filter(function (item) {
      return item.contactId === contact.contactId && item.mailId && !knownMails[item.mailId];
    });
    var body = rows.map(function (item) {
      var canal = item.canal === 'mail' ? 'Mail' : (item.canal === 'sms' ? 'Texto' : 'Téléphone');
      var link = item.mailId ? ' <a href="' + escapeHtml(mailHref(item.mailId, fiche.id, contact.contactId)) + '">Voir le mail</a>' : '';
      return '<tr data-fiche="' + escapeHtml(fiche.id) + '" data-contact="' + escapeHtml(contact.contactId) + '" data-suivi="' + escapeHtml(item.id || '') + '"><td>'
        + escapeHtml(dateFr(item.at) || '—') + '</td><td>' + canal + '</td><td>'
        + escapeHtml(item.resume || '—') + link + '</td><td>' + stateSelect('statut', item.statut, fiche) + '</td><td>'
        + stateSelect('action', item.action, fiche) + '</td></tr>';
    }).concat(letters.map(function (item) {
      var link = item.mailId ? ' <a href="' + escapeHtml(mailHref(item.mailId, fiche.id, contact.contactId)) + '">Voir le mail</a>' : '';
      var title = item.subject || 'Mail envoyé';
      if (item.documentNumero) title += ' · ' + item.documentNumero;
      return '<tr data-fiche="' + escapeHtml(fiche.id) + '" data-contact="' + escapeHtml(contact.contactId)
        + '" data-courrier="' + escapeHtml(item.mailId || '') + '" data-resume="' + escapeHtml(title) + '"><td>'
        + escapeHtml(dateFr(item.at) || '—') + '</td><td>Mail</td><td>'
        + escapeHtml(title) + link + '</td><td>' + stateSelect('statut', '', fiche) + '</td><td>'
        + stateSelect('action', '', fiche) + '</td></tr>';
    })).join('');
    if (!body) body = '<tr><td colspan="5">Aucun contact effectué avec cette personne.</td></tr>';
    var papers = global.RelationPapers ? global.RelationPapers(fiche, contact) : {};
    return '<tr class="prospect-drop-row"><td colspan="5">' + (papers.detail || '') + '<div class="prospect-table-wrap"><table class="prospect-table"><thead><tr>'
      + '<th>Date</th><th>Canal</th><th>Résumé</th><th>État</th><th>Action</th></tr></thead><tbody>'
      + body + '</tbody></table></div></td></tr>';
  }

  function firstGiven(value) {
    var raw = String(value || '').trim();
    if (raw && raw === raw.toUpperCase()) {
      raw = raw.toLowerCase().replace(/(^|[\s'-])([a-zà-ÿ])/g, function (_, sep, letter) {
        return sep + letter.toUpperCase();
      });
    }
    return raw.split(/[\s,]+/).filter(Boolean)[0] || '';
  }

  function shownName(contact) {
    if (!contact) return '';
    return [firstGiven(contact.prenom), String(contact.nom || '').trim()].filter(Boolean).join(' ');
  }

  function contactCells(fiche, contact) {
    var name = shownName(contact) || 'Contact';
    var job = [contact.fonction, contact.service].filter(Boolean).join(' · ');
    var id = escapeHtml(contact.contactId || '');
    var ficheId = escapeHtml(fiche.id);
    var nameCell = contact.contactId
      ? '<button type="button" class="prospect-link" data-contact-drop="' + id + '">' + escapeHtml(name) + '</button>'
      : escapeHtml(name);
    var pick = ficheType(fiche) === 'client' && contact.contactId
      ? '<input type="checkbox" data-pill-pick="' + id + '" aria-label="Sélectionner ' + escapeHtml(name) + '">'
      : '';
    var edit = contact.annuaireOnly
      ? ''
      : '<button type="button" class="btn btn-outline btn-sm" data-contact-edit="' + ficheId + '" data-contact-id="' + id + '"'
        + ' data-prenom="' + escapeHtml(contact.prenom || '') + '" data-nom="' + escapeHtml(contact.nom || '') + '"'
        + ' data-service="' + escapeHtml(serviceKey(contact.service)) + '" data-fonction="' + escapeHtml(contact.fonction || '') + '"'
        + ' data-email="' + escapeHtml(contact.email || '') + '" data-telephone="' + escapeHtml(contact.telephone || '') + '">Modifier</button>';
    var digits = String(contact.telephone || '').replace(/\D/g, '');
    var callAttrs = ' data-call-phone="' + escapeHtml(contact.telephone) + '"'
      + ' data-call-name="' + escapeHtml(name) + '" data-call-fiche="' + ficheId + '" data-call-contact="' + id + '"';
    var call = digits.length >= 8
      ? '<button type="button" class="btn btn-outline btn-sm"' + callAttrs + '>Appeler</button>'
      : '';
    var liloo = global.RelationLiloo ? global.RelationLiloo.button(contact) : '';
    var actions = '<span class="prospect-row-actions">' + call + edit + liloo
      + '<button type="button" class="btn btn-outline btn-sm" data-rdv-add="' + ficheId + '" data-contact-id="' + id + '"'
      + ' data-contact-nom="' + escapeHtml(name) + '">Ajouter un RDV/contact</button></span>';
    var phone = digits.length >= 8
      ? '<button type="button" class="prospect-link"' + callAttrs + '>' + escapeHtml(contact.telephone) + '</button>'
      : (contact.telephone ? escapeHtml(contact.telephone) : '—');
    var mail = contact.email
      ? '<button type="button" class="prospect-link" data-prepare-mail data-prepare-fiche="' + ficheId + '" data-prepare-contact="' + id + '" data-prepare-email="' + escapeHtml(contact.email) + '">' + escapeHtml(contact.email) + '</button>'
      : '—';
    var papers = global.RelationPapers ? global.RelationPapers(fiche, contact) : {};
    return '<tr><td><div class="prospect-person">' + pick + '<div>' + nameCell
      + pillsHtml(internalOnly(contact.etiquettes), fiche.id, contact.contactId || '')
      + (papers.pills || '') + (papers.alert || '') + '</div></div></td><td>' + escapeHtml(job || '—') + '</td><td>'
      + phone + '</td><td>' + mail + '</td><td>' + actions + '</td></tr>'
      + contactDrop(fiche, contact);
  }

  function showSearch(on) {
    var home = el('prospect-fiches');
    var finder = el('prospect-finder');
    if (home) home.hidden = !!on;
    if (finder) finder.hidden = !on;
    var clientPage = el('prospect-client');
    if (clientPage && on) clientPage.hidden = true;
    var fichePage = el('relation-fiche');
    if (fichePage && on) fichePage.hidden = true;
    if (on) pageOpen = false;
  }

  function fieldValue(id) {
    var node = el(id);
    return node ? String(node.value || '').trim().toLowerCase() : '';
  }

  function ficheType(fiche) {
    if (fiche.type === 'client' || fiche.type === 'fournisseur' || fiche.type === 'prospect') return fiche.type;
    if (fiche.role === 'client' || fiche.role === 'fournisseur') return fiche.role;
    return 'prospect';
  }

  function matches(fiche) {
    var q = fieldValue('prospect-filter-q');
    var ville = fieldValue('prospect-filter-ville');
    var cp = fieldValue('prospect-filter-cp');
    var type = (el('prospect-filter-type') || {}).value || '';
    var statut = (el('prospect-filter-statut') || {}).value || '';
    var action = (el('prospect-filter-action') || {}).value || '';
    var tags = (fiche.etiquettes || []).concat((fiche.pastilles || []));
    (fiche.contacts || []).forEach(function (contact) {
      tags = tags.concat(contact.etiquettes || []);
    });
    var tagText = tags.map(function (item) { return item && item.label; }).filter(Boolean).join(' ');
    var blob = [fiche.raisonSociale, fiche.siren, fiche.siret, fiche.activite, fiche.ville, tagText].join(' ').toLowerCase();
    if (q && blob.indexOf(q) === -1) return false;
    if (ville && String(fiche.ville || '').toLowerCase().indexOf(ville) === -1) return false;
    if (cp && String(fiche.codePostal || '').indexOf(cp) !== 0) return false;
    if (type && ficheType(fiche) !== type) return false;
    if (statut === 'none' && fiche.statut) return false;
    if (statut && statut !== 'none' && fiche.statut !== statut) return false;
    if (action === 'none' && fiche.action) return false;
    if (action && action !== 'none' && fiche.action !== action) return false;
    return true;
  }

  function lastTouch(fiche) {
    var item = (fiche.suivis || [])[0];
    if (!item || !item.at) return '—';
    var date = new Date(item.at);
    var label = isNaN(date.getTime()) ? '' : date.toLocaleDateString('fr-FR');
    var canal = item.canal === 'mail' ? 'Mail' : item.canal === 'tel' ? 'Téléphone' : '';
    return [label, canal].filter(Boolean).join(' · ') || '—';
  }

  function googleUrl(name) {
    return 'https://www.google.com/search?q=' + encodeURIComponent(String(name || '').trim());
  }

  function roleLabel(fiche) {
    var type = ficheType(fiche);
    if (type === 'fournisseur') return 'Fournisseur';
    if (type === 'client') return 'Client';
    return 'Prospect';
  }

  function stateSelect(kind, current, fiche) {
    var role = ficheType(fiche);
    var keys = (kind === 'action' ? ACTIONS_BY : STATUTS_BY)[role] || STATUTS_BY.prospect;
    var labels = kind === 'action' ? ACTIONS : STATUTS;
    var list = [['', '—']].concat(keys.map(function (key) { return [key, labels[key]]; }));
    if (current && labels[current] && keys.indexOf(current) < 0) list.push([current, labels[current]]);
    return '<select class="relation-state" data-state="' + kind + '" aria-label="' + (kind === 'action' ? 'Action' : 'État') + '">'
      + list.map(function (item) {
        return '<option value="' + escapeHtml(item[0]) + '"' + (item[0] === (current || '') ? ' selected' : '') + '>' + escapeHtml(item[1]) + '</option>';
      }).join('') + '</select>';
  }

  function pillClass(item) {
    if (item.tone === 'archive' || (item.kind === 'etat' && item.label === 'Archivé')) return ' is-archive';
    if (item.kind === 'commande' || item.tone === 'commande') return ' is-commande';
    if (item.kind === 'projet' || item.tone === 'projet') return ' is-projet';
    return '';
  }

  function pillPrefix(item) {
    if (item.kind === 'devis') return 'Devis ';
    if (item.kind === 'commande') return 'Commande ';
    if (item.kind === 'projet') return 'Projet ';
    return '';
  }

  function pillsHtml(items, ficheId, contactId) {
    var rows = items || [];
    if (!rows.length) return '';
    return '<span class="relation-pills">' + rows.map(function (item) {
      var remove = item.id
        ? '<button type="button" class="relation-pill__x" data-pill-remove="' + escapeHtml(item.id)
          + '" data-pill-fiche="' + escapeHtml(ficheId || '') + '" data-pill-contact="' + escapeHtml(contactId || '')
          + '" aria-label="Retirer">×</button>'
        : '';
      return '<span class="relation-pill' + pillClass(item) + '">' + escapeHtml(pillPrefix(item) + item.label) + remove + '</span>';
    }).join('') + '</span>';
  }

  function internalOnly(items) {
    return (items || []).filter(function (item) {
      return item && (item.kind === 'libre' || item.kind === 'etat' || item.tone === 'archive');
    });
  }

  function pillEditor(fiche) {
    var client = ficheType(fiche) === 'client';
    return '<div class="relation-pill-bar">'
      + '<input data-pill-label maxlength="40" placeholder="Nouvelle étiquette, ex. Archivé, VIP" aria-label="Nouvelle étiquette">'
      + '<button type="button" class="btn btn-outline btn-sm" data-pill-add="' + escapeHtml(fiche.id) + '" data-pill-scope="fiche">Sur la fiche</button>'
      + (client
        ? '<button type="button" class="btn btn-primary btn-sm" data-pill-add="' + escapeHtml(fiche.id) + '" data-pill-scope="contacts">Sur les contacts cochés</button>'
        : '')
      + '</div>'
      + '<p class="prospect-hint">Étiquette interne. Archivé s\'affiche en rouge. Les n° de devis et de commande sont sur la discussion.</p>';
  }

  function mergePeople(previous, saved) {
    if (!previous || !saved) return saved;
    var byId = {};
    (saved.contacts || []).forEach(function (contact) {
      if (contact.contactId) byId[contact.contactId] = contact;
    });
    var contacts = (previous.contacts || []).map(function (contact) {
      var next = contact.contactId && byId[contact.contactId];
      return next ? Object.assign({}, contact, next) : contact;
    });
    (saved.contacts || []).forEach(function (contact) {
      var knownContact = contacts.some(function (item) { return item.contactId && item.contactId === contact.contactId; });
      if (!knownContact) contacts.push(contact);
    });
    return Object.assign({}, previous, saved, { contacts: contacts });
  }

  function devisOption(item) {
    var bits = [item.numero, item.client, item.objet, item.statut].filter(Boolean);
    if (item.commande) bits.push('commande ' + item.commande);
    return '<option value="' + escapeHtml(item.id) + '" data-numero="' + escapeHtml(item.numero) + '">'
      + escapeHtml(bits.join(' · ')) + '</option>';
  }

  function paintDevisSelects() {
    document.querySelectorAll('[data-pill-devis]').forEach(function (select) {
      var current = select.value;
      select.innerHTML = '<option value="">Choisir un devis</option>'
        + devisChoices.map(devisOption).join('');
      if (current) select.value = current;
    });
  }

  function syncPillBar(bar) {
    if (!bar) return;
    var kindNode = bar.querySelector('[data-pill-kind]');
    var devis = bar.querySelector('[data-pill-devis]');
    var label = bar.querySelector('[data-pill-label]');
    var kind = kindNode ? kindNode.value : 'devis';
    if (devis) devis.hidden = kind !== 'devis';
    if (label) label.hidden = kind === 'devis' || kind === 'etat';
  }

  function readPill(bar) {
    var field = bar.querySelector('[data-pill-label]');
    var label = field ? String(field.value || '').trim() : '';
    if (!label) return { error: 'Nommez l\'étiquette.' };
    var kind = /archiv/i.test(label) ? 'etat' : 'libre';
    return { kind: kind, label: label, ref: '' };
  }

  function rowHtml(fiche) {
    var where = [fiche.codePostal, fiche.ville].filter(Boolean).join(' ');
    var pills = pillsHtml(internalOnly(fiche.pastilles || fiche.etiquettes), fiche.id, '');
    return '<tr data-fiche-open="' + escapeHtml(fiche.id) + '"' + (fiche.id === selectedId ? ' class="is-selected"' : '') + '>'
      + '<td><input type="checkbox" data-fiche-pick="' + escapeHtml(fiche.id) + '" aria-label="Sélectionner ' + escapeHtml(fiche.raisonSociale || 'fiche') + '"></td>'
      + '<td><span class="prospect-name">' + escapeHtml(fiche.raisonSociale) + '</span>'
      + '<span class="prospect-sub">SIREN ' + escapeHtml(fiche.siren || '—') + '</span></td>'
      + '<td class="relation-pill-cell">' + (pills || '<span class="prospect-sub">—</span>') + '</td>'
      + '<td>' + escapeHtml(roleLabel(fiche)) + '</td>'
      + '<td>' + escapeHtml(where || '—') + '</td>'
      + '<td>' + escapeHtml(fiche.activite || '—') + '</td>'
      + '<td>' + escapeHtml(STATUTS[fiche.statut] || '—') + '</td>'
      + '<td>' + escapeHtml(ACTIONS[fiche.action] || '—') + '</td>'
      + '<td>' + escapeHtml(lastTouch(fiche)) + '</td></tr>';
  }

  function detailHtml(fiche) {
    var where = [fiche.codePostal, fiche.ville].filter(Boolean).join(' ');
    var place = [fiche.adresse, where].filter(Boolean).join(' — ');
    var people = fiche.contacts || [];
    var transferable = fiche.role === 'client' || fiche.role === 'fournisseur';
    var gderpi = fiche.gderpiId
      ? '<a href="gderpi.php">Transféré vers GDERPI</a>'
      : (transferable
        ? '<button type="button" class="btn btn-primary btn-sm" data-fiche-publish="' + escapeHtml(fiche.id) + '">Transférer vers GDERPI</button>'
        : '');
    var warning = fiche.gderpiMessage ? '<p class="prospect-hint is-error">' + escapeHtml(fiche.gderpiMessage) + '</p>' : '';
    var body = people.length
      ? people.map(function (contact) { return contactCells(fiche, contact); }).join('')
      : '<tr><td colspan="5">Aucun contact sur cette fiche.</td></tr>';
    return '<article id="prospect-fiche-' + escapeHtml(fiche.id) + '">'
      + '<header class="prospect-detail-head"><div><h3>' + escapeHtml(fiche.raisonSociale) + '</h3>'
      + '<p>' + escapeHtml(roleLabel(fiche) + (place ? ' — ' + place : '')) + '</p>'
      + '<p class="prospect-sub">SIREN ' + escapeHtml(fiche.siren || '—') + (fiche.siret ? ' · SIRET ' + escapeHtml(fiche.siret) : '') + '</p>'
      + pillsHtml(internalOnly(fiche.pastilles || fiche.etiquettes), fiche.id, '')
      + pillEditor(fiche) + '</div>'
      + '<button type="button" class="btn btn-outline btn-sm" data-detail-close>Fermer</button></header>'
      + '<div class="prospect-detail-tools"><h4>Contacts</h4>'
      + '<button type="button" class="btn btn-outline btn-sm" data-contact-add="' + escapeHtml(fiche.id) + '">Ajouter un contact</button></div>'
      + '<div class="prospect-table-wrap"><table class="prospect-table"><thead><tr>'
      + '<th>Nom</th><th>Fonction</th><th>Téléphone</th><th>E-mail</th><th>Actions</th>'
      + '</tr></thead><tbody>' + body + '</tbody></table></div>'
      + '<div class="prospect-detail-tools">'
      + '<a class="btn btn-outline btn-sm" href="' + escapeHtml(googleUrl(fiche.raisonSociale)) + '" target="_blank" rel="noopener">Google</a>'
      + '<button type="button" class="btn btn-primary btn-sm" data-client-page="' + escapeHtml(fiche.id) + '">Page client</button>'
      + '<button type="button" class="btn btn-outline btn-sm" data-rdv-add="' + escapeHtml(fiche.id) + '">Créer un contact effectué</button></div>'
      + '<h4>Contacts effectués</h4>'
      + '<div data-fiche-suivi="' + escapeHtml(fiche.id) + '"></div>'
      + (gderpi ? '<p class="prospect-fiche-gderpi">' + gderpi + '</p>' : '')
      + warning
      + '</article>';
  }

  function rememberPlace(place) {
    var params = new URLSearchParams();
    var source = place || {};
    ['fiche', 'contact', 'vue', 'q', 'dossier', 'onglet'].forEach(function (key) {
      if (source[key]) params.set(key, source[key]);
    });
    var query = params.toString();
    var next = window.location.pathname + (query ? '?' + query : '');
    if (next === window.location.pathname + window.location.search) return;
    window.history.replaceState(null, '', next);
  }

  global.RelationPlace = rememberPlace;
  global.RelationRepaint = function (contactId) {
    if (contactId) openDropId = contactId;
    if (pageOpen) paintPage();
  };

  function paintPage() {
    var page = el('relation-fiche');
    var body = el('relation-fiche-body');
    var home = el('prospect-fiches');
    var current = fiches.find(function (item) { return item.id === selectedId; });
    if (!pageOpen || !current || !page || !body) return;
    if (home) home.hidden = true;
    var finder = el('prospect-finder');
    if (finder) finder.hidden = true;
    ['relation-offre', 'relation-note', 'relation-suivi', 'relation-chaine', 'prospect-client'].forEach(function (id) {
      var node = el(id);
      if (node) node.hidden = true;
    });
    page.hidden = false;
    var title = el('relation-fiche-title');
    if (title) title.textContent = current.raisonSociale || 'Fiche';
    body.innerHTML = detailHtml(current);
    rememberPlace({ fiche: selectedId, contact: openDropId || '' });
  }

  function closePage() {
    pageOpen = false;
    selectedId = '';
    openDropId = '';
    var page = el('relation-fiche');
    if (page) page.hidden = true;
    var home = el('prospect-fiches');
    var offre = el('relation-offre');
    var backToOffer = returnTo === 'relation-offre' && offre;
    if (backToOffer) {
      if (home) home.hidden = true;
      offre.hidden = false;
    } else if (home) home.hidden = false;
    returnTo = 'prospect-fiches';
    rememberPlace(backToOffer ? { vue: 'offre' } : {});
    renderFiches();
  }

  function showAction(text, error) {
    var toast = el('relation-toast');
    if (toast) {
      toast.hidden = !text;
      toast.textContent = text || '';
      toast.className = 'relation-toast' + (error ? ' is-error' : '');
      if (text && toast.scrollIntoView) toast.scrollIntoView({ block: 'nearest' });
    }
    ['relation-fiche-call', 'relation-offre-status'].forEach(function (id) {
      var node = el(id);
      if (!node) return;
      var panel = node.closest('section');
      if (panel && panel.hidden) return;
      node.textContent = text || '';
      node.className = 'prospect-hint' + (id === 'relation-offre-status' ? ' prospect-client-wide' : '') + (error ? ' is-error' : '');
    });
  }

  function markCall(button, text, error) {
    if (!button) return;
    var phone = button.getAttribute('data-call-phone') || '';
    var contact = button.getAttribute('data-call-contact') || '';
    document.querySelectorAll('[data-call-phone]').forEach(function (node) {
      if (node.getAttribute('data-call-phone') !== phone) return;
      if (contact && node.getAttribute('data-call-contact') !== contact) return;
      node.classList.toggle('is-call-done', !error && text !== 'Envoi…');
      node.classList.toggle('is-call-error', !!error);
      if (node.classList.contains('btn')) {
        node.textContent = text;
        node.disabled = text === 'Envoi…';
      }
    });
  }

  function proposeCall(payload, button) {
    markCall(button, 'Envoi…', false);
    showAction('Proposition d\'appel en cours…', false);
    var pending = request('/appels/proposer', { method: 'POST', body: payload });
    if (!pending || !pending.then) {
      markCall(button, 'Échec', true);
      showAction('Appel impossible : la page n\'atteint pas l\'API.', true);
      return;
    }
    pending.then(function (body) {
      markCall(button, 'Proposé', false);
      showAction(body.message || 'Appel proposé sur le téléphone.', false);
    }).catch(function (error) {
      var text = (error && error.message) || 'Appel non proposé.';
      if (text === 'Failed to fetch' || text === 'Load failed') text = 'Le serveur ne répond pas. Relancez-le, puis réessayez l\'appel.';
      markCall(button, 'Échec', true);
      showAction(text, true);
    });
  }

  function renderFiches() {
    var list = el('prospect-fiches-list');
    if (!list) return;
    var visible = fiches.filter(matches);
    if (!visible.length) {
      list.innerHTML = '<tr><td colspan="9"><div class="prospect-empty">'
        + (fiches.length ? 'Aucune fiche ne correspond à ces critères.' : 'Aucune fiche. Utilisez Chercher prospect.')
        + '</div></td></tr>';
    } else {
      list.innerHTML = visible.map(rowHtml).join('');
    }
    markValidated();
    if (pageOpen) paintPage();
    document.dispatchEvent(new CustomEvent('prospect:fiches', { detail: { fiches: fiches } }));
  }

  function replaceFiche(fiche) {
    var index = fiches.findIndex(function (item) { return item.id === fiche.id; });
    if (index >= 0) fiches[index] = fiche;
    else fiches.unshift(fiche);
  }

  function createFiches() {
    if (busy || selected.size === 0) return;
    busy = true;
    syncToolbar();
    var rows = Array.from(selected.values());
    request('/fiches', { method: 'POST', body: { entreprises: rows } }).then(function (body) {
      var data = body.data || {};
      (data.fiches || []).forEach(replaceFiche);
      selected.clear();
      boxes().forEach(function (box) { box.checked = false; });
      showSearch(false);
      renderFiches();
      var status = el('prospect-status');
      if (status) {
        var warnings = data.warnings || [];
        status.textContent = warnings.length
          ? warnings.join(' ')
          : (data.fiches || []).length + ' fiche' + ((data.fiches || []).length > 1 ? 's' : '') + ' enregistrée' + ((data.fiches || []).length > 1 ? 's' : '') + '.';
        status.className = 'prospect-status' + (warnings.length ? ' is-error' : '');
      }
    }).catch(function (error) {
      var status = el('prospect-status');
      if (status) {
        status.textContent = error.message || 'Enregistrement impossible.';
        status.className = 'prospect-status is-error';
      }
    }).then(function () {
      busy = false;
      syncToolbar();
    });
  }

  function bind() {
    var rows = el('prospect-rows');
    if (rows) {
      rows.addEventListener('change', function (event) {
        var box = event.target.closest('[data-prospect-pick]');
        if (!box) return;
        var key = box.getAttribute('data-prospect-pick');
        if (box.checked && known.has(key)) selected.set(key, known.get(key));
        else selected.delete(key);
        syncToolbar();
      });
    }
    var master = el('prospect-check-page');
    if (master) {
      master.addEventListener('change', function () {
        var on = master.checked;
        boxes().forEach(function (box) {
          var key = box.getAttribute('data-prospect-pick');
          box.checked = on;
          if (on && known.has(key)) selected.set(key, known.get(key));
          else selected.delete(key);
        });
        syncToolbar();
      });
    }
    var clear = el('prospect-uncheck');
    if (clear) {
      clear.addEventListener('click', function () {
        selected.clear();
        boxes().forEach(function (box) { box.checked = false; });
        syncToolbar();
      });
    }
    var validate = el('prospect-fiche-validate');
    if (validate) validate.addEventListener('click', function () { createFiches(); });
    var openSearch = el('prospect-open-search');
    if (openSearch) openSearch.addEventListener('click', function () { showSearch(true); });
    var closeSearch = el('prospect-close-search');
    if (closeSearch) closeSearch.addEventListener('click', function () { showSearch(false); });
    var filter = el('prospect-list-filter');
    if (filter) {
      filter.addEventListener('submit', function (event) { event.preventDefault(); });
      filter.addEventListener('input', function () { renderFiches(); });
      filter.addEventListener('change', function () { renderFiches(); });
    }
    var clearFilter = el('prospect-filter-clear');
    if (clearFilter) {
      clearFilter.addEventListener('click', function () {
        if (filter) filter.reset();
        renderFiches();
      });
    }
    var applyPills = el('prospect-pill-apply');
    if (applyPills) {
      applyPills.addEventListener('click', function () {
        var bar = el('prospect-list-pills');
        var picked = readPill(bar);
        if (picked.error) {
          showAction(picked.error, true);
          return;
        }
        var ids = Array.prototype.map.call(document.querySelectorAll('[data-fiche-pick]:checked'), function (box) {
          return box.getAttribute('data-fiche-pick');
        }).filter(Boolean);
        if (!ids.length) {
          showAction('Cochez au moins une ligne de la liste.', true);
          return;
        }
        applyPills.disabled = true;
        var chain = Promise.resolve();
        ids.forEach(function (id) {
          chain = chain.then(function () {
            return request('/fiches/' + encodeURIComponent(id) + '/etiquettes', {
              method: 'POST',
              body: { kind: picked.kind, label: picked.label, ref: picked.ref, contactIds: [] }
            }).then(function (body) {
              var previous = fiches.find(function (item) { return item.id === id; });
              replaceFiche(mergePeople(previous, body.data));
            });
          });
        });
        chain.then(function () {
          renderFiches();
          showAction('Étiquette posée.', false);
        }).catch(function (error) {
          showAction((error && error.message) || 'Étiquette non enregistrée.', true);
        }).then(function () {
          applyPills.disabled = false;
        });
      });
    }

    document.addEventListener('prospect:searched', function () {
      selected.clear();
      known.clear();
      syncToolbar();
    });
    document.addEventListener('prospect:results', function (event) {
      var list = (event.detail && event.detail.rows) || [];
      list.forEach(function (row) {
        var key = keyOf(row);
        if (key) known.set(key, row);
      });
      boxes().forEach(function (box) {
        box.checked = selected.has(box.getAttribute('data-prospect-pick'));
      });
      syncToolbar();
    });

    document.addEventListener('prospect:place', function (event) {
      var place = event.detail || {};
      if (place.vue && place.vue !== 'fiche') pageOpen = false;
      rememberPlace(place);
    });

    document.addEventListener('prospect:open-fiche', function (event) {
      var id = event.detail && event.detail.id;
      if (!id) return;
      returnTo = (event.detail && event.detail.from) || 'prospect-fiches';
      selectedId = id;
      openDropId = '';
      pageOpen = true;
      renderFiches();
    });

    document.addEventListener('click', function (event) {
      if (event.target.closest('[data-relation]')) {
        pageOpen = false;
        returnTo = 'prospect-fiches';
      }
      if (event.target.closest('#relation-fiche-back') || event.target.closest('[data-detail-close]')) {
        closePage();
        return;
      }
      var removeCall = event.target.closest('[data-appel-remove]');
      if (removeCall) {
        event.preventDefault();
        if (!window.confirm('Supprimer cet appel ? La note déjà écrite reste sur le contact.')) return;
        request('/appels/' + encodeURIComponent(removeCall.getAttribute('data-appel-remove')), { method: 'DELETE' }).then(function (body) {
          if (body.data && body.data.fiche) replaceFiche(body.data.fiche);
          renderFiches();
          showAction('Appel supprimé.', false);
        }).catch(function (error) {
          showAction((error && error.message) || 'Suppression impossible.', true);
        });
        return;
      }
      var call = event.target.closest('[data-call-phone]');
      if (call) {
        event.preventDefault();
        proposeCall({
          telephone: call.getAttribute('data-call-phone') || '',
          nom: call.getAttribute('data-call-name') || '',
          ficheId: call.getAttribute('data-call-fiche') || '',
          contactId: call.getAttribute('data-call-contact') || ''
        }, call);
        return;
      }
      var mail = event.target.closest('[data-prepare-mail]');
      if (mail) {
        event.preventDefault();
        var mailFiche = mail.getAttribute('data-prepare-fiche') || '';
        var mailContact = mail.getAttribute('data-prepare-contact') || '';
        var mailAddress = mail.getAttribute('data-prepare-email') || '';
        if (!mailAddress) {
          showAction('Ce contact n\'a pas d\'e-mail.', true);
          return;
        }
        if (!mailFiche || !fiches.some(function (item) { return item.id === mailFiche; })) {
          showAction('Ce contact n\'est pas encore sur une fiche. Le mail se prépare depuis la fiche de l\'entreprise.', true);
          return;
        }
        var from = (el('relation-fiche') && !el('relation-fiche').hidden) ? 'relation-fiche' : 'relation-offre';
        document.dispatchEvent(new CustomEvent('prospect:prepare-mail', {
          detail: { ficheId: mailFiche, contactId: mailContact, from: from }
        }));
        return;
      }
      var pillAdd = event.target.closest('[data-pill-add]');
      if (pillAdd) {
        event.preventDefault();
        var pillFiche = pillAdd.getAttribute('data-pill-add') || '';
        var pillScope = pillAdd.getAttribute('data-pill-scope') || 'fiche';
        var pillHost = pillAdd.closest('article') || document;
        var pickedPill = readPill(pillHost);
        if (pickedPill.error) {
          showAction(pickedPill.error, true);
          return;
        }
        var pillContacts = [];
        if (pillScope === 'contacts') {
          pillHost.querySelectorAll('[data-pill-pick]:checked').forEach(function (box) {
            pillContacts.push(box.getAttribute('data-pill-pick'));
          });
          if (!pillContacts.length) {
            showAction('Cochez au moins un contact.', true);
            return;
          }
        }
        request('/fiches/' + encodeURIComponent(pillFiche) + '/etiquettes', {
          method: 'POST',
          body: { kind: pickedPill.kind, label: pickedPill.label, ref: pickedPill.ref, contactIds: pillContacts }
        }).then(function (body) {
          var previous = fiches.find(function (item) { return item.id === pillFiche; });
          replaceFiche(mergePeople(previous, body.data));
          renderFiches();
        }).catch(function (error) {
          showAction((error && error.message) || 'Étiquette non enregistrée.', true);
        });
        return;
      }
      var pillRemove = event.target.closest('[data-pill-remove]');
      if (pillRemove) {
        event.preventDefault();
        var removeFiche = pillRemove.getAttribute('data-pill-fiche') || '';
        var removeContact = pillRemove.getAttribute('data-pill-contact') || '';
        request('/fiches/' + encodeURIComponent(removeFiche) + '/etiquettes', {
          method: 'POST',
          body: {
            removeId: pillRemove.getAttribute('data-pill-remove') || '',
            contactIds: removeContact ? [removeContact] : []
          }
        }).then(function (body) {
          var previousRemove = fiches.find(function (item) { return item.id === removeFiche; });
          replaceFiche(mergePeople(previousRemove, body.data));
          renderFiches();
        }).catch(function (error) {
          showAction((error && error.message) || 'Étiquette non retirée.', true);
        });
        return;
      }
      if (event.target.closest('[data-fiche-pick]')) return;
      var row = event.target.closest('[data-fiche-open]');
      if (row && event.target.closest('#prospect-fiches')) {
        selectedId = row.getAttribute('data-fiche-open');
        openDropId = '';
        pageOpen = true;
        renderFiches();
        return;
      }
      var drop = event.target.closest('[data-contact-drop]');
      if (drop) {
        var dropId = drop.getAttribute('data-contact-drop');
        openDropId = openDropId === dropId ? '' : dropId;
        renderFiches();
        return;
      }
      var button = event.target.closest('[data-fiche-publish]');
      if (!button) return;
      request('/fiches/' + encodeURIComponent(button.getAttribute('data-fiche-publish')) + '/publier', {
        method: 'POST',
        body: {}
      }).then(function (body) {
        replaceFiche(body.data);
        renderFiches();
      }).catch(function (error) {
        var status = el('prospect-status');
        if (status) {
          status.textContent = error.message || 'Publication GDERPI impossible.';
          status.className = 'prospect-status is-error';
        }
      });
    });

    document.addEventListener('prospect:fiche-saved', function (event) {
      if (!event.detail) return;
      var previous = fiches.find(function (item) { return item.id === event.detail.id; });
      var next = event.detail;
      if (previous) {
        if (!next.dossier) next.dossier = previous.dossier;
        if (!next.courriers) next.courriers = previous.courriers;
        if (!next.pastilles) next.pastilles = previous.pastilles;
      }
      replaceFiche(next);
      renderFiches();
    });

    var here = new URLSearchParams(window.location.search);
    var focus = here.get('fiche');
    if (focus && here.get('vue') !== 'client') {
      selectedId = focus;
      openDropId = here.get('contact') || '';
      pageOpen = true;
    }

    request('/fiches').then(function (body) {
      fiches = body.data || [];
      renderFiches();
    }).catch(function () {
      renderFiches();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})(window);
