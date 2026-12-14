/**
 * FICHIER : modules/gderpi/backend/services/facturation/normalizePaiement.js
 * RÔLE : Normalise un règlement partiel enregistré sur une facture client.
 */

const crypto = require('crypto');

const PAIEMENT_MODES = new Set(['virement', 'cheque', 'carte', 'especes', 'prelevement', 'autre']);

function normalizePaiement(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const montant = Number(p.montantTtc ?? p.montant);
  if (!Number.isFinite(montant) || montant <= 0) return null;

  const modeRaw = String(p.mode || 'virement').trim().toLowerCase();
  let date = p.date ? new Date(p.date) : new Date();
  if (Number.isNaN(date.getTime())) date = new Date();

  return {
    id: String(p.id || '').trim() || crypto.randomUUID(),
    date,
    montantTtc: Math.round(montant * 100) / 100,
    mode: PAIEMENT_MODES.has(modeRaw) ? modeRaw : 'autre',
    reference: String(p.reference || '').trim(),
    note: String(p.note || '').trim()
  };
}

function normalizePaiements(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list.map(normalizePaiement).filter(Boolean);
}

module.exports = { normalizePaiement, normalizePaiements, PAIEMENT_MODES };
