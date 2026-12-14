const assert = require('assert');
const { renderPresentationMail, fillProspectTemplate, upgradeProspectHtml, greeting } = require('./presentationMail');
const { needsRelance, relanceDate, personName, knownKey, STATUTS } = require('./suiviRules');

const rendered = renderPresentationMail({
  profile: {
    prenom: 'CAMILLE',
    nom: 'MARTIN',
    societe: 'Atelier Nord',
    telephone: '01 02 03 04 05',
    email: 'camille.martin@example.com'
  },
  contact: { prenom: 'ALEXANDRE', nom: 'DROUARD' },
  logoSrc: 'cid:logo',
  photoSrc: 'cid:atv320'
});

assert.equal(greeting({ prenom: 'ALEXANDRE', nom: 'DROUARD' }), 'Bonjour Alexandre Drouard,');
assert.equal(greeting({ prenom: 'ARNAUD RAYMOND DENIS', nom: 'BARATTE' }), 'Bonjour Arnaud Baratte,');
assert.equal(greeting({}), 'Bonjour,');
assert.ok(rendered.subject.includes('Atelier Nord'));
assert.ok(rendered.html.includes('Bonjour Alexandre Drouard,'));
assert.ok(rendered.html.includes('ATV320U15N4B'));
assert.ok(rendered.html.includes('399 €'));
assert.ok(rendered.html.includes('* Prix au 18/11/2026, nous consulter pour plus de détails.'));
assert.ok(rendered.html.includes('cid:logo'));
assert.ok(rendered.html.includes('cid:atv320'));
assert.ok(rendered.html.includes('Siemens'));
assert.ok(rendered.html.includes('Nos partenaires ont du stock en France.'));
assert.ok(rendered.html.includes('Du stock partenaire disponible en France.'));
const stock = upgradeProspectHtml('<p>Nous disposons notamment d\'un approvisionnement direct auprès de notre partenaire pour les équipements Siemens, ainsi que de sources d\'approvisionnement européennes pour les produits Schneider Electric.</p>');
assert.ok(stock.includes('Nos partenaires ont du stock en France.'));
assert.ok(rendered.html.includes('Camille Martin'));
assert.ok(rendered.html.includes('01 02 03 04 05'));
assert.ok(rendered.html.includes('camille.martin@example.com'));
assert.ok(!rendered.html.includes('Prospect automatisme'));
const bare = upgradeProspectHtml('<tr><td style="color:#94a3b8;">Prospect automatisme</td></tr><p>Bonjour</p>');
assert.ok(!bare.includes('Prospect automatisme'));
assert.ok(bare.includes('Bonjour'));
assert.ok(!rendered.html.includes('[Prénom'));
assert.ok(!rendered.html.includes('[Société]'));
assert.ok(rendered.text.includes('399 €'));
const shell = renderPresentationMail({ tokens: true });
assert.ok(shell.html.includes('{{prospect.prenom}}'));
assert.ok(shell.html.includes('{{prospect.nom}}'));
assert.ok(shell.html.includes('{{user.prenom}}'));
assert.ok(shell.html.includes('{{user.nom}}'));
assert.ok(shell.subject.includes('{{user.societe}}'));
const filled = fillProspectTemplate(shell.html, {
  'prospect.prenom': ' Alexandre',
  'prospect.nom': ' Drouard',
  'user.prenom': 'Camille',
  'user.nom': 'Martin',
  'user.societe': 'Atelier Nord',
  'user.telephone': '01 02 03 04 05',
  'user.email': 'camille.martin@example.com',
  logo: 'cid:logo',
  photo: 'cid:atv320'
});
assert.ok(filled.includes('Bonjour Alexandre Drouard,'));
assert.ok(filled.includes('Camille'));
assert.ok(filled.includes('Martin'));
assert.equal(fillProspectTemplate('Bonjour{{prospect.prenom}}{{prospect.nom}},', {
  'prospect.prenom': '',
  'prospect.nom': ''
}), 'Bonjour,');
assert.ok(!filled.includes('{{user.prenom}}'));
const upgraded = upgradeProspectHtml('<p>{{greeting}}</p><p>{{signature}}</p>');
assert.ok(upgraded.includes('{{prospect.prenom}}'));
assert.ok(upgraded.includes('{{user.nom}}'));
assert.ok(!upgraded.includes('{{greeting}}'));
const priced = upgradeProspectHtml('<p>Prix d\'exemple, selon disponibilité.</p>');
assert.ok(priced.includes('* Prix au 18/11/2026, nous consulter pour plus de détails.'));
assert.equal(personName('JEAN-PIERRE'), 'Jean-Pierre');
assert.equal(personName('Lina'), 'Lina');
assert.equal(needsRelance('attente_ref'), true);
assert.equal(needsRelance('attente_retour'), true);
assert.equal(needsRelance('perdu'), false);
assert.equal(knownKey(STATUTS, 'interesse'), 'interesse');
assert.equal(knownKey(STATUTS, 'autre'), '');
const when = relanceDate(7, new Date('2026-11-18T10:00:00Z'));
assert.equal(when.toISOString(), '2026-11-25T10:00:00.000Z');

console.log('prospect presentationMail OK');
