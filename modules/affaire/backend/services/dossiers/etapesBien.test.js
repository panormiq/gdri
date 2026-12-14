const assert = require('assert');
const { defaultEtapes, besoins, actionOf, normalizeEtapes } = require('./etapesBien');

const pieces = [
  { code: 'photos', label: 'Photos', biens: ['maison', 'appartement', 'terrain'], subtypes: [{ code: 'photos-principale', label: 'Principale' }] },
  { code: 'dpe', label: 'DPE', biens: ['maison', 'appartement'] },
  { code: 'eaux-usees', label: 'Eaux usées', biens: ['maison', 'terrain'] },
  { code: 'acte', label: 'Acte de propriété', biens: ['maison', 'appartement', 'terrain'] },
  { code: 'bon-visite', label: 'Bon de visite', biens: ['maison'], sur: 'personne' }
];
const etapes = defaultEtapes(pieces);
assert.strictEqual(etapes[0].code, 'prospect');
assert.strictEqual(etapes[1].code, 'avis-valeur');
assert.deepStrictEqual(etapes[0].documents, []);
const publication = etapes.find(function (item) { return item.code === 'publication'; });
assert.strictEqual(publication.documents.find(function (item) { return item.code === 'dpe'; }).obligatoire, true);
assert.deepStrictEqual(publication.actions, []);
const avecAction = normalizeEtapes([{
  code: 'publication',
  documents: [{ code: 'dpe', obligatoire: true }],
  actions: [
    { titre: 'Relance vendeur', canal: 'mail', documents: ['dpe'], template: 'relance-vendeur' },
    { titre: 'Appel vendeur', canal: 'telephone', documents: ['*'] }
  ]
}], pieces);
const pubAction = avecAction.find(function (item) { return item.code === 'publication'; });
assert.strictEqual(pubAction.actions[0].titre, 'Relance vendeur');
assert.strictEqual(pubAction.actions[0].canal, 'echange');
assert.deepStrictEqual(pubAction.actions[0].canaux, ['mail']);
assert.strictEqual(pubAction.actions[0].envoi, 'mail');
assert.deepStrictEqual(pubAction.actions[0].documents, ['dpe']);
assert.strictEqual(pubAction.actions[0].template, 'relance-vendeur');
assert.strictEqual(pubAction.actions[1].canal, 'echange');
assert.deepStrictEqual(pubAction.actions[1].canaux, ['tel']);
assert.strictEqual(pubAction.actions[1].envoi, 'appel');
assert.strictEqual(pubAction.actions[1].template, '');
const rdv = normalizeEtapes([{
  code: 'prospect',
  documents: [],
  actions: [
    { titre: 'Appel R1', code: 'appel-r1', canal: 'echange', envoi: 'appel', template: 'ignore' },
    { titre: 'RDV R1', canal: 'rendez-vous', associer: true, duree: 90, documents: ['*'], template: 'preparation-r1' },
    { titre: 'Échanger', canal: 'echange', envoi: 'les-deux', documents: ['acte'], template: 'echange-client' },
    { titre: 'Message', canal: 'echange', envoi: 'selection', template: 'echange-client' },
    { titre: 'Suite', canal: 'etape-suivante' },
    { titre: 'RDV seul', canal: 'rendez-vous' }
  ]
}], pieces).find(function (item) { return item.code === 'prospect'; });
assert.deepStrictEqual(rdv.actions[0].canaux, ['tel']);
assert.strictEqual(rdv.actions[0].envoi, 'appel');
assert.strictEqual(rdv.actions[0].template, '');
assert.strictEqual(rdv.actions[1].canal, 'rendez-vous');
assert.strictEqual(rdv.actions[1].associer, true);
assert.strictEqual(rdv.actions[1].rappel, true);
assert.strictEqual(rdv.actions[1].duree, 90);
assert.strictEqual(rdv.actions[5].duree, 120);
assert.strictEqual(rdv.actions[1].template, '');
assert.deepStrictEqual(rdv.actions[1].documents, []);
assert.deepStrictEqual(rdv.actions[2].documents, ['acte']);
assert.deepStrictEqual(rdv.actions[2].canaux, ['mail', 'sms']);
assert.strictEqual(rdv.actions[2].envoi, 'les-deux');
assert.deepStrictEqual(rdv.actions[3].canaux, ['mail', 'tel', 'sms']);
assert.strictEqual(rdv.actions[4].canal, 'etape-suivante');
assert.deepStrictEqual(rdv.actions[4].documents, []);
assert.strictEqual(rdv.actions[4].template, '');
assert.strictEqual(rdv.actions[5].associer, false);
assert.ok(!pubAction.documents[0].action);

