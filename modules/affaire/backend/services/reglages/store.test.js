const assert = require('assert');
const { defaults, normalize } = require('./store');

const base = defaults();
const photos = base.pieces.find(function (item) { return item.code === 'photos'; });
assert.ok(photos && photos.photo === true);
assert.strictEqual(photos.subtypes.length, 3);
assert.strictEqual(photos.subtypes[2].code, 'photos-principale');
assert.strictEqual(photos.subtypes[2].multiple, false);
assert.ok(base.fonctions.some(function (item) { return item.label === 'Diagnostiqueur'; }));
assert.ok(base.fonctions.some(function (item) { return item.label === 'Service des eaux'; }));
const maisonDocs = base.biens.find(function (item) { return item.code === 'maison'; }).documents;
const appartDocs = base.biens.find(function (item) { return item.code === 'appartement'; }).documents;
assert.deepStrictEqual(base.biens.find(function (item) { return item.code === 'maison'; }).parties, [
  { code: 'bien', label: 'Le bien' }
]);
assert.deepStrictEqual(base.biens.find(function (item) { return item.code === 'appartement'; }).parties, [
  { code: 'bien', label: 'Le bien' },
  { code: 'parties-communes', label: 'Parties communes' }
]);
assert.ok(maisonDocs.some(function (item) { return item.code === 'dpe' && item.obligatoire === true && item.parPartie === true; }));
assert.ok(maisonDocs.some(function (item) { return item.code === 'eaux-usees'; }));
assert.ok(!maisonDocs.some(function (item) { return item.code === 'copropriete'; }));
assert.ok(appartDocs.some(function (item) { return item.code === 'copropriete' && item.obligatoire === true; }));
assert.ok(!appartDocs.some(function (item) { return item.code === 'eaux-usees'; }));
assert.ok(!appartDocs.some(function (item) { return item.code === 'cadastre'; }));

assert.deepStrictEqual(base.publics.map(function (item) { return item.label; }), [
  'Dossier technique', 'Client classique', 'Investisseur', 'Notaire', 'Visiteur'
]);

const saved = normalize({
  biens: base.biens.concat([{ label: 'Local commercial' }]),
  pieces: base.pieces.filter(function (item) { return item.sur; }).concat([
    { label: 'Vue du jardin', photo: true, biens: ['maison'] }
  ])
});
assert.ok(saved.biens.some(function (item) { return item.code === 'local-commercial'; }));
assert.ok(saved.pieces.some(function (item) { return item.code === 'bon-visite' && item.sur === 'personne'; }));
const gardenParent = saved.pieces.find(function (item) { return item.code === 'photos'; });
assert.strictEqual(saved.pieces.filter(function (item) { return item.photo; }).length, 1);
assert.ok(gardenParent.subtypes.some(function (item) { return item.code === 'vue-du-jardin'; }));
const withFilter = normalize({
  biens: base.biens,
  pieces: base.pieces.map(function (item) {
    if (item.code !== 'photos') return item;
    return Object.assign({}, item, {
      subtypes: item.subtypes.map(function (sub) {
        if (sub.code !== 'photos-dossier') return sub;
        return Object.assign({}, sub, { filtres: [{ label: 'Salon' }, { label: 'Salon' }, { label: 'Façade' }] });
      })
    });
  })
});
const dossierPhotos = withFilter.pieces.find(function (item) { return item.code === 'photos'; }).subtypes.find(function (item) {
  return item.code === 'photos-dossier';
});
assert.strictEqual(dossierPhotos.filtres.length, 2);
assert.strictEqual(dossierPhotos.filtres[0].label, 'Salon');
assert.strictEqual(dossierPhotos.filtres[1].code, 'facade');

const legacy = normalize({
  biens: base.biens,
  pieces: [
    { code: 'photos-dossier', label: 'Sélection par dossier', photo: true, biens: base.biens.map(function (item) { return item.code; }) },
    { code: 'photos-annonce', label: 'Pour l\'annonce', photo: true, biens: ['maison'] },
    { code: 'photos-principale', label: 'Principale', photo: true, multiple: false, biens: ['maison'] },
    { code: 'dpe', label: 'DPE', biens: ['maison', 'appartement'] }
  ]
});
assert.strictEqual(legacy.pieces.filter(function (item) { return item.photo; }).length, 1);
assert.strictEqual(legacy.pieces.find(function (item) { return item.code === 'photos'; }).subtypes.length, 3);

const linked = normalize({
  biens: base.biens,
  pieces: base.pieces,
  publics: base.publics.map(function (item) {
    if (item.code !== 'acheteur') return { code: item.code, label: item.label };
    return {
      code: item.code,
      label: item.label,
      documents: [{ code: 'photos', obligatoire: false }, { code: 'dpe', obligatoire: true }]
    };
  })
});
const annonce = linked.publics.find(function (item) { return item.code === 'acheteur'; });
assert.strictEqual(annonce.documents[1].obligatoire, true);
assert.ok(linked.pieces.find(function (item) { return item.code === 'photos'; }).publics.indexOf('acheteur') >= 0);
assert.ok(linked.pieces.find(function (item) { return item.code === 'copropriete'; }).publics.indexOf('acheteur') < 0);

const parType = normalize({
  biens: base.biens.map(function (item) {
    if (item.code !== 'maison') return item;
    return { code: item.code, label: item.label, documents: [{ code: 'acte', obligatoire: true }] };
  }),
  pieces: base.pieces
});
assert.deepStrictEqual(parType.biens.find(function (item) { return item.code === 'maison'; }).documents, [
  { code: 'acte', obligatoire: true, parPartie: false }
]);
assert.ok(parType.pieces.find(function (item) { return item.code === 'dpe'; }).biens.indexOf('maison') < 0);
assert.ok(parType.pieces.find(function (item) { return item.code === 'dpe'; }).biens.indexOf('appartement') >= 0);
assert.ok(parType.pieces.find(function (item) { return item.code === 'acte'; }).biens.indexOf('maison') >= 0);

const avecSousType = normalize({
  biens: base.biens.map(function (item) {
    if (item.code !== 'maison') return item;
    return {
      code: item.code,
      label: item.label,
      parties: item.parties,
      documents: [{ code: 'photos-principale', obligatoire: true }]
    };
  }),
  pieces: base.pieces
});
assert.ok(avecSousType.biens.find(function (item) { return item.code === 'maison'; }).documents.some(function (item) {
  return item.code === 'photos-principale';
}));
assert.ok(avecSousType.pieces.find(function (item) { return item.code === 'photos'; }).biens.indexOf('maison') >= 0);

let failed = false;
try { normalize({ biens: [], pieces: base.pieces }); } catch (error) { failed = true; }
assert.strictEqual(failed, true);

console.log('store.test.js ok');
