/**
 * FICHIER : modules/gderpi/backend/services/articles/normalizeArticlePlan.js
 * RÔLE : Normalise un plan (PDF, DWG, DXF) rattaché à un article.
 */

const crypto = require('crypto');

const PLAN_FORMATS = new Set(['pdf', 'dwg', 'dxf']);

function formatFromName(name) {
  const ext = String(name || '').toLowerCase().split('.').pop();
  return PLAN_FORMATS.has(ext) ? ext : '';
}

function normalizeArticlePlan(raw) {
  const d = raw && typeof raw === 'object' ? raw : {};
  const originalName = String(d.originalName || d.label || '').trim();
  const format = PLAN_FORMATS.has(String(d.format || '').toLowerCase())
    ? String(d.format).toLowerCase()
    : formatFromName(originalName || d.filename);
  if (!format) return null;

  const uploadedAt = d.uploadedAt instanceof Date
    ? d.uploadedAt.toISOString()
    : (d.uploadedAt || null);

  return {
    id: String(d.id || '').trim() || crypto.randomUUID(),
    label: String(d.label || originalName || '').trim(),
    format,
    scope: 'article-plan',
    filename: String(d.filename || '').trim(),
    originalName,
    mimeType: String(d.mimeType || '').trim(),
    sizeBytes: Number.isFinite(Number(d.sizeBytes)) ? Math.max(0, Number(d.sizeBytes)) : 0,
    uploadedAt
  };
}

function normalizeArticlePlans(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list.map(normalizeArticlePlan).filter((plan) => plan && plan.filename);
}

module.exports = { normalizeArticlePlan, normalizeArticlePlans, PLAN_FORMATS };
