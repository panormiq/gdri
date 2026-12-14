/**
 * FICHIER : modules/parc/backend/services/machines/orderMachineLines.js
 * RÔLE : Crée un devis GDERPI brouillon avec les pièces sélectionnées.
 */

const path = require('path');
const getMachineById = require('./getMachineById');
const getMachineDoc = require('./getMachineDoc');
const appendJournal = require('./appendJournal');
const listGderpiBoutiques = require('../integrations/listGderpiBoutiques');
const createDevis = require(path.join(
  __dirname,
  '../../../../gderpi/backend/services/devis/createDevis'
));

const COLLECTION = 'parc_machines';

async function orderMachineLines(db, entrepriseId, machineId, data) {
  const machine = await getMachineById(db, entrepriseId, machineId);
  if (!machine) throw new Error('Machine introuvable');
  const wanted = new Set((Array.isArray(data?.ligneIds) ? data.ligneIds : []).map((id) => String(id)));
  const chosen = (machine.lignes || []).filter((line) => wanted.has(String(line.ligneId)));
  if (!chosen.length) throw new Error('Sélectionnez au moins une pièce');

  let boutiqueId = String(data?.boutiqueId || '').trim();
  if (!boutiqueId) {
    const boutiques = await listGderpiBoutiques(db, entrepriseId);
    if (boutiques.length === 1) boutiqueId = boutiques[0].boutiqueId;
    else if (!boutiques.length) throw new Error('Aucune boutique GDERPI active');
  }
  if (!boutiqueId) throw new Error('Choisissez une boutique GDERPI');

  const lignes = chosen.map((line) => ({
    articleId: line.articleId || null,
    reference: line.reference || line.article?.reference || '',
    libelle: line.libelle || line.article?.libelle || '',
    quantite: line.quantite > 0 ? line.quantite : 1,
    prixHt: line.article && Number.isFinite(Number(line.article.prixHt)) ? Number(line.article.prixHt) : 0,
    unite: 'piece',
    tauxTva: 20
  })).filter((line) => line.libelle);
  if (!lignes.length) throw new Error('Les pièces sélectionnées n\'ont pas de libellé');

  const serie = machine.numeroSerie ? ' n° ' + machine.numeroSerie : '';
  const devis = await createDevis(db, entrepriseId, {
    boutiqueId,
    clientId: machine.clientId,
    objet: 'Pièces ' + (machine.nom || 'machine') + serie,
    notes: 'Préparé depuis le parc, machine ' + (machine.nom || machine.machineId) + '.',
    lignes
  });

  const doc = await getMachineDoc(db, entrepriseId, machine.machineId);
  const now = new Date();
  await db.collection(COLLECTION).updateOne(
    { entrepriseId: String(entrepriseId), machineId: machine.machineId },
    {
      $set: {
        journal: appendJournal(doc?.journal, {
          at: now,
          type: 'order',
          message: 'Devis ' + (devis.numero || '') + ' — ' + lignes.length + ' pièce(s)'
        }),
        updatedAt: now
      }
    }
  );

  return {
    devisId: devis.devisId,
    numero: devis.numero || '',
    machine: await getMachineById(db, entrepriseId, machine.machineId)
  };
}

module.exports = orderMachineLines;
