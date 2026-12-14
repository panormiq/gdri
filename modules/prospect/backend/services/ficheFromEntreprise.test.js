const assert = require('assert');
const { ficheFromEntreprise, extraContact, toTierPayload } = require('./ficheFromEntreprise');
const { contactSearches } = require('./contactSearch');

const built = ficheFromEntreprise({
  nom: 'BOULANGERIE DU NIL',
  siren: '812809234',
  siret: '81280923400030',
  adresse: '8 RUE PAUL BERT 75011 PARIS',
  code_postal: '75011',
  ville: 'PARIS',
  activite: 'Boulangerie',
  personnes: [{ prenom: 'ALEXANDRE', nom: 'DROUARD', fonction: 'Gérant' }],
  prospection_commerciale: true,
  fiche_url: 'https://annuaire-entreprises.data.gouv.fr/entreprise/812809234'
}, 'client');

assert.equal(built.value.role, 'client');
assert.equal(built.value.raisonSociale, 'BOULANGERIE DU NIL');
assert.equal(built.value.contacts[0].nom, 'DROUARD');
assert.equal(built.value.contacts[0].service, 'Direction');
assert.equal(built.value.contacts[0].principal, true);

const fournisseur = ficheFromEntreprise(built.value, 'fournisseur');
assert.equal(fournisseur.value.role, 'fournisseur');
assert.equal(fournisseur.value.siren, '812809234');

assert.ok(ficheFromEntreprise({ nom: 'X' }, 'client').error);
assert.equal(ficheFromEntreprise({ nom: 'X', siren: '812809234' }).value.role, '');

const contact = extraContact({ prenom: 'Lina', nom: 'Martin', telephone: '0612345678', service: 'rh' });
assert.equal(contact.value.service, 'RH');
assert.equal(contact.value.telephone, '0612345678');
assert.ok(extraContact({}).error);
assert.ok(extraContact({ email: 'pas-un-mail' }).error);

const payload = toTierPayload({ ...built.value, prospectionCommerciale: false });
assert.equal(payload.pays, 'France');
assert.equal(payload.raisonSociale, 'BOULANGERIE DU NIL');
assert.ok(payload.notes.includes('Opposition'));

const links = contactSearches({ raisonSociale: 'BOULANGERIE DU NIL', ville: 'PARIS' });
assert.equal(links.length, 3);
assert.equal(links[1].id, 'rh');
assert.ok(links[0].google.startsWith('https://www.google.com/search?q='));
assert.ok(links[2].linkedin.startsWith('https://www.linkedin.com/search/results/people/?keywords='));
const googleRh = decodeURIComponent(links[1].google.split('q=')[1]);
assert.ok(googleRh.includes('PARIS'));
assert.ok(googleRh.includes('linkedin'));
assert.ok(googleRh.includes('email'));
assert.ok(googleRh.includes('téléphone'));
assert.ok(!links[0].google.includes(' '));

console.log('prospect ficheFromEntreprise + contactSearch OK');
