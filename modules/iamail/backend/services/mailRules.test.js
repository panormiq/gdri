/**
 * FICHIER : modules/iamail/backend/services/mailRules.test.js
 * RÔLE : Règles d'entrée d'un mail et d'échéance des relances.
 */

const assert = require('assert');
const { fieldKey, cleanBesoin, cleanRelances } = require('./fields');
const {
  parseDossierNumber,
  acceptInbound,
  relancesDue,
  buildRelanceDraft
} = require('./mailRules');

assert.equal(fieldKey('Prêt immobilier'), 'pretImmobilier');
const besoin = cleanBesoin('nom, prénom', 'nom acheteur, prêt');
assert.deepEqual(besoin.map((item) => item.source), ['fiche', 'fiche', 'transmit', 'transmit']);
assert.deepEqual(cleanRelances('14, 7, 7').map((item) => item.delayDays), [7, 14]);

assert.equal(parseDossierNumber('Dossier 2026-014', ''), '2026-014');
assert.equal(parseDossierNumber('Re: notes', 'Merci.\nDossier : AB-12.'), 'AB-12');
assert.equal(parseDossierNumber('Sans numero', 'bonjour'), '');

const clients = [
  { id: 'c1', emails: ['Jean.Dupont@cabinet.fr'] },
  { id: 'c2', emails: ['marie@exemple.fr'] }
];
const dossiers = [
  { id: 'd1', clientId: 'c1', numero: '2026-014' }
];

const direct = acceptInbound({
  from: 'jean.dupont@cabinet.fr',
  subject: 'Dossier 2026-014',
  body: '',
  clients,
  dossiers
});
assert.equal(direct.ignored, false);
assert.equal(direct.dossier.id, 'd1');

const forwarded = acceptInbound({
  from: 'notaire@etude.fr',
  subject: 'TR: pièces',
  body: [
    '---------- Forwarded message ---------',
    'De : Jean Dupont <jean.dupont@cabinet.fr>',
    'Objet : Dossier 2026-014'
  ].join('\n'),
  clients,
  dossiers
});
assert.equal(forwarded.ignored, false);
assert.equal(forwarded.numero, '2026-014');

const unknown = acceptInbound({
  from: 'intrus@exemple.fr',
  subject: 'Dossier 2026-014',
  body: '',
  clients,
  dossiers
});
assert.equal(unknown.ignored, true);
assert.equal(unknown.reason, 'expediteur_inconnu');

const otherFile = acceptInbound({
  from: 'marie@exemple.fr',
  subject: 'Dossier 2026-014',
  body: '',
  clients,
  dossiers
});
assert.equal(otherFile.ignored, true);
assert.equal(otherFile.reason, 'dossier_inconnu');

const step = {
  documents: [{ key: 'acte', label: 'Acte de naissance' }],
  relances: [{ delayDays: 7 }, { delayDays: 14 }]
};
const event = { validatedAt: '2026-11-02T10:00:00.000Z', eventDate: '2026-11-01' };

assert.deepEqual(relancesDue({
  event: { validatedAt: null, eventDate: '2026-11-01' },
  step,
  pieces: [{ documentKey: 'acte', status: 'missing' }],
  sentDelays: [],
  now: '2026-11-20T00:00:00.000Z'
}), []);

assert.equal(relancesDue({
  event,
  step,
  pieces: [{ documentKey: 'acte', status: 'missing' }],
  sentDelays: [],
  now: '2026-11-07T00:00:00.000Z'
}).length, 0);

const due = relancesDue({
  event,
  step,
  pieces: [{ documentKey: 'acte', status: 'missing' }],
  sentDelays: [],
  now: '2026-11-08T00:00:00.000Z'
});
assert.deepEqual(due.map((item) => item.delayDays), [7]);

assert.deepEqual(relancesDue({
  event,
  step,
  pieces: [{ documentKey: 'acte', status: 'conform' }],
  sentDelays: [],
  now: '2026-12-01T00:00:00.000Z'
}), []);

const mail = buildRelanceDraft({
  delivery: 'mail',
  numero: '2026-014',
  clientName: 'Jean Dupont',
  clientEmail: 'jean.dupont@cabinet.fr',
  notifyEmail: 'notaire@etude.fr',
  missing: [{ key: 'acte', label: 'Acte de naissance' }],
  signature: 'Étude Martin'
});
assert.equal(mail.to, 'notaire@etude.fr');
assert.ok(mail.subject.indexOf('À transférer') === 0);
assert.ok(mail.body.indexOf('jean.dupont@cabinet.fr') >= 0);
assert.ok(mail.body.indexOf('Étude Martin') >= 0);

const folder = buildRelanceDraft({
  delivery: 'draft',
  numero: '2026-014',
  clientEmail: 'jean.dupont@cabinet.fr',
  missing: [{ label: 'Acte de naissance' }]
});
assert.equal(folder.folder, 'IaMail/A valider');
assert.equal(folder.to, 'jean.dupont@cabinet.fr');
assert.ok(folder.body.indexOf('À transférer') === -1);

console.log('mailRules.test.js ok');
