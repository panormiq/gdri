/**
 * FICHIER : modules/gderpi/backend/services/articles/prixVenteFromMarge.js
 * RÔLE : Calcule le prix de vente HT à partir du prix fournisseur et d'une marge sur achat.
 *
 * ENTRÉES : prixAchatHt, margePct (30 = +30 % sur le prix fournisseur)
 * SORTIES : prix arrondi à 2 décimales, ou null si le calcul ne s'applique pas
 *
 * DÉPEND DE : —
 * NE PAS : persistance
 *
 * APPELÉ PAR : normalizeArticle.js
 */

function roundMoney(value) {
  return Math.round(Number(value) * 100) / 100;
}

function normalizeMargePct(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < -100) return null;
  return roundMoney(n);
}

function prixVenteFromMarge(prixAchatHt, margePct) {
  const marge = normalizeMargePct(margePct);
  const achat = Number(prixAchatHt);
  if (marge == null || !Number.isFinite(achat) || achat <= 0) return null;
  return roundMoney(achat * (1 + marge / 100));
}

function margePctFromPrix(prixAchatHt, prixVenteHt) {
  const achat = Number(prixAchatHt);
  const vente = Number(prixVenteHt);
  if (!Number.isFinite(achat) || achat <= 0 || !Number.isFinite(vente) || vente < 0) return null;
  return normalizeMargePct(((vente / achat) - 1) * 100);
}

module.exports = {
  normalizeMargePct,
  prixVenteFromMarge,
  margePctFromPrix
};
