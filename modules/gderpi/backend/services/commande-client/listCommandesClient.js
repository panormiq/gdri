/**

 * FICHIER : modules/gderpi/backend/services/commande-client/listCommandesClient.js

 * RÔLE : Liste les commandes client avec filtres.

 */



const ensureCommandeClientIndexes = require('./ensureCommandeClientIndexes');

const toCommandeClientEntry = require('./toCommandeClientEntry');

const flattenFacturesForList = require('../facturation/flattenFacturesForList');

const { summarizeCommandesFournisseurByClient } = require('../commande-fournisseur/summarizeCommandesFournisseurByClient');
const applyReceptionFournisseurSideEffects = require('./applyReceptionFournisseurSideEffects');
const commandeNeedsDevSuiviRepair = require('./commandeNeedsDevSuiviRepair');
const repairCommandeClientDevSuivi = require('./repairCommandeClientDevSuivi');
const maybeMarkCommandeLivree = require('../workflow/maybeMarkCommandeLivree');
const maybeRemapAchatsToPrestation = require('./maybeRemapAchatsToPrestation');

const COLLECTION = 'gderpi_commandes_client';
const REPAIR_STATUTS = new Set(['achats_en_cours', 'attente_livraison_frs']);



async function listCommandesClient(db, entrepriseId, opts = {}) {

  await ensureCommandeClientIndexes(db);

  const col = db.collection(COLLECTION);

  const query = { entrepriseId: String(entrepriseId) };

  if (opts.boutiqueId) query.boutiqueId = String(opts.boutiqueId).trim();

  if (opts.statut) {

    const s = String(opts.statut).trim().toLowerCase();

    const legacyGroups = {

      confirmee: ['validee_gdri', 'confirmee'],

      en_cours: ['validee_gdri', 'en_cours', 'achats_en_cours', 'attente_livraison_frs', 'a_livrer']

    };

    if (legacyGroups[s]) query.statut = { $in: legacyGroups[s] };

    else query.statut = s;

  }

  if (opts.facturation === true) {

    query.$or = [

      { 'factures.0': { $exists: true } },

      { factureNumero: { $exists: true, $nin: [null, ''] } }

    ];

  } else if (opts.aFacturer === true) {

    query.statut = { $in: ['livree', 'a_facturer', 'facturee_partiellement', 'a_livrer'] };

  } else if (opts.actives === true) {

    query.statut = { $nin: ['facturee', 'annulee'] };

  } else if (opts.execution === true) {

    query.statut = {
      $in: [
        'prestation_en_cours',
        'achats_en_cours',
        'attente_livraison_frs',
        'a_livrer',
        'livree',
        'a_facturer',
        'facturee_partiellement'
      ]
    };

  } else if (opts.postFacturation === true) {

    query.statut = { $in: ['facturee', 'facturee_partiellement'] };

  }

  const docs = await col.find(query).sort({ updatedAt: -1 }).toArray();

  const cfSummaryByClient = await summarizeCommandesFournisseurByClient(
    db,
    entrepriseId,
    docs.map((d) => d.commandeClientId || d.id)
  );

  const repairedIds = [];
  for (const d of docs) {
    const id = String(d.commandeClientId || d.id || '').trim();
    const cfSummary = cfSummaryByClient.get(id);
    let touched = false;
    if (commandeNeedsDevSuiviRepair(d)) {
      await repairCommandeClientDevSuivi(db, entrepriseId, id);
      touched = true;
    }
    if (String(d.statut) === 'achats_en_cours') {
      await maybeRemapAchatsToPrestation(db, entrepriseId, id);
      touched = true;
    }
    if (touched) {
      await maybeMarkCommandeLivree(db, entrepriseId, id);
    }
    if (REPAIR_STATUTS.has(String(d.statut)) && Number(cfSummary?.commandesFournisseurCount) > 0) {
      await applyReceptionFournisseurSideEffects(db, entrepriseId, id);
      touched = true;
    }
    if (touched) repairedIds.push(id);
  }

  if (repairedIds.length) {
    const refreshed = await col.find({
      entrepriseId: String(entrepriseId),
      commandeClientId: { $in: repairedIds }
    }).toArray();
    const byId = new Map(refreshed.map((d) => [String(d.commandeClientId || d.id), d]));
    for (let i = 0; i < docs.length; i += 1) {
      const id = String(docs[i].commandeClientId || docs[i].id || '').trim();
      if (byId.has(id)) docs[i] = byId.get(id);
    }
  }

  let entries = docs.map((d) => {
    const id = String(d.commandeClientId || d.id || '').trim();
    const cfSummary = cfSummaryByClient.get(id) || {
      commandesFournisseurCount: 0,
      commandesFournisseurBrouillonCount: 0
    };
    return toCommandeClientEntry(d, cfSummary);
  }).filter(Boolean);



  if (opts.facturation === true) {

    entries = entries.flatMap((c) => flattenFacturesForList(c));

    entries.sort((a, b) => {
      const cmdA = String(a.commandeClientId || a.id || '');
      const cmdB = String(b.commandeClientId || b.id || '');
      if (cmdA !== cmdB) {
        const da = a.factureDate ? new Date(a.factureDate).getTime() : 0;
        const db = b.factureDate ? new Date(b.factureDate).getTime() : 0;
        return db - da;
      }
      return (Number(a.factureIndex) || 0) - (Number(b.factureIndex) || 0);
    });

  }



  if (opts.facturation === true && opts.payee === '1') {

    entries = entries.filter((c) => c.facturePayee === true || c.soldeeParAvoir === true);

  } else if (opts.facturation === true && opts.payee === '0') {

    entries = entries.filter((c) => !c.facturePayee && !c.soldeeParAvoir && c.statutPaiement !== 'partiellement_payee' && (Number(c.resteAPayerTtc != null ? c.resteAPayerTtc : c.resteDuTtc) || 0) > 0.0001);

  } else if (opts.facturation === true && opts.payee === 'partiel') {

    entries = entries.filter((c) => c.statutPaiement === 'partiellement_payee');

  }

  const q = String(opts.search || '').trim().toLowerCase();

  if (q) {

    entries = entries.filter((c) => {

      const hay = [c.numero, c.objet, c.factureNumero, c.clientId, c.documentClient, c.referenceClient, c.devisNumero, c.contactNom, c.contactTelephone, c.contactEmail].join(' ').toLowerCase();

      return hay.includes(q);

    });

  }

  return entries;

}



module.exports = listCommandesClient;

