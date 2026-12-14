/**
 * FICHIER : modules/gderpi/frontend/assets/js/facturation/bindPaiementsModal.js
 * RÔLE : Enregistre les règlements partiels d'une facture client.
 */
(function initGderpiPaiementsModal(global) {
  'use strict';

  const esc = (v) => global.GderpiEscape.escapeHtml(v);
  const fmt = (v) => global.GderpiFormat.formatMoney(v);
  const fmtDate = (v) => global.GderpiFormat.formatDate(v);

  const MODES = [
    { value: 'virement', label: 'Virement' },
    { value: 'cheque', label: 'Chèque' },
    { value: 'carte', label: 'Carte' },
    { value: 'especes', label: 'Espèces' },
    { value: 'prelevement', label: 'Prélèvement' },
    { value: 'autre', label: 'Autre' }
  ];

  let modalApi = null;
  let current = { cmdId: '', factureId: '' };

  function modeLabel(mode) {
    return MODES.find((m) => m.value === mode)?.label || mode || '—';
  }

  function todayValue() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function findFacture(commande, factureId) {
    const list = Array.isArray(commande?.factures) ? commande.factures : [];
    return list.find((f) => String(f.id) === String(factureId)) || null;
  }

  function render(facture) {
    const summary = document.getElementById('gderpi-paiements-summary');
    const tbody = document.getElementById('gderpi-paiements-tbody');
    const form = document.getElementById('gderpi-paiements-form');
    const resteInput = document.getElementById('gderpi-paiement-montant');
    if (!facture || !tbody) return;

    const reste = Number(facture.resteAPayerTtc);
    const resteAffiche = Number.isFinite(reste) ? reste : Number(facture.totaux?.totalTtc) || 0;
    if (summary) {
      summary.textContent = 'Facturé ' + fmt(facture.totalFactureTtc ?? facture.totaux?.totalTtc) +
        ' · Payé ' + fmt(facture.totalPayeTtc || 0) +
        ' · Reste ' + fmt(resteAffiche);
    }

    const paiements = Array.isArray(facture.paiements) ? facture.paiements : [];
    if (!paiements.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-muted">Aucun règlement enregistré.</td></tr>';
    } else {
      tbody.innerHTML = paiements.map((p) =>
        '<tr>' +
        '<td>' + fmtDate(p.date) + '</td>' +
        '<td>' + esc(modeLabel(p.mode)) + '</td>' +
        '<td>' + esc(p.reference || '—') + '</td>' +
        '<td class="text-end">' + fmt(p.montantTtc) + '</td>' +
        '<td><button type="button" class="btn btn-outline-danger btn-sm" data-gderpi-paiement-del="' + esc(p.id) + '">Retirer</button></td>' +
        '</tr>'
      ).join('');
    }

    const soldée = resteAffiche <= 0.009;
    if (form) form.hidden = soldée;
    if (resteInput && !soldée) resteInput.value = resteAffiche.toFixed(2);
    const dateInput = document.getElementById('gderpi-paiement-date');
    if (dateInput && !dateInput.value) dateInput.value = todayValue();
  }

  async function reload() {
    const res = await global.GderpiApi.apiCall('/commandes-client/' + encodeURIComponent(current.cmdId));
    const facture = findFacture(res.data, current.factureId);
    render(facture);
    await global.GderpiFacturationTab?.refreshFacturationList?.();
  }

  async function addPaiement(ev) {
    ev.preventDefault();
    const montant = Number(document.getElementById('gderpi-paiement-montant')?.value);
    const payload = {
      montantTtc: montant,
      date: document.getElementById('gderpi-paiement-date')?.value || todayValue(),
      mode: document.getElementById('gderpi-paiement-mode')?.value || 'virement',
      reference: document.getElementById('gderpi-paiement-reference')?.value?.trim() || '',
      note: document.getElementById('gderpi-paiement-note')?.value?.trim() || ''
    };
    const path = '/commandes-client/' + encodeURIComponent(current.cmdId) +
      '/factures/' + encodeURIComponent(current.factureId) + '/paiements';
    const res = await global.GderpiApi.apiCall(path, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    document.getElementById('gderpi-paiement-reference').value = '';
    document.getElementById('gderpi-paiement-note').value = '';
    render(findFacture(res.data, current.factureId));
    global.GderpiStatus.showStatus('Paiement enregistré.', 'success');
    await global.GderpiFacturationTab?.refreshFacturationList?.();
  }

  async function removePaiement(paiementId) {
    if (!confirm('Retirer ce règlement ?')) return;
    const path = '/commandes-client/' + encodeURIComponent(current.cmdId) +
      '/factures/' + encodeURIComponent(current.factureId) +
      '/paiements/' + encodeURIComponent(paiementId);
    const res = await global.GderpiApi.apiCall(path, { method: 'DELETE' });
    render(findFacture(res.data, current.factureId));
    global.GderpiStatus.showStatus('Paiement retiré.', 'success');
    await global.GderpiFacturationTab?.refreshFacturationList?.();
  }

  function openPaiementsModal(cmdId, factureId, numero) {
    current = { cmdId: String(cmdId || ''), factureId: String(factureId || '') };
    const title = document.getElementById('gderpi-paiements-modal-title');
    if (title) title.textContent = numero ? ('Paiements · ' + numero) : 'Paiements';
    const dateInput = document.getElementById('gderpi-paiement-date');
    if (dateInput) dateInput.value = todayValue();
    modalApi?.open();
    reload().catch((err) => {
      global.GderpiStatus.showStatus(err.message || 'Erreur chargement paiements', 'danger');
    });
  }

  function bindPaiementsModal() {
    const root = document.getElementById('gderpi-paiements-modal');
    if (!root || root.dataset.bound === '1') return;
    root.dataset.bound = '1';
    modalApi = global.GderpiModal.enhance(root, { title: 'Paiements', size: 'lg', stacked: true });
    const modeSel = document.getElementById('gderpi-paiement-mode');
    if (modeSel) {
      modeSel.innerHTML = MODES.map((m) =>
        '<option value="' + esc(m.value) + '">' + esc(m.label) + '</option>'
      ).join('');
    }
    document.getElementById('gderpi-paiements-form')?.addEventListener('submit', (ev) => {
      addPaiement(ev).catch((err) => {
        global.GderpiStatus.showStatus(err.message || 'Erreur enregistrement', 'danger');
      });
    });
    document.getElementById('gderpi-paiements-tbody')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-gderpi-paiement-del]');
      if (!btn) return;
      removePaiement(btn.getAttribute('data-gderpi-paiement-del')).catch((err) => {
        global.GderpiStatus.showStatus(err.message || 'Erreur suppression', 'danger');
      });
    });
  }

  global.GderpiPaiementsModal = { bindPaiementsModal, openPaiementsModal };
})(window);
