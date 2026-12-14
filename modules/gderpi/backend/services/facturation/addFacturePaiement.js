/**
 * FICHIER : modules/gderpi/backend/services/facturation/addFacturePaiement.js
 * RÔLE : Enregistre un règlement (acompte ou solde) sur une facture client.
 */

const fetchCommandeClientEntry = require('../commande-client/fetchCommandeClientEntry');
const resolveFactureById = require('./resolveFactureById');
const resolveCommandeFactures = require('./resolveCommandeFactures');
const computeFactureSettlement = require('./computeFactureSettlement');
const { normalizePaiement, normalizePaiements } = require('./normalizePaiement');
const persistCommandeFactures = require('./persistCommandeFactures');

async function addFacturePaiement(db, entrepriseId, commandeClientId, factureId, payload = {}) {
  const commande = await fetchCommandeClientEntry(db, entrepriseId, commandeClientId);
  if (!commande) throw new Error('Commande client introuvable');

  const factures = resolveCommandeFactures(commande);
  if (!factures.length) throw new Error('Aucune facture émise pour cette commande');

  const target = resolveFactureById(commande, factureId);
  if (!target) throw new Error('Facture introuvable');

  const paiement = normalizePaiement(payload);
  if (!paiement) throw new Error('Montant de paiement invalide');

  const before = computeFactureSettlement(target);
  if (before.resteAPayerTtc <= 0.009) {
    throw new Error('Cette facture est déjà soldée');
  }
  if (paiement.montantTtc - before.resteAPayerTtc > 0.009) {
    throw new Error('Le montant dépasse le reste à payer (' + before.resteAPayerTtc.toFixed(2) + ' €)');
  }

  const targetId = String(target.id);
  const now = new Date();
  const updatedFactures = factures.map((f) => {
    if (String(f.id) !== targetId) return f;
    const paiements = [...normalizePaiements(f.paiements), paiement];
    const next = { ...f, paiements, payee: false };
    const after = computeFactureSettlement(next);
    const isPayee = after.resteAPayerTtc <= 0.009;
    return {
      ...next,
      payee: isPayee,
      payeeAt: isPayee ? now : null
    };
  });

  return persistCommandeFactures(db, entrepriseId, commande, updatedFactures, {
    action: 'facture_paiement',
    date: now,
    factureNumero: target.numero,
    factureId: targetId,
    paiementId: paiement.id,
    montantTtc: paiement.montantTtc,
    mode: paiement.mode
  });
}

module.exports = addFacturePaiement;
