/**
 * FICHIER : modules/parc/backend/services/integrations/listGderpiBoutiques.js
 * RÔLE : Liste les boutiques GDERPI actives pour préparer une commande.
 */

const path = require('path');
const listBoutiques = require(path.join(
  __dirname,
  '../../../../gderpi/backend/services/boutiques/listBoutiques'
));

async function listGderpiBoutiques(db, entrepriseId) {
  const entries = await listBoutiques(db, entrepriseId, { actifOnly: true });
  return entries.map((boutique) => ({
    boutiqueId: boutique.boutiqueId,
    nom: boutique.nom || boutique.raisonSociale || 'Boutique'
  }));
}

module.exports = listGderpiBoutiques;
