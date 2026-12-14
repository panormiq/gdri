const assert = require('assert');
const {
  zipCouples,
  groupByField,
  groupByList,
  attachToLists,
  uniqueDestinataires,
  looksLikeIntentionGroups,
  looksLikeDestGroups,
  emailsFromCatalogRow,
  toMapFromCatalog,
  mergeToMaps
} = require('./tableGroup');

const mails = [
  { from: 'a@x.fr', subject: 'A', text: 'devis svp', sourceItemIndex: 0 },
  { from: 'b@x.fr', subject: 'B', text: 'sav cassé', sourceItemIndex: 1 },
  { from: 'c@x.fr', subject: 'C', text: 'autre devis', sourceItemIndex: 2 },
  { from: 'd@x.fr', subject: 'D', text: 'info horaires', sourceItemIndex: 3 }
];
const ia = [
  { intention: 'devis', confiance: 0.9, resume: 'demande devis', sourceItemIndex: 0 },
  { intention: 'sav', confiance: 0.8, resume: 'réclamation', sourceItemIndex: 1 },
  { intention: 'devis', confiance: 0.7, resume: '2e devis', sourceItemIndex: 2 },
  { intention: 'info', confiance: 0.6, resume: 'horaires', sourceItemIndex: 3 }
];

const couples = zipCouples(mails, ia);
assert.equal(couples.length, 4);
assert.equal(couples[0].intention, 'devis');
assert.equal(couples[1].resume, 'réclamation');
assert.equal(couples[2].from, 'c@x.fr');

const groups = groupByField(couples, 'intention');
assert.equal(groups.length, 3, 'sans liste : valeurs vues sur les mails');
assert.equal(groups[0].intention, 'devis');
assert.equal(groups[0].couplesCount, 2);
assert.equal(groups[1].intention, 'sav');
assert.equal(groups[1].couplesCount, 1);
assert.ok(looksLikeIntentionGroups(groups));

const catalog = [
  { name: 'devis', definition: 'prix' },
  { name: 'sav', definition: 'après-vente' },
  { name: 'info', definition: 'horaires' },
  { name: 'partenariat', definition: 'collab' }
];
const byList = groupByList(couples, catalog);
assert.equal(byList.length, 4, '1 table par valeur de la liste, pas du canvas');
assert.equal(byList.find((g) => g.intention === 'devis').couplesCount, 2);
assert.equal(byList.find((g) => g.intention === 'partenariat').couplesCount, 0);

const routed = attachToLists(groups, {
  devis: ['com@x.fr', 'chef@x.fr'],
  sav: ['sav@x.fr', 'chef@x.fr'],
  info: ['accueil@x.fr']
});
assert.equal(routed[0].toList.length, 2);

const dests = uniqueDestinataires(routed);
assert.equal(dests.length, 4, 'com, chef, sav, accueil — liste inconnue à l’avance');
assert.ok(looksLikeDestGroups(dests));

const chef = dests.find((d) => d.to === 'chef@x.fr');
assert.ok(chef);
assert.equal(chef.couplesCount, 3, 'devis×2 + sav×1, pas 2 envois chef');
assert.equal(chef.chapitres.length, 2);
assert.deepEqual(chef.chapitres.map((c) => c.intention).sort(), ['devis', 'sav']);

const com = dests.find((d) => d.to === 'com@x.fr');
assert.equal(com.couplesCount, 2);
assert.equal(com.chapitres.length, 1);
assert.equal(com.chapitres[0].intention, 'devis');

const onlySav = uniqueDestinataires(attachToLists(
  groupByField(couples.filter((c) => c.intention === 'sav'), 'intention'),
  { sav: ['sav@x.fr'] }
));
assert.equal(onlySav.length, 1);
assert.equal(onlySav[0].couplesCount, 1);

const { interpolateTable } = require('./dataTable');
const body = interpolateTable(
  'Tu as reçu {{couplesCount}}.\n{{#chapitres}}[{{intention}}:{{couplesCount}}]{{#couples}}{{from}}{{/couples}}{{/chapitres}}',
  (key, locals) => {
    if (locals && locals[key] !== undefined) return locals[key];
    if (key === 'chapitres') return chef.chapitres;
    if (key === 'couplesCount') return chef.couplesCount;
    if (key === 'couples' && locals && locals.couples) return locals.couples;
    return undefined;
  }
);
assert.ok(body.indexOf('[devis:2]') >= 0);
assert.ok(body.indexOf('[sav:1]') >= 0);
assert.ok(body.indexOf('a@x.fr') >= 0);

assert.deepEqual(emailsFromCatalogRow({ mail: ['com@x.fr', 'chef@x.fr', 'com@x.fr'] }), ['com@x.fr', 'chef@x.fr', 'com@x.fr']);
assert.deepEqual(emailsFromCatalogRow({ mail: [{ email: 'sav@x.fr' }] }), ['sav@x.fr']);
const fromList = toMapFromCatalog([
  { name: 'devis', mail: ['com@x.fr', 'chef@x.fr'] },
  { name: 'sav', mail: 'sav@x.fr' }
]);
assert.deepEqual(fromList.devis, ['com@x.fr', 'chef@x.fr']);
assert.deepEqual(fromList.sav, ['sav@x.fr']);
const merged = mergeToMaps(fromList, { sav: ['sav@x.fr', 'chef@x.fr'] });
assert.deepEqual(merged.sav, ['sav@x.fr', 'chef@x.fr']);

console.log('tableGroup.test.js ok');
