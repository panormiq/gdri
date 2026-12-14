/**
 * FICHIER : modules/prospect/backend/services/searchChaine.js
 * RÔLE : Charge devis, commandes, échanges et DocHub, puis reconstitue la chaîne.
 */

const { assembleChaine } = require('./chainePieces');
const { readSentMails } = require('./etiquettes');

async function readRows(db, name, filter) {
  try {
    const found = db.collection(name).find(filter || {});
    const limited = found && typeof found.limit === 'function' ? found.limit(400) : found;
    if (!limited || typeof limited.toArray !== 'function') return [];
    return (await limited.toArray()) || [];
  } catch (error) {
    return [];
  }
}

function hubConfig() {
  try {
    return require('../../../doc-hub/backend/config.json');
  } catch (error) {
    return {};
  }
}

function partyLabel(row) {
  const company = String(row && (row.raisonSociale || row.displayName) || '').trim();
  const person = [row && row.prenom, row && row.nom].filter(Boolean).join(' ').trim();
  return company || person || String(row && row.email || '').trim();
}

function stampNames(rows, names, idKey, field) {
  (rows || []).forEach(function (row) {
    if (!row || row[field]) return;
    const name = names[String(row[idKey] || '')];
    if (name) row[field] = name;
  });
}

async function searchChaine(db, entrepriseId, query) {
  const id = String(entrepriseId);
  const config = hubConfig();
  const [devis, commandes, fournisseurs, clients, tiers, envois, projects, documents, mails] = await Promise.all([
    readRows(db, 'gderpi_devis', { entrepriseId: id }),
    readRows(db, 'gderpi_commandes_client', { entrepriseId: id }),
    readRows(db, 'gderpi_commandes_fournisseur', { entrepriseId: id }),
    readRows(db, 'gderpi_clients', { entrepriseId: id }),
    readRows(db, 'gderpi_fournisseurs', { entrepriseId: id }),
    readRows(db, 'relation_envois', { entrepriseId: id }),
    readRows(db, 'doc_hub_projects', {}),
    readRows(db, 'doc_hub_documents', {}),
    readSentMails(id)
  ]);
  const clientNames = {};
  (clients || []).forEach(function (row) {
    const name = partyLabel(row);
    const key = String(row.clientId || row.id || '');
    if (key && name) clientNames[key] = name;
  });
  const fournisseurNames = {};
  (tiers || []).forEach(function (row) {
    const name = partyLabel(row);
    const key = String(row.fournisseurId || row.id || '');
    if (key && name) fournisseurNames[key] = name;
  });
  stampNames(devis, clientNames, 'clientId', 'clientNom');
  stampNames(commandes, clientNames, 'clientId', 'clientNom');
  stampNames(fournisseurs, fournisseurNames, 'fournisseurId', 'fournisseurNom');
  return assembleChaine(query, {
    devis: devis,
    commandes: commandes,
    fournisseurs: fournisseurs,
    envois: envois,
    mails: mails,
    projects: projects,
    documents: documents,
    slotAudiences: config.slotAudiences || {},
    audiences: config.audiences || []
  });
}

module.exports = { searchChaine };
