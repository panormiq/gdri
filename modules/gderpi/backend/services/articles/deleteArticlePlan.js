/**
 * FICHIER : modules/gderpi/backend/services/articles/deleteArticlePlan.js
 * RÔLE : Retire un plan d'un article et supprime le fichier.
 */

const getArticleById = require('./getArticleById');
const { normalizeArticlePlans } = require('./normalizeArticlePlan');
const deleteGderpiDocumentFile = require('../uploads/deleteGderpiDocumentFile');

const COLLECTION = 'gderpi_articles';

async function deleteArticlePlan(db, entrepriseId, articleId, planId) {
  const id = String(articleId || '').trim();
  const targetId = String(planId || '').trim();
  if (!id || !targetId) throw new Error('Identifiants requis');

  const col = db.collection(COLLECTION);
  const existing = await col.findOne({ entrepriseId: String(entrepriseId), articleId: id });
  if (!existing) throw new Error('Article introuvable');

  const plans = normalizeArticlePlans(existing.plans);
  const target = plans.find((plan) => plan.id === targetId);
  if (!target) throw new Error('Plan introuvable');

  deleteGderpiDocumentFile(entrepriseId, target.scope, target.filename);

  const now = new Date();
  await col.updateOne(
    { entrepriseId: String(entrepriseId), articleId: id },
    { $set: { plans: plans.filter((plan) => plan.id !== targetId), updatedAt: now } }
  );

  return getArticleById(db, entrepriseId, id);
}

module.exports = deleteArticlePlan;
