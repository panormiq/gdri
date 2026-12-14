/**
 * FICHIER : modules/parc/frontend/assets/js/parc-detail.js
 * RÔLE : Fiche machine, liste de pièces, création ou liaison d'article GDERPI.
 */
(function initParcDetail(global) {
  'use strict';

  let busy = false;
  let linkTimer = null;
  let articleRows = [];
  let articleToken = 0;
  let boutiques = null;
  const picked = new Set();

  function app() { return global.ParcApp; }

  function esc(value) { return app().escapeHtml(value); }

  function when(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
  }

  function lineBadge(line) {
    if (!line.articleId) return '<span class="parc-badge">Libre</span>';
    if (line.article && line.article.unsourced) return '<span class="parc-badge parc-badge--warn">Non sourcé</span>';
    if (line.article) return '<span class="parc-badge parc-badge--ok">Article</span>';
    return '<span class="parc-badge parc-badge--warn">Article introuvable</span>';
  }

  function render(machine) {
    const root = document.getElementById('parc-detail');
    if (!root) return;
    if (!machine) {
      const client = app().state.client;
      root.innerHTML = '<div class="parc-empty"><h2>Machine</h2><p>' +
        (client
          ? 'Choisissez une machine de ' + esc(client.displayName) + ', ou ajoutez-en une.'
          : 'Cherchez un client GDERPI, puis ajoutez sa machine.') +
        '</p></div>';
      return;
    }
    const lines = Array.isArray(machine.lignes) ? machine.lignes : [];
    const journal = Array.isArray(machine.journal) ? machine.journal : [];
    const liveIds = new Set(lines.map(function (line) { return line.ligneId; }));
    picked.forEach(function (id) { if (!liveIds.has(id)) picked.delete(id); });
    root.innerHTML =
      '<form id="parc-machine-form" class="parc-card">' +
        '<h2>' + esc(machine.clientName || 'Machine') + '</h2>' +
        '<div class="parc-grid">' +
          field('parc-nom', 'Nom', machine.nom, true) +
          field('parc-marque', 'Marque', machine.marque) +
          field('parc-serie', 'N° de série', machine.numeroSerie) +
          field('parc-lieu', 'Lieu', machine.lieu) +
          '<div class="parc-field parc-field--full"><label for="parc-notes">Notes</label>' +
            '<textarea id="parc-notes" class="form-control" rows="2">' + esc(machine.notes) + '</textarea></div>' +
        '</div>' +
        '<div class="parc-actions">' +
          '<button type="submit" class="btn btn-primary btn-sm">Enregistrer la machine</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-parc-action="delete-machine">Supprimer</button>' +
        '</div>' +
      '</form>' +
      '<section class="parc-card">' +
        '<h2>Pièces</h2>' +
        '<div class="parc-pieces">' +
          '<div>' +
            '<div class="parc-piece-bar">' +
              '<label class="parc-check"><input type="checkbox" id="parc-piece-all"> Tout</label>' +
              '<select id="parc-boutique" class="parc-search parc-boutique" hidden></select>' +
              '<button type="button" class="btn btn-primary btn-sm" id="parc-order" data-parc-action="order" disabled>Commander</button>' +
            '</div>' +
            (lines.length
              ? '<ul class="parc-piece-list">' + lines.map(lineRow).join('') + '</ul>'
              : '<p class="parc-hint">Aucune pièce pour le moment.</p>') +
          '</div>' +
          '<div>' +
            '<h2>Articles GDERPI</h2>' +
            '<div class="parc-catalog-bar">' +
              '<input type="search" id="parc-article-search" class="parc-search" placeholder="Rechercher une pièce" autocomplete="off">' +
              '<input id="parc-article-qte" class="parc-search parc-qte" type="number" min="0" step="0.001" value="1" title="Quantité">' +
            '</div>' +
            '<ul id="parc-article-results" class="parc-client-list"></ul>' +
            '<button type="button" class="btn btn-outline btn-sm" id="parc-article-create" data-parc-action="create-from-search" hidden>Créer dans GDERPI</button>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<section class="parc-card"><h2>Journal</h2>' +
        (journal.length
          ? '<ul class="parc-journal">' + journal.map(function (entry) {
            return '<li><time>' + esc(when(entry.at)) + '</time>' + esc(entry.message) + '</li>';
          }).join('') + '</ul>'
          : '<p class="parc-hint">Les ajouts et les liens vers GDERPI s\'afficheront ici.</p>') +
      '</section>';
    updateOrderButton();
    loadArticles('');
    ensureBoutiques().then(fillBoutiqueSelect).catch(function () {});
  }

  function field(id, label, value) {
    return '<div class="parc-field"><label for="' + id + '">' + esc(label) + '</label>' +
      '<input id="' + id + '" class="form-control" value="' + esc(value || '') + '"></div>';
  }

  function lineRow(line) {
    const id = esc(line.ligneId);
    const checked = picked.has(line.ligneId) ? ' checked' : '';
    const selected = picked.has(line.ligneId) ? ' is-selected' : '';
    const title = line.libelle || line.reference || 'Pièce';
    const meta = [line.reference, line.remarque].filter(Boolean).join(' · ');
    return '<li class="parc-piece' + selected + '" data-ligne-id="' + id + '">' +
      '<input type="checkbox" data-piece-check="' + id + '"' + checked + '>' +
      '<div><strong>' + esc(title) + '</strong>' +
        (meta ? '<small>' + esc(meta) + '</small>' : '') +
        lineBadge(line) +
      '</div>' +
      '<input class="parc-search parc-qte" data-line-qty="' + id + '" type="number" min="0" step="0.001" value="' + esc(line.quantite) + '">' +
      '<div class="parc-piece-actions">' +
        (line.articleId ? '' : '<button type="button" class="btn btn-outline btn-sm" data-parc-action="create-article">Article</button>') +
        '<button type="button" class="btn btn-outline btn-sm" data-parc-action="delete-line">Retirer</button>' +
      '</div>' +
    '</li>';
  }

  function updateOrderButton() {
    const button = document.getElementById('parc-order');
    const all = document.getElementById('parc-piece-all');
    const boxes = document.querySelectorAll('[data-piece-check]');
    if (button) {
      button.disabled = picked.size === 0;
      button.textContent = picked.size ? 'Commander (' + picked.size + ')' : 'Commander';
    }
    if (all) {
      all.checked = boxes.length > 0 && picked.size === boxes.length;
      all.indeterminate = picked.size > 0 && picked.size < boxes.length;
    }
  }

  async function ensureBoutiques() {
    if (boutiques) return boutiques;
    const res = await global.ParcApi.call('/boutiques');
    boutiques = res.data || [];
    return boutiques;
  }

  function fillBoutiqueSelect() {
    const select = document.getElementById('parc-boutique');
    if (!select || !boutiques) return;
    if (boutiques.length < 2) {
      select.hidden = true;
      return;
    }
    select.hidden = false;
    select.innerHTML = boutiques.map(function (boutique) {
      return '<option value="' + esc(boutique.boutiqueId) + '">' + esc(boutique.nom) + '</option>';
    }).join('');
  }

  function machineId() {
    return app().state.machine && app().state.machine.machineId;
  }

  function rowOf(target) {
    return target.closest('[data-ligne-id]');
  }

  async function afterWrite(res, message) {
    app().state.machine = res.data;
    await app().loadMachines();
    render(res.data);
    if (message) app().status(message);
  }

  async function saveMachine(event) {
    event.preventDefault();
    const id = machineId();
    if (!id) return;
    const res = await global.ParcApi.call('/machines/' + encodeURIComponent(id), {
      method: 'PATCH',
      body: {
        nom: document.getElementById('parc-nom').value,
        marque: document.getElementById('parc-marque').value,
        numeroSerie: document.getElementById('parc-serie').value,
        lieu: document.getElementById('parc-lieu').value,
        notes: document.getElementById('parc-notes').value
      }
    });
    await afterWrite(res, 'Machine enregistrée.');
  }

  function quantiteSaisie() {
    const input = document.getElementById('parc-article-qte');
    return input ? input.value : '1';
  }

  function renderArticleList() {
    const list = document.getElementById('parc-article-results');
    const createBtn = document.getElementById('parc-article-create');
    const search = document.getElementById('parc-article-search');
    if (!list) return;
    const label = search ? search.value.trim() : '';
    if (createBtn) {
      createBtn.hidden = !label;
      createBtn.textContent = label ? 'Créer « ' + label + ' » dans GDERPI' : 'Créer dans GDERPI';
    }
    if (!articleRows.length) {
      list.innerHTML = '<li class="parc-empty-row">' + (label ? 'Aucun article pour cette recherche.' : 'Aucun article.') + '</li>';
      return;
    }
    list.innerHTML = articleRows.map(function (article) {
      const title = article.libelle || article.reference || 'Article';
      const meta = [article.reference, article.unsourced ? 'non sourcé' : ''].filter(Boolean).join(' · ');
      return '<li><button type="button" class="parc-pick" data-parc-action="add-article" data-article-id="' +
        esc(article.articleId) + '" data-reference="' + esc(article.reference) + '" data-libelle="' +
        esc(article.libelle) + '"><strong>' + esc(title) + '</strong>' +
        (meta ? '<small>' + esc(meta) + '</small>' : '') + '</button></li>';
    }).join('');
  }

  async function loadArticles(q) {
    const token = ++articleToken;
    const res = await global.ParcApi.call('/articles' + (q ? '?q=' + encodeURIComponent(q) : ''));
    if (token !== articleToken) return;
    articleRows = res.data || [];
    renderArticleList();
  }

  async function addArticle(button) {
    const id = machineId();
    const res = await global.ParcApi.call('/machines/' + encodeURIComponent(id) + '/lignes', {
      method: 'POST',
      body: {
        articleId: button.getAttribute('data-article-id'),
        reference: button.getAttribute('data-reference') || '',
        libelle: button.getAttribute('data-libelle') || '',
        quantite: quantiteSaisie()
      }
    });
    await afterWrite(res, 'Pièce ajoutée.');
  }

  async function createFromSearch() {
    const id = machineId();
    const label = (document.getElementById('parc-article-search').value || '').trim();
    if (!label) return;
    const created = await global.ParcApi.call('/machines/' + encodeURIComponent(id) + '/lignes', {
      method: 'POST',
      body: { libelle: label, quantite: quantiteSaisie() }
    });
    const lines = created.data && created.data.lignes ? created.data.lignes : [];
    const ligne = lines[lines.length - 1];
    if (!ligne) throw new Error('Pièce introuvable');
    const res = await global.ParcApi.call(
      '/machines/' + encodeURIComponent(id) + '/lignes/' + encodeURIComponent(ligne.ligneId) + '/article',
      { method: 'POST', body: {} }
    );
    await afterWrite(res, 'Article créé sans prix ni fournisseur.');
  }

  async function orderSelection() {
    const ids = Array.from(picked);
    if (!ids.length) return;
    const select = document.getElementById('parc-boutique');
    const boutiqueId = select && !select.hidden ? select.value : '';
    const res = await global.ParcApi.call('/machines/' + encodeURIComponent(machineId()) + '/commander', {
      method: 'POST',
      body: { ligneIds: ids, boutiqueId: boutiqueId }
    });
    picked.clear();
    const payload = res.data || {};
    app().state.machine = payload.machine || null;
    await app().loadMachines();
    render(payload.machine || null);
    app().status(payload.numero ? 'Devis ' + payload.numero + ' créé.' : 'Devis créé.');
    const base = global.PARC_CONFIG && global.PARC_CONFIG.gderpiUrl;
    if (base && payload.devisId) {
      const join = base.indexOf('?') >= 0 ? '&' : '?';
      global.open(base + join + 'devis=' + encodeURIComponent(payload.devisId), '_blank');
    }
  }

  async function onClick(event) {
    const button = event.target.closest('[data-parc-action]');
    if (!button || busy) return;
    const action = button.getAttribute('data-parc-action');
    const id = machineId();
    if (!id) return;
    const row = rowOf(button);
    busy = true;
    try {
      if (action === 'delete-machine') {
        if (!global.confirm('Supprimer cette machine et sa liste de pièces ?')) return;
        await global.ParcApi.call('/machines/' + encodeURIComponent(id), { method: 'DELETE' });
        app().state.machine = null;
        await app().loadMachines();
        render(null);
        app().status('Machine supprimée.');
        return;
      }
      if (action === 'order') {
        await orderSelection();
        return;
      }
      if (action === 'delete-line') {
        const ligneId = row.getAttribute('data-ligne-id');
        picked.delete(ligneId);
        const res = await global.ParcApi.call('/machines/' + encodeURIComponent(id) + '/lignes/' + encodeURIComponent(ligneId), {
          method: 'DELETE'
        });
        await afterWrite(res, 'Pièce retirée.');
        return;
      }
      if (action === 'create-article') {
        const ligneId = row.getAttribute('data-ligne-id');
        const res = await global.ParcApi.call('/machines/' + encodeURIComponent(id) + '/lignes/' + encodeURIComponent(ligneId) + '/article', {
          method: 'POST',
          body: {}
        });
        await afterWrite(res, 'Article créé sans prix ni fournisseur.');
        return;
      }
      if (action === 'add-article') {
        await addArticle(button);
        return;
      }
      if (action === 'create-from-search') {
        await createFromSearch();
      }
    } catch (error) {
      app().status(error.message, 'error');
    } finally {
      busy = false;
    }
  }

  function bind() {
    const root = document.getElementById('parc-detail');
    root.addEventListener('submit', function (event) {
      if (event.target.id === 'parc-machine-form') {
        saveMachine(event).catch(function (error) { app().status(error.message, 'error'); });
      }
    });
    root.addEventListener('click', function (event) {
      onClick(event);
    });
    root.addEventListener('change', function (event) {
      const box = event.target.matches('[data-piece-check]') ? event.target : null;
      if (box) {
        const ligneId = box.getAttribute('data-piece-check');
        if (box.checked) picked.add(ligneId);
        else picked.delete(ligneId);
        const row = rowOf(box);
        if (row) row.classList.toggle('is-selected', box.checked);
        updateOrderButton();
        return;
      }
      if (event.target.id === 'parc-piece-all') {
        const on = event.target.checked;
        document.querySelectorAll('[data-piece-check]').forEach(function (input) {
          input.checked = on;
          const ligneId = input.getAttribute('data-piece-check');
          if (on) picked.add(ligneId);
          else picked.delete(ligneId);
          const row = rowOf(input);
          if (row) row.classList.toggle('is-selected', on);
        });
        updateOrderButton();
        return;
      }
      if (!event.target.matches('[data-line-qty]')) return;
      const row = rowOf(event.target);
      const ligneId = row && row.getAttribute('data-ligne-id');
      const id = machineId();
      if (!ligneId || !id || busy) return;
      busy = true;
      global.ParcApi.call('/machines/' + encodeURIComponent(id) + '/lignes/' + encodeURIComponent(ligneId), {
        method: 'PATCH',
        body: { quantite: event.target.value }
      }).then(function (res) {
        app().state.machine = res.data;
        return app().loadMachines();
      }).then(function () {
        app().status('Quantité enregistrée.');
      }).catch(function (error) {
        app().status(error.message, 'error');
      }).finally(function () {
        busy = false;
      });
    });
    root.addEventListener('input', function (event) {
      if (event.target.id !== 'parc-article-search') return;
      const value = event.target.value.trim();
      clearTimeout(linkTimer);
      linkTimer = setTimeout(function () {
        loadArticles(value).catch(function (error) { app().status(error.message, 'error'); });
      }, 200);
    });
  }

  global.ParcDetail = { bind: bind, render: render };
})(window);
