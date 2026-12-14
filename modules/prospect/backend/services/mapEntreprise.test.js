const assert = require('assert');
const { mapEntreprise } = require('./mapEntreprise');
const { parseSearchQuery } = require('./searchQuery');
const { searchNaf } = require('./nafLabels');

const labels = { '10.71C': 'Boulangerie et boulangerie-pâtisserie' };

const mapped = mapEntreprise({
  siren: '812809234',
  nom_complet: 'BOULANGERIE DU NIL',
  activite_principale: '10.71C',
  date_creation: '2015-07-02',
  etat_administratif: 'A',
  tranche_effectif_salarie: '12',
  annee_tranche_effectif_salarie: '2024',
  categorie_entreprise: 'PME',
  opposition_diffusion_commerciale: false,
  dirigeants: [{ nom: 'DROUARD', prenoms: 'ALEXANDRE', qualite: 'Gérant' }],
  siege: { siret: '81280923400014', adresse: '7 RUE DU NIL 75002 PARIS', code_postal: '75002', libelle_commune: 'PARIS' },
  matching_etablissements: [{
    siret: '81280923400030',
    adresse: '8 RUE PAUL BERT 75011 PARIS',
    code_postal: '75011',
    libelle_commune: 'PARIS',
    etat_administratif: 'A'
  }],
  finances: { '2023': { ca: 437133 } }
}, labels);

assert.equal(mapped.nom, 'BOULANGERIE DU NIL');
assert.equal(mapped.siret, '81280923400030');
assert.equal(mapped.code_postal, '75011');
assert.equal(mapped.activite, 'Boulangerie et boulangerie-pâtisserie');
assert.equal(mapped.effectif, '20 à 49 salariés');
assert.equal(mapped.dirigeants[0], 'ALEXANDRE DROUARD — Gérant');
assert.equal(mapped.personnes[0].prenom, 'ALEXANDRE');
assert.equal(mapped.personnes[0].nom, 'DROUARD');
assert.equal(mapped.personnes[0].fonction, 'Gérant');
assert.equal(mapped.prospection_commerciale, true);
assert.equal(mapped.ca.annee, '2023');
assert.equal(mapped.ca.montant, 437133);
assert.equal(mapped.fiche_url, 'https://annuaire-entreprises.data.gouv.fr/entreprise/812809234');

const hidden = mapEntreprise({ siren: '1', opposition_diffusion_commerciale: true, etat_administratif: 'C' }, labels);
assert.equal(hidden.prospection_commerciale, false);
assert.equal(hidden.etat, 'cesse');

const empty = parseSearchQuery({});
assert.ok(empty.error);

const ok = parseSearchQuery({ q: '  boulangerie ', code_postal: '75011', activite: '1071c', page: '2' });
assert.equal(ok.value.q, '');
assert.equal(ok.value.activite_principale, '10.71C');
assert.equal(ok.value.page, 2);
assert.equal(ok.value.etat_administratif, 'A');

const all = parseSearchQuery({ departement: '2a', etat: 'all' });
assert.equal(all.value.departement, '2A');
assert.equal(all.value.etat_administratif, '');

const sized = parseSearchQuery({
  departement: '75',
  tranche_effectif_salarie: '11,12',
  categorie_entreprise: 'pme',
  ca_min: '100000',
  ca_max: '2000000',
  nature_juridique: '5710',
  est_rge: 'true',
  etat: 'C'
});
assert.equal(sized.value.tranche_effectif_salarie, '11,12');
assert.equal(sized.value.categorie_entreprise, 'PME');
assert.equal(sized.value.ca_min, '100000');
assert.equal(sized.value.nature_juridique, '5710');
assert.equal(sized.value.est_rge, 'true');
assert.equal(sized.value.etat_administratif, 'C');

const sarthe = parseSearchQuery({ departement: '72', region: '11', code_postal: '72000' });
assert.equal(sarthe.value.departement, '72');
assert.equal(sarthe.value.code_postal, '72000');
assert.equal(sarthe.value.region, '52');

const bretagne = parseSearchQuery({ departement: '35', region: '53' });
assert.equal(bretagne.value.departement, '35');
assert.equal(bretagne.value.region, '53');

const idf = parseSearchQuery({ region: '11' });
assert.equal(idf.value.region, '11');

const bakery = parseSearchQuery({ activite: '1071C', section_activite_principale: 'A' });
assert.equal(bakery.value.activite_principale, '10.71C');
assert.equal(bakery.value.section_activite_principale, 'A');

const toutes = parseSearchQuery({ activite: '10.71C', departement: '72' });
assert.equal(toutes.value.section_activite_principale, '');
assert.equal(toutes.value.departement, '72');

const badRange = parseSearchQuery({ q: 'menuiserie', ca_min: '500', ca_max: '100' });
assert.ok(badRange.error);

const word = parseSearchQuery({ q: 'boulangerie', departement: '72' });
assert.equal(word.value.q, '');
assert.equal(word.value.activite_principale, '10.71C');
assert.equal(word.value.section_activite_principale, '');
assert.equal(word.value.departement, '72');
assert.equal(word.value.region, '52');

const namedBakery = parseSearchQuery({ q: 'Boulangerie Martin', departement: '72' });
assert.equal(namedBakery.value.q, 'Martin');
assert.equal(namedBakery.value.activite_principale, '10.71C');

const typed = parseSearchQuery({ activite: 'boulangerie', departement: '72' });
assert.equal(typed.value.activite_principale, '10.71C');
assert.equal(typed.value.departement, '72');

const badNaf = parseSearchQuery({ activite: 'pasuncode' });
assert.ok(badNaf.error);

const boulang = searchNaf('boulang');
assert.equal(boulang[0].code, '10.71C');
assert.ok(boulang.every((item) => /^\d{2}\.\d{2}[A-Z]$/.test(item.code)));
assert.equal(searchNaf('10.71C')[0].label, 'Boulangerie et boulangerie-pâtisserie');
assert.equal(searchNaf('patisserie').some((item) => item.code === '10.71D'), true);
assert.deepEqual(searchNaf('a'), []);

const shortName = parseSearchQuery({ q: 'sa' });
assert.ok(shortName.error);
assert.ok(shortName.error.includes('3 caractères'));

const shortWithPlace = parseSearchQuery({ q: 'sa', departement: '72' });
assert.equal(shortWithPlace.value.q, 'sa');
assert.equal(shortWithPlace.value.departement, '72');

const partialNaf = parseSearchQuery({ activite: '1071' });
assert.ok(partialNaf.value.activite_principale.split(',').includes('10.71C'));
assert.ok(partialNaf.value.activite_principale.split(',').every((code) => /^\d{2}\.\d{2}[A-Z]$/.test(code)));

console.log('prospect mapEntreprise + searchQuery OK');
