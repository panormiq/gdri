/**
 * FICHIER : modules/gderpi/backend/services/facturation/persistCommandeFactures.js
 * RÔLE : Enregistre le tableau de factures et le flag de paiement de la dernière facture.
 */

const fetchCommandeClientEntry = require('../commande-client/fetchCommandeClientEntry');

const COLLECTION = 'gderpi_commandes_client';

async function persistCommandeFactures(db, entrepriseId, commande, updatedFactures, historiqueEntry) {
  const last = updatedFactures[updatedFactures.length - 1] || null;
  const targetId = historiqueEntry?.factureId ? String(historiqueEntry.factureId) : '';
  const touchesLast = last && targetId && String(last.id) === targetId;
  const now = new Date();

  await db.collection(COLLECTION).updateOne(
    { entrepriseId: String(entrepriseId), commandeClientId: String(commande.commandeClientId || commande.id).trim() },
    {
      $set: {
        factures: updatedFactures,
        facturePayee: touchesLast ? last.payee === true : commande.facturePayee === true,
        facturePayeeAt: touchesLast ? (last.payeeAt || null) : (commande.facturePayeeAt || null),
        updatedAt: now
      },
      $push: { historique: historiqueEntry }
    }
  );

  return fetchCommandeClientEntry(db, entrepriseId, commande.commandeClientId || commande.id);
}

module.exports = persistCommandeFactures;
