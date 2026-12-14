/**
 * Marque une facture client comme payée ou non payée.
 * Un passage à « payée » enregistre le solde restant comme règlement.
 * Un passage à « non payée » efface les règlements enregistrés.
 */

const fetchCommandeClientEntry = require('./fetchCommandeClientEntry');
const resolveFactureById = require('../facturation/resolveFactureById');
const resolveCommandeFactures = require('../facturation/resolveCommandeFactures');
const computeFactureSettlement = require('../facturation/computeFactureSettlement');
const { normalizePaiement, normalizePaiements } = require('../facturation/normalizePaiement');
const persistCommandeFactures = require('../facturation/persistCommandeFactures');

async function setFacturePayee(db, entrepriseId, commandeClientId, payee, factureId = null) {
  const commande = await fetchCommandeClientEntry(db, entrepriseId, commandeClientId);
  if (!commande) throw new Error('Commande client introuvable');

  const factures = resolveCommandeFactures(commande);
  if (!factures.length) throw new Error('Aucune facture émise pour cette commande');

  const target = resolveFactureById(commande, factureId);
  if (!target) throw new Error('Facture introuvable');

  const isPayee = payee === true || payee === 'true' || payee === 1 || payee === '1';
  const now = new Date();
  const targetId = String(target.id);

  const updatedFactures = factures.map((f) => {
    if (String(f.id) !== targetId) return f;
    if (!isPayee) {
      return { ...f, paiements: [], payee: false, payeeAt: null };
    }
    const settlement = computeFactureSettlement(f);
    let paiements = normalizePaiements(f.paiements);
    if (settlement.resteAPayerTtc > 0.009) {
      const solde = normalizePaiement({
        montantTtc: settlement.resteAPayerTtc,
        mode: 'virement',
        note: 'Solde',
        date: now
      });
      if (solde) paiements = [...paiements, solde];
    }
    return {
      ...f,
      paiements,
      payee: true,
      payeeAt: f.payeeAt || now
    };
  });

  return persistCommandeFactures(db, entrepriseId, commande, updatedFactures, {
    action: isPayee ? 'facture_payee' : 'facture_non_payee',
    date: now,
    factureNumero: target.numero,
    factureId: targetId,
    allPaid: updatedFactures.every((f) => f.payee)
  });
}

module.exports = setFacturePayee;
