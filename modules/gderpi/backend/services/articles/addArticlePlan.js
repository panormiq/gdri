/**
 * FICHIER : modules/gderpi/backend/services/articles/addArticlePlan.js
 * RÔLE : Ajoute un plan (PDF, DWG, DXF) à un article catalogue.
 */

const crypto = require('crypto');
const getArticleById = require('./getArticleById');
const { normalizeArticlePlan, normalizeArticlePlans } = require('./normalizeArticlePlan');
const { saveGderpiPlanFile } = require('../uploads/saveGderpiPlanFile');

const COLLECTION = 'gderpi_articles';

async function addArticlePlan(db, entrepriseId, articleId, file, meta = {}) {
  const id = String(articleId || '').trim();
  if (!id) throw new Error('Identifiant article requis');
  if (!file) throw new Error('Aucun fichier reçu');

  const col = db.collection(COLLECTION);
  const existing = await col.findOne({ entrepriseId: String(entrepriseId), articleId: id });
  if (!existing) throw new Error('Article introuvable');

  const saved = saveGderpiPlanFile(entrepriseId, file);
  const now = new Date();
  const plan = normalizeArticlePlan({
    id: crypto.randomUUID(),
    label: String(meta.label || saved.originalName || '').trim(),
    format: saved.format,
    scope: saved.scope,
    filename: saved.filename,
    originalName: saved.originalName,
    mimeType: saved.mimeType,
    sizeBytes: saved.sizeBytes,
    uploadedAt: now
  });
  if (!plan) throw new Error('Plan invalide');

  const plans = [...normalizeArticlePlans(existing.plans), plan];
  await col.updateOne(
    { entrepriseId: String(entrepriseId), articleId: id },
    { $set: { plans, updatedAt: now } }
  );

  const article = await getArticleById(db, entrepriseId, id);
  return { article, plan: { ...plan, mediaPath: saved.mediaPath } };
}

module.exports = addArticlePlan;
