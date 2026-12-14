const assert = require('assert');
const { buildCriteria, extractJson, promptFor } = require('./assistSearch');

const fenced = extractJson('Voici\n```json\n{"activite":"boulangerie","departement":"Paris","effectif":"53","resume":"Grandes boulangeries à Paris"}\n```');
assert.equal(fenced.departement, 'Paris');

const built = buildCriteria({
  activite: 'boulangerie',
  departement: 'Paris',
  effectif: '53,99',
  categorie: 'holding',
  etat: 'actives',
  resume: 'Grandes boulangeries à Paris'
});
assert.equal(built.error, undefined);
assert.equal(built.value.criteria.activite, '10.71C');
assert.equal(built.value.criteria.activite_label, 'Boulangerie et boulangerie-pâtisserie');
assert.equal(built.value.criteria.departement, '75');
assert.equal(built.value.criteria.tranche_effectif_salarie, '53');
assert.equal(built.value.criteria.categorie_entreprise, '');
assert.equal(built.value.criteria.etat, 'A');

const region = buildCriteria({ activite: 'menuiserie', region: 'Bretagne' });
assert.equal(region.value.criteria.region, '53');
assert.equal(region.value.criteria.departement, '');
assert.ok(/^\d{2}\.\d{2}[A-Z]$/.test(region.value.criteria.activite));

const kept = buildCriteria({
  q: "Entreprise Agroalimentaire de l'Sarthe",
  activite: '02.40Z',
  effectif: '53',
  departement: '72',
  region: '52',
  categorie: 'GE',
  ca_min: '100000',
  ca_max: '900000',
  resume: 'Tel que renvoyé par le modèle'
}, 'pour entreprise agroalimentaire de la sarthe de plus de 20 salariés');
assert.equal(kept.value.criteria.q, '');
assert.equal(kept.value.criteria.activite, '02.40Z');
assert.equal(kept.value.criteria.departement, '72');
assert.equal(kept.value.criteria.region, '52');
assert.equal(kept.value.criteria.tranche_effectif_salarie, '53');
assert.equal(kept.value.criteria.categorie_entreprise, 'GE');
assert.equal(kept.value.criteria.ca_min, '100000');
assert.equal(kept.value.criteria.ca_max, '900000');
assert.equal(kept.value.summary, 'Tel que renvoyé par le modèle');

const named = buildCriteria({ departement: 'Sarthe', activite: 'boulangerie', effectif: '12,21', categorie: 'PME' });
assert.equal(named.value.criteria.departement, '72');
assert.equal(named.value.criteria.region, '52');
assert.equal(named.value.criteria.tranche_effectif_salarie, '12,21');
assert.equal(named.value.criteria.categorie_entreprise, 'PME');

const prompt = promptFor('les pme de 10-30 employes susceptible d utiliser des services ia');
assert.ok(prompt.indexOf('10-30') !== -1);
assert.ok(prompt.indexOf('laisse vide') !== -1);
assert.ok(prompt.indexOf('53=10000 et plus') !== -1);
assert.ok(prompt.indexOf('Libellés NAF') !== -1);

const onlyName = buildCriteria({ q: 'Dupont' });
assert.equal(onlyName.value.criteria.q, 'Dupont');
assert.equal(onlyName.value.criteria.activite, '');

const empty = buildCriteria({ resume: 'rien' });
assert.ok(empty.error);

console.log('prospect assistSearch OK');
