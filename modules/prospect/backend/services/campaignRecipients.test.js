/**
 * FICHIER : modules/prospect/backend/services/campaignRecipients.test.js
 * RÔLE : La campagne voit les e-mails des clients, y compris ceux de l'annuaire.
 */

const assert = require('assert');
const { mergeRecipients } = require('./campaignRecipients');

const fiches = [{
  ficheId: 'fiche-prospect',
  role: '',
  raisonSociale: 'Atelier Nord',
  contacts: [{ contactId: 'c1', prenom: 'Luc', nom: 'Martin', email: 'luc@nord.fr' }]
}];

const clients = [{
  clientId: 'cli-1',
  raisonSociale: 'Boulangerie Dupont',
  annuaireOrganisationId: 'org-1',
  siret: '12345678900011',
  email: 'contact@dupont.fr'
}];

const orgs = [{
  organisationId: 'org-1',
  gderpiClientId: 'cli-1',
  raisonSociale: 'Boulangerie Dupont',
  email: 'contact@dupont.fr'
}];

const annuaire = [{
  organisationId: 'org-1',
  prenom: 'Marie',
  nom: 'Dupont',
  email: 'marie@dupont.fr',
  telephone: '06 11 22 33 44',
  fonction: 'Achats'
}, {
  organisationId: 'org-1',
  prenom: 'Paul',
  nom: 'Le Gall',
  email: '',
  telephone: '02 99 00 11 22'
}];

const rows = mergeRecipients(fiches, clients, orgs, annuaire);
const marie = rows.find(function (row) { return row.email === 'marie@dupont.fr'; });
const societe = rows.find(function (row) { return row.email === 'contact@dupont.fr'; });
const luc = rows.find(function (row) { return row.email === 'luc@nord.fr'; });

assert.ok(marie, 'contact mail du client');
assert.equal(marie.type, 'client');
assert.equal(marie.gderpiClientId, 'cli-1');
assert.equal(marie.prenom, 'Marie');
assert.equal(marie.telephone, '06 11 22 33 44');
const paul = rows.find(function (row) { return row.nom === 'Le Gall'; });
assert.ok(paul, 'contact joignable sans e-mail');
assert.equal(paul.telephone, '02 99 00 11 22');
assert.ok(societe, 'e-mail de la société');
assert.equal(societe.type, 'client');
assert.ok(luc, 'contact d\'une fiche');
assert.equal(luc.type, 'prospect');
assert.equal(rows.filter(function (row) { return row.email === 'marie@dupont.fr'; }).length, 1);

const linked = mergeRecipients([{
  ficheId: 'fiche-client',
  role: 'client',
  gderpiClientId: 'cli-1',
  raisonSociale: 'Boulangerie Dupont',
  contacts: [{ contactId: 'deja', prenom: 'Marie', nom: 'Dupont', email: 'marie@dupont.fr' }]
}], clients, orgs, annuaire);
const kept = linked.find(function (row) { return row.email === 'marie@dupont.fr'; });
assert.equal(kept.contactId, 'deja');
assert.equal(kept.ficheId, 'fiche-client');
assert.equal(kept.telephone, '06 11 22 33 44');

console.log('campaignRecipients OK');
