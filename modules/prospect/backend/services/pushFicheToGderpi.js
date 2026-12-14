/**
 * FICHIER : modules/prospect/backend/services/pushFicheToGderpi.js
 * RÔLE : Crée ou retrouve le client ou le fournisseur GDERPI d'une fiche Prospect.
 */

const path = require('path');
const { toTierPayload } = require('./ficheFromEntreprise');

async function findTier(db, entrepriseId, fiche) {
  if (!fiche.siret) return null;
  const fournisseur = fiche.role === 'fournisseur';
  const col = db.collection(fournisseur ? 'gderpi_fournisseurs' : 'gderpi_clients');
  const doc = await col.findOne({
    entrepriseId: String(entrepriseId),
    siret: fiche.siret
  });
  if (!doc) return null;
  return {
    gderpiId: String(doc.fournisseurId || doc.clientId || ''),
    annuaireOrganisationId: doc.annuaireOrganisationId ? String(doc.annuaireOrganisationId) : ''
  };
}

async function pushFicheToGderpi(db, entrepriseId, fiche) {
  try {
    const createClient = require(path.join(__dirname, '../../../gderpi/backend/services/clients/createClient'));
    const createFournisseur = require(path.join(__dirname, '../../../gderpi/backend/services/fournisseurs/createFournisseur'));
    const existing = await findTier(db, entrepriseId, fiche);
    if (existing && existing.gderpiId) {
      return { ok: true, created: false, ...existing, message: '' };
    }
    const payload = toTierPayload(fiche);
    const entry = fiche.role === 'fournisseur'
      ? await createFournisseur(db, entrepriseId, payload)
      : await createClient(db, entrepriseId, payload);
    return {
      ok: true,
      created: true,
      gderpiId: String(entry.fournisseurId || entry.clientId || entry.id || ''),
      annuaireOrganisationId: entry.annuaireOrganisationId ? String(entry.annuaireOrganisationId) : '',
      message: ''
    };
  } catch (error) {
    return {
      ok: false,
      created: false,
      gderpiId: '',
      annuaireOrganisationId: '',
      message: error.message || 'GDERPI n\'a pas pu enregistrer cette fiche.'
    };
  }
}

module.exports = { pushFicheToGderpi, findTier };
