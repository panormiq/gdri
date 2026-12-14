/**
 * FICHIER : modules/prospect/backend/services/directoryFiches.test.js
 * RÔLE : Les clients et fournisseurs GDERPI entrent dans la liste Relation.
 */

const assert = require('assert');
const { publicFiche } = require('./ficheStore');
const { coverOf, linkPatch, buildPartyDoc, mergeRelationList, partiesFromOrganisation } = require('./directoryFiches');

const client = {
  clientId: 'cli-1',
  raisonSociale: 'Boulangerie Dupont',
  siret: '12345678900011',
  ville: 'Rennes',
  codePostal: '35000',
  annuaireOrganisationId: 'org-1'
};

const fournisseur = {
  fournisseurId: 'frs-1',
  raisonSociale: 'Acier Loire',
  siret: '98765432100022',
  ville: 'Nantes'
};

assert.equal(coverOf([], client, 'client'), null);

const prospect = {
  ficheId: 'fiche-prospect',
  role: '',
  siren: '123456789',
  siret: '12345678900011',
  raisonSociale: 'Boulangerie Dupont'
};
assert.equal(coverOf([prospect], client, 'client').ficheId, 'fiche-prospect');
const patch = linkPatch(prospect, client, 'client');
assert.equal(patch.role, 'client');
assert.equal(patch.gderpiClientId, 'cli-1');
assert.equal(patch.annuaireOrganisationId, 'org-1');
assert.equal(linkPatch({
  ...prospect,
  role: 'client',
  gderpiClientId: 'cli-1',
  gderpiId: 'cli-1',
  gderpiRole: 'client',
  annuaireOrganisationId: 'org-1',
  ville: 'Rennes',
  codePostal: '35000'
}, client, 'client'), null);

const asClient = { ficheId: 'fiche-client', role: 'client', siren: '123456789', siret: '12345678900011', gderpiClientId: 'cli-1' };
assert.equal(coverOf([asClient], fournisseur, 'fournisseur'), null);

const built = buildPartyDoc('42', fournisseur, 'fournisseur');
assert.equal(built.role, 'fournisseur');
assert.equal(built.gderpiFournisseurId, 'frs-1');
assert.equal(built.siren, '987654321');
assert.equal(built.ville, 'Nantes');
assert.equal(publicFiche(built).type, 'fournisseur');
assert.equal(publicFiche(built).raisonSociale, 'Acier Loire');

const listed = [publicFiche({
  ficheId: 'fiche-prospect-2',
  role: '',
  siren: '111111111',
  raisonSociale: 'Atelier Nord',
  contacts: [],
  suivis: []
})];
const parties = [publicFiche(buildPartyDoc('42', client, 'client'))];
const merged = mergeRelationList(listed, parties);
assert.equal(merged[0].type, 'client');
assert.equal(merged[0].raisonSociale, 'Boulangerie Dupont');
assert.equal(merged[1].raisonSociale, 'Atelier Nord');
assert.equal(mergeRelationList(parties, parties).length, 1);

const annuaire = partiesFromOrganisation({
  organisationId: 'org-annuaire',
  raisonSociale: 'Menuiserie Bernard',
  roles: ['client'],
  ville: 'Vannes',
  isOwnEntity: false
});
assert.equal(annuaire.length, 1);
assert.equal(annuaire[0].partyRole, 'client');
const annuaireDoc = buildPartyDoc('42', annuaire[0], 'client');
assert.equal(annuaireDoc.role, 'client');
assert.equal(annuaireDoc.gderpiClientId, '');
assert.equal(annuaireDoc.annuaireOrganisationId, 'org-annuaire');
assert.equal(annuaireDoc.ville, 'Vannes');
assert.equal(publicFiche(annuaireDoc).type, 'client');
assert.equal(coverOf([annuaireDoc], annuaire[0], 'client').ficheId, annuaireDoc.ficheId);
assert.equal(partiesFromOrganisation({ organisationId: 'org-moi', roles: ['client'], isOwnEntity: true }).length, 0);
assert.equal(partiesFromOrganisation({
  organisationId: 'org-boutique',
  roles: ['client'],
  gderpiBoutiqueId: 'btq-1'
}).length, 0);

console.log('directoryFiches OK');
