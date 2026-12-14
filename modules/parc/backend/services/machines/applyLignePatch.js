/**
 * FICHIER : modules/parc/backend/services/machines/applyLignePatch.js
 * RÔLE : Met à jour référence, libellé, quantité et remarque d'une ligne.
 *
 * ENTRÉES : ligne, patch
 * SORTIES : ligne
 *
 * DÉPEND DE : —
 * NE PAS : changer articleId
 *
 * APPELÉ PAR : updateMachineLigne.js
 */

function applyLignePatch(line, patch) {
  const source = patch && typeof patch === 'object' ? patch : {};
  const next = { ...line };
  if (source.reference != null) next.reference = String(source.reference).trim();
  if (source.libelle != null) next.libelle = String(source.libelle).trim();
  if (source.remarque != null) next.remarque = String(source.remarque).trim();
  if (source.quantite != null && source.quantite !== '') {
    const quantite = Number(source.quantite);
    if (!Number.isFinite(quantite) || quantite < 0) throw new Error('Quantité invalide');
    next.quantite = Math.round(quantite * 1000) / 1000;
  }
  if (!next.reference && !next.libelle) throw new Error('Référence ou libellé requis');
  return next;
}

module.exports = applyLignePatch;
