/**
 * FICHIER : modules/gderpi/frontend/assets/js/articles/bindArticlePlans.js
 * RÔLE : Onglet Plans d'un article — PDF, DWG et DXF.
 */
(function initGderpiArticlePlans(global) {
  'use strict';

  const esc = (v) => global.GderpiEscape.escapeHtml(v);
  let articleId = '';
  let bound = false;

  function resolveMediaUrl(scope, filename) {
    const cfg = global.GDERPI_CONFIG || {};
    const entId = String(cfg.entrepriseId || '').trim();
    if (!entId || !scope || !filename) return '';
    const apiBase = String(cfg.apiBase || '').replace(/\/$/, '');
    const origin = apiBase.replace(/\/api$/i, '');
    return origin + '/api/gderpi/media/' + encodeURIComponent(entId) + '/' +
      encodeURIComponent(scope) + '/' + encodeURIComponent(filename) + '?download=1';
  }

  function formatSize(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return n + ' o';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' Ko';
    return (n / (1024 * 1024)).toFixed(1) + ' Mo';
  }

  function render(plans) {
    const tbody = document.getElementById('gderpi-article-plans-tbody');
    const hint = document.getElementById('gderpi-article-plans-hint');
    const uploadBtn = document.getElementById('gderpi-article-plan-upload');
    const fileInput = document.getElementById('gderpi-article-plan-file');
    const labelInput = document.getElementById('gderpi-article-plan-label');
    if (!tbody) return;

    const hasArticle = Boolean(articleId);
    if (hint) {
      hint.textContent = hasArticle
        ? 'PDF, DWG ou DXF (max 25 Mo). Ces fichiers sont joints à l\'e-mail envoyé au fournisseur.'
        : 'Enregistrez d\'abord l\'article pour ajouter des plans.';
    }
    if (uploadBtn) uploadBtn.disabled = !hasArticle;
    if (fileInput) fileInput.disabled = !hasArticle;
    if (labelInput) labelInput.disabled = !hasArticle;

    const list = Array.isArray(plans) ? plans : [];
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="text-muted">Aucun plan.</td></tr>';
      return;
    }

    tbody.innerHTML = list.map((plan) => {
      const url = resolveMediaUrl(plan.scope || 'article-plan', plan.filename);
      const name = plan.label || plan.originalName || plan.filename;
      const link = url
        ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(name) + '</a>'
        : esc(name);
      return '<tr>' +
        '<td>' + link + '</td>' +
        '<td>' + esc(String(plan.format || '').toUpperCase()) + '</td>' +
        '<td>' + esc(formatSize(plan.sizeBytes)) + '</td>' +
        '<td>' + esc(plan.uploadedAt ? new Date(plan.uploadedAt).toLocaleDateString('fr-FR') : '—') + '</td>' +
        '<td><button type="button" class="btn btn-outline-danger btn-sm" data-gderpi-plan-del="' + esc(plan.id) + '">Retirer</button></td>' +
        '</tr>';
    }).join('');
  }

  async function uploadPlan() {
    if (!articleId) {
      global.GderpiStatus.showStatus('Enregistrez d\'abord l\'article.', 'warning');
      return;
    }
    const fileInput = document.getElementById('gderpi-article-plan-file');
    const file = fileInput?.files?.[0];
    if (!file) {
      global.GderpiStatus.showStatus('Choisissez un fichier PDF, DWG ou DXF.', 'warning');
      return;
    }
    const body = new FormData();
    body.append('file', file);
    const label = document.getElementById('gderpi-article-plan-label')?.value?.trim() || '';
    if (label) body.append('label', label);
    const res = await global.GderpiApi.apiCall('/articles/' + encodeURIComponent(articleId) + '/plans', {
      method: 'POST',
      body,
      loadingMessage: 'Envoi du plan…'
    });
    if (fileInput) fileInput.value = '';
    const labelInput = document.getElementById('gderpi-article-plan-label');
    if (labelInput) labelInput.value = '';
    render(res.data?.article?.plans || res.data?.plans || []);
    global.GderpiStatus.showStatus('Plan ajouté. Il sera joint aux demandes envoyées au fournisseur.', 'success');
  }

  async function removePlan(planId) {
    if (!articleId || !planId) return;
    if (!confirm('Retirer ce plan de l\'article ?')) return;
    const res = await global.GderpiApi.apiCall(
      '/articles/' + encodeURIComponent(articleId) + '/plans/' + encodeURIComponent(planId),
      { method: 'DELETE' }
    );
    render(res.data?.plans || []);
    global.GderpiStatus.showStatus('Plan retiré.', 'success');
  }

  function sync(id, plans) {
    articleId = String(id || '').trim();
    render(plans);
  }

  function bindArticlePlans() {
    if (bound) return;
    bound = true;
    document.getElementById('gderpi-article-plan-upload')?.addEventListener('click', () => {
      uploadPlan().catch((err) => {
        global.GderpiStatus.showStatus(err.message || 'Erreur upload plan', 'danger');
      });
    });
    document.getElementById('gderpi-article-plans-tbody')?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-gderpi-plan-del]');
      if (!btn) return;
      removePlan(btn.getAttribute('data-gderpi-plan-del')).catch((err) => {
        global.GderpiStatus.showStatus(err.message || 'Erreur suppression plan', 'danger');
      });
    });
    document.querySelector('[data-gderpi-article-panel="plans"]')?.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      ev.stopPropagation();
    });
  }

  global.GderpiArticlePlans = { bindArticlePlans, sync };
})(window);
