/**
 * FICHIER : modules/parc/backend/services/machines/normalizeLigne.js
 * RÔLE : Normalise une nouvelle ligne de pièce.
 *
 * ENTRÉES : raw
 * SORTIES : ligne
 *
 * DÉPEND DE : crypto
 * NE PAS : persistance, liaison article
 *
 * APPELÉ PAR : addMachineLigne.js
 */

const crypto = require('crypto');

function normalizeLigne(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const reference = String(source.reference || '').trim();
  const libelle = String(source.libelle || '').trim();
  if (!reference && !libelle) throw new Error('Référence ou libellé requis');
  const quantite = Number(source.quantite);
  return {
    ligneId: crypto.randomUUID(),
    articleId: String(source.articleId || '').trim() || null,
    reference,
    libelle: libelle || reference,
    quantite: Number.isFinite(quantite) && quantite >= 0 ? Math.round(quantite * 1000) / 1000 : 1,
    remarque: String(source.remarque || '').trim()
  };
}

module.exports = normalizeLigne;
