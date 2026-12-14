/**
 * FICHIER : modules/gderpi/backend/services/commande-fournisseur/collectCommandeFournisseurPlanAttachments.js
 * RÔLE : Rassemble les plans des articles d'une commande fournisseur pour l'e-mail.
 */

const getArticleById = require('../articles/getArticleById');
const { normalizeArticlePlans } = require('../articles/normalizeArticlePlan');
const resolveGderpiMediaDiskPath = require('../uploads/resolveGderpiMediaDiskPath');

const MAX_FILES = 20;
const MAX_TOTAL_BYTES = 40 * 1024 * 1024;

function attachmentName(plan, reference) {
  const base = String(plan.originalName || plan.filename || 'plan').replace(/[\\/:*?"<>|]/g, '_');
  const ref = String(reference || '').trim().replace(/[\\/:*?"<>|]/g, '_');
  const name = ref ? `${ref}_${base}` : base;
  return name.slice(0, 180);
}

async function collectCommandeFournisseurPlanAttachments(db, entrepriseId, lignes) {
  const rows = Array.isArray(lignes) ? lignes : [];
  const articleIds = [];
  const refByArticle = new Map();
  rows.forEach((line) => {
    const articleId = String(line?.articleId || '').trim();
    if (!articleId || refByArticle.has(articleId)) return;
    refByArticle.set(articleId, line.reference || line.referenceFournisseur || '');
    articleIds.push(articleId);
  });

  const attachments = [];
  const labels = [];
  const seen = new Set();
  let totalBytes = 0;

  for (const articleId of articleIds) {
    const article = await getArticleById(db, entrepriseId, articleId);
    const plans = normalizeArticlePlans(article?.plans);
    plans.forEach((plan) => {
      const key = plan.scope + '/' + plan.filename;
      if (seen.has(key)) return;
      seen.add(key);
      let diskPath = '';
      try {
        diskPath = resolveGderpiMediaDiskPath(entrepriseId, plan.scope, plan.filename);
      } catch (_) {
        return;
      }
      const filename = attachmentName(plan, refByArticle.get(articleId) || article?.reference);
      attachments.push({
        filename,
        path: diskPath,
        contentType: plan.mimeType || undefined
      });
      labels.push(filename);
      totalBytes += Number(plan.sizeBytes) || 0;
    });
  }

  if (attachments.length > MAX_FILES || totalBytes > MAX_TOTAL_BYTES) {
    throw new Error(
      'Plans trop volumineux pour l\'e-mail (' + MAX_FILES + ' fichiers ou ' +
      Math.round(MAX_TOTAL_BYTES / (1024 * 1024)) + ' Mo max).'
    );
  }

  return { attachments, labels, totalBytes };
}

module.exports = collectCommandeFournisseurPlanAttachments;
module.exports.attachmentName = attachmentName;
module.exports.MAX_FILES = MAX_FILES;
