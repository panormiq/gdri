const assert = require('assert');
const { assembleChaine, normalizeLiens } = require('./chainePieces');

const bags = {
  devis: [{
    numero: 'XX',
    objet: 'Toiture',
    contactNom: 'Martin',
    devisId: 'd1',
    commandeClientNumero: 'YY',
    documentClient: 'ZZ',
    updatedAt: '2026-01-02'
  }],
  commandes: [{
    numero: 'YY',
    commandeClientId: 'c1',
    devisNumero: 'XX',
    documentClient: 'ZZ',
    referenceClient: 'ZZ',
    factures: [{ numero: 'LL', date: '2026-03-01' }],
    updatedAt: '2026-02-01'
  }],
  fournisseurs: [{
    numero: 'GG',
    commandeClientId: 'c1',
    updatedAt: '2026-02-15'
  }],
  envois: [{
    envoiId: 'e1',
    kind: 'sms',
    at: '2026-01-01',
    titre: 'Coordonnées',
    detail: 'Martin, 06 12 34 56 78',
    liens: [
      { kind: 'demande', numero: 'FF', cote: 'gdri' },
      { kind: 'devis', numero: 'XX', cote: 'gdri' }
    ]
  }],
  mails: [{
    id: 'm1',
    subject: 'Votre devis XX',
    to: 'martin@exemple.fr',
    documentType: 'devis',
    documentNumero: 'XX',
    sentAt: '2026-01-04',
    context: { devisId: 'd1' }
  }],
  projects: [{ _id: 'p1', title: 'Maison Martin', reference: 'XX', updatedAt: '2026-01-03' }],
  documents: [
    { projectId: 'p1', slotCode: 'dpe', filename: 'dpe.pdf' },
    { projectId: 'p1', slotCode: 'acte', filename: 'acte.pdf' },
    { projectId: 'p1', slotCode: 'bon-visite', filename: 'visite.pdf', audiences: ['visiteur'] }
  ],
  slotAudiences: {
    dpe: ['technique', 'acheteur', 'investisseur'],
    acte: ['technique', 'notaire']
  },
  audiences: [
    { code: 'technique', label: 'Dossier technique' },
    { code: 'visiteur', label: 'Visiteur' },
    { code: 'notaire', label: 'Notaire' }
  ]
};

const fromClient = assembleChaine('zz', bags);
const kinds = fromClient.chaine.map(function (row) { return row.kind + ':' + (row.numero || row.id); });
assert.ok(kinds.indexOf('devis:XX') >= 0);
assert.ok(kinds.indexOf('commande:YY') >= 0);
assert.ok(kinds.indexOf('frs:GG') >= 0);
assert.ok(kinds.indexOf('facture:LL') >= 0);
var facture = fromClient.chaine.find(function (row) { return row.kind === 'facture'; });
assert.equal(facture.commandeId, 'c1');
assert.equal(facture.mailId, '');
var mail = fromClient.chaine.find(function (row) { return row.kind === 'mail'; });
assert.equal(mail.mailId, 'm1');
assert.equal(mail.cote, 'gdri');
assert.equal(mail.contact, 'martin@exemple.fr');
assert.equal(mail.detail, 'Devis XX — Votre devis XX');
var devis = fromClient.chaine.find(function (row) { return row.kind === 'devis'; });
assert.equal(devis.contact, 'Martin');
assert.equal(devis.detail, 'Toiture');
assert.ok(kinds.indexOf('sms:e1') >= 0);
assert.ok(kinds.indexOf('dochub:XX') >= 0);
assert.ok(fromClient.resume.indexOf('demande FF') >= 0);
assert.ok(fromClient.resume.indexOf('réf. client ZZ') >= 0);
assert.equal(fromClient.cotes.client.length, 2);
assert.equal(fromClient.cotes.frs.length, 1);
assert.equal(fromClient.cotes.gdri.length, 1);
assert.ok(fromClient.dochub.audiences.some(function (group) { return group.code === 'notaire'; }));
assert.ok(fromClient.dochub.audiences.some(function (group) { return group.code === 'visiteur'; }));

const fromDemande = assembleChaine('FF', bags);
assert.equal(fromDemande.chaine.length, fromClient.chaine.length);

const alone = assembleChaine('INCONNU', bags);
assert.equal(alone.chaine.length, 0);

const liens = normalizeLiens([
  { kind: 'devis', numero: ' xx ' },
  { kind: 'devis', numero: 'XX' },
  { kind: 'tag', numero: 'VIP' }
]);
assert.equal(liens.length, 1);
assert.equal(liens[0].cote, 'gdri');

console.log('chainePieces OK');
