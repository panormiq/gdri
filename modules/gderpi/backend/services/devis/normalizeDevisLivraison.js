/**
 * FICHIER : modules/gderpi/backend/services/devis/normalizeDevisLivraison.js
 * RÔLE : Expose la ventilation livraison / marge du devis côté serveur.
 *
 * ENTRÉES : champs livraison d'un devis
 * SORTIES : prix normalisés, frais de port affichés (0 si livraison client ventilée)
 *
 * DÉPEND DE : devisLivraisonMarge.js
 * NE PAS : persistance, HTML
 *
 * APPELÉ PAR : normalizeDevis.js, createDevis.js, updateDevis.js, renderDevisHtml.js
 */

module.exports = require('../../../frontend/assets/js/devis/devisLivraisonMarge');
