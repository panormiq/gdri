/**
 * FICHIER : modules/gderpi/backend/services/facturation/deleteFacturePaiement.js
 * RÔLE : Retire un règlement enregistré sur une facture client.
 */

const fetchCommandeClientEntry = require('../commande-client/fetchCommandeClientEntry');
const resolveFactureById = require('./resolveFactureById');
const resolveCommandeFactures = require('./resolveCommandeFactures');
const computeFactureSettlement = require('./computeFactureSettlement');
const { normalizePaiements } = require('./normalizePaiement');
const persistCommandeFactures = require('./persistCommandeFactures');

async function deleteFacturePaiement(db, entrepriseId, commandeClientId, factureId, paiementId) {
  const commande = await fetchCommandeClientEntry(db, entrepriseId, commandeClientId);
  if (!commande) throw new Error('Commande client introuvable');

  const factures = resolveCommandeFactures(commande);
  const target = resolveFactureById(commande, factureId);
  if (!target) throw new Error('Facture introuvable');

  const targetId = String(target.id);
  const removeId = String(paiementId || '').trim();
  const existing = normalizePaiements(target.paiements);
  if (!existing.some((p) => p.id === removeId)) throw new Error('Paiement introuvable');

  const now = new Date();
  const updatedFactures = factures.map((f) => {
    if (String(f.id) !== targetId) return f;
    const paiements = existing.filter((p) => p.id !== removeId);
    const next = { ...f, paiements, payee: false };
    const after = computeFactureSettlement(next);
    const isPayee = paiements.length > 0 && after.resteAPayerTtc <= 0.009;
    return {
      ...next,
      payee: isPayee,
      payeeAt: isPayee ? (f.payeeAt || now) : null
    };
  });

  return persistCommandeFactures(db, entrepriseId, commande, updatedFactures, {
    action: 'facture_paiement_supprime',
    date: now,
    factureNumero: target.numero,
    factureId: targetId,
    paiementId: removeId
  });
}

module.exports = deleteFacturePaiement;