const avecSousType = normalizeEtapes([{
  code: 'publication',
  documents: [{ code: 'photos-principale', obligatoire: true }]
}], pieces);
const principale = besoins({
  pieces: pieces,
  etapes: avecSousType
}, { bien: 'maison', etape: 'publication' }, [{ kind: 'photos-principale' }]);
const photo = principale.documents.find(function (item) { return item.code === 'photos-principale'; });
assert.ok(photo);
assert.strictEqual(photo.present, true);
assert.ok(photo.label.indexOf('Principale') >= 0 || photo.label.indexOf('photos-principale') >= 0);
assert.strictEqual(actionOf('dpe'), 'demande-devis');
assert.strictEqual(actionOf('eaux-usees'), 'demande-devis');
assert.strictEqual(actionOf('bon-visite'), 'relance-client');
assert.strictEqual(actionOf('acte'), 'relance-vendeur');

const maison = besoins(
  { pieces: pieces, etapes: etapes },
  { bien: 'maison', etape: 'publication' },
  [{ kind: 'photos-principale' }]
);
assert.strictEqual(maison.label, 'Publication des annonces');
assert.ok(maison.documents.some(function (item) { return item.code === 'dpe' && item.partie === 'bien' && item.label === 'DPE du bien' && !item.present && item.action === 'demande-devis'; }));
assert.strictEqual(maison.documents.filter(function (item) { return item.code === 'dpe'; }).length, 1);
assert.ok(!maison.documents.some(function (item) { return item.code === 'photos'; }));
assert.ok(maison.documents.some(function (item) { return item.code === 'eaux-usees'; }));
assert.deepStrictEqual(maison.suite, []);
assert.ok(!maison.manquants.some(function (item) { return item.code === 'dpe'; }));

const terrain = besoins(
  { pieces: pieces, etapes: etapes },
  { bien: 'terrain', etape: 'publication' },
  []
);
assert.ok(!terrain.documents.some(function (item) { return item.code === 'dpe'; }));
assert.ok(terrain.documents.some(function (item) { return item.code === 'eaux-usees'; }));

const choisi = besoins({
  pieces: pieces,
  etapes: etapes,
  biens: [{
    code: 'maison',
    documents: [{ code: 'dpe', obligatoire: false }, { code: 'eaux-usees', obligatoire: true }]
  }]
}, { bien: 'maison', etape: 'publication' }, []);
assert.ok(choisi.documents.some(function (item) { return item.code === 'dpe' && item.obligatoire === false; }));
assert.ok(choisi.documents.some(function (item) { return item.code === 'eaux-usees' && item.obligatoire === true; }));
assert.ok(!choisi.documents.some(function (item) { return item.code === 'photos'; }));

const appart = besoins({
  pieces: pieces,
  etapes: etapes,
  biens: [{
    code: 'appartement',
    parties: [
      { code: 'bien', label: 'Le bien' },
      { code: 'parties-communes', label: 'Parties communes' }
    ],
    documents: [{ code: 'dpe', obligatoire: true, parPartie: true }]
  }]
}, { bien: 'appartement', etape: 'publication' }, [{ kind: 'dpe', partie: 'bien' }]);
const dpes = appart.documents.filter(function (item) { return item.code === 'dpe'; });
assert.strictEqual(dpes.length, 2);
assert.strictEqual(dpes[0].label, 'DPE du bien');
assert.strictEqual(dpes[0].present, true);
assert.strictEqual(dpes[1].label, 'DPE des parties communes');
assert.strictEqual(dpes[1].present, false);

const visite = besoins({ pieces: pieces, etapes: etapes }, { bien: 'maison', etape: 'visite' }, []);
const bon = visite.documents.find(function (item) { return item.code === 'bon-visite'; });
assert.strictEqual(bon.action, 'relance-client');
assert.ok(visite.manquants.some(function (item) { return item.code === 'acte' && item.demander === false; }));
assert.ok(!visite.documents.some(function (item) { return item.code === 'acte'; }));
const deja = besoins({ pieces: pieces, etapes: etapes }, { bien: 'maison', etape: 'notaire' }, [{ kind: 'acte' }]);
assert.ok(!deja.manquants.some(function (item) { return item.code === 'acte'; }));
assert.ok(!deja.documents.some(function (item) { return item.code === 'acte'; }));
const uneFois = normalizeEtapes([
  { code: 'mandat', documents: [{ code: 'acte', obligatoire: true }] },
  { code: 'notaire', documents: [{ code: 'acte', obligatoire: true }, { code: 'cadastre', obligatoire: true }] }
], pieces);
assert.ok(uneFois.find(function (item) { return item.code === 'mandat'; }).documents.some(function (item) { return item.code === 'acte'; }));
assert.ok(!uneFois.find(function (item) { return item.code === 'notaire'; }).documents.some(function (item) { return item.code === 'acte'; }));
assert.strictEqual(uneFois.filter(function (etape) {
  return (etape.documents || []).some(function (item) { return item.code === 'acte'; });
}).length, 1);
const ordre = normalizeEtapes([
  { code: 'notaire', label: 'Signature chez le notaire', documents: [] },
  { label: 'R1', documents: [] },
  { code: 'prospect', label: 'Prospect', documents: [] }
], pieces);
assert.deepStrictEqual(ordre.map(function (item) { return item.code; }), ['notaire', 'r1', 'prospect']);

const suite = normalizeEtapes([{
  code: 'prospect',
  documents: [{ code: 'acte', obligatoire: false }],
  actions: [
    { titre: 'RDV R1', code: 'rdv-r1', canal: 'rendez-vous' },
    { titre: 'Avis de valeur', canal: 'depot', documents: ['dpe'], apres: 'rdv-r1' },
    { titre: 'Relance mandat', canal: 'rappel', jours: 3, canaux: ['mail'], template: 'relance-mandat', documents: ['dpe'], apres: 'avis-de-valeur', destinataire: 'vendeur' },
    { titre: 'Boucle', code: 'boucle', canal: 'rappel', jours: 2, apres: 'boucle', destinataire: 'user' },
    { titre: 'Issue', canal: 'validation', documents: ['acte'], issues: ['Mandat obtenu', { label: 'Mandat à la concurrence' }, 'Le client ne vend plus'] }
  ]
}], pieces).find(function (item) { return item.code === 'prospect'; });
assert.strictEqual(suite.actions[1].canal, 'depot');
assert.strictEqual(suite.actions[1].jours, 7);
assert.strictEqual(suite.actions[1].apres, 'rdv-r1');
assert.strictEqual(suite.actions[1].apresEtape, 'prospect');
assert.strictEqual(suite.actions[1].envoyer, true);
assert.deepStrictEqual(suite.actions[1].documents, ['dpe']);
assert.strictEqual(suite.actions[2].jours, 3);
assert.strictEqual(suite.actions[2].template, 'relance-mandat');
assert.strictEqual(suite.actions[2].apres, 'avis-de-valeur');
assert.strictEqual(suite.actions[2].destinataire, 'vendeur');
assert.strictEqual(suite.actions[1].destinataire, '');
assert.strictEqual(suite.actions[3].apres, '');
assert.strictEqual(suite.actions[3].destinataire, 'user');
assert.deepStrictEqual(suite.actions[2].documents, ['dpe']);
assert.deepStrictEqual(suite.actions[4].documents, ['acte']);
assert.deepStrictEqual(suite.actions[4].issues.map(function (item) { return item.label; }), [
  'Mandat obtenu',
  'Mandat à la concurrence',
  'Le client ne vend plus'
]);

console.log('etapesBien.test.js ok');
