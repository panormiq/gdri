const assert = require('assert');
const { renderDevisShell, renderPreparatifShell, renderStored, MODELE_NOM, SECTION } = require('./devisDiagnostiqueurMail');

const shell = renderDevisShell();
assert.strictEqual(MODELE_NOM, 'Demande de devis diagnostiqueur');
assert.strictEqual(SECTION, 'relation');
assert.ok(shell.html.indexOf('{{bien.adresse}}') >= 0);
assert.ok(shell.subject.indexOf('{{bien.adresse}}') >= 0);

const rendered = renderStored(shell, null, {
  prenom: 'Guy',
  nom: 'Varch',
  societe: 'Agence',
  email: 'guy@agence.fr'
}, {
  prenom: 'Léa',
  nom: 'Bernard'
}, {
  titre: 'Maison Martin',
  bienLabel: 'Maison',
  reference: 'MM-12',
  adresseLigne: '12 rue des Lilas, 44000 Nantes',
  superficie: 84
});

assert.strictEqual(rendered.subject, 'Demande de devis DPE — 12 rue des Lilas, 44000 Nantes');
assert.ok(rendered.html.indexOf('Léa') >= 0);
assert.ok(rendered.html.indexOf('Surface : 84 m².') >= 0);
assert.ok(rendered.html.indexOf('{{') < 0);
assert.ok(rendered.text.indexOf('Maison Martin') >= 0);

const preparation = renderPreparatifShell();
assert.strictEqual(preparation.subject, 'Préparation R1 — {{rendezvous.date}}');
assert.ok(preparation.html.indexOf('{{rendezvous.date}}') >= 0);
assert.ok(preparation.html.indexOf('{{rendezvous.heure}}') >= 0);
assert.ok(preparation.html.indexOf('{{contact.nom}}') >= 0);
assert.ok(preparation.html.indexOf('{{document.liste}}') >= 0);

const plan = renderStored(preparation, null, {}, {
  prenom: 'Léa',
  nom: 'Bernard'
}, {
  adresseLigne: '12 rue des Lilas',
  rendezVousDate: 'vendredi 20 novembre 2026',
  rendezVousHeure: '14:30',
  documentListe: 'DPE\nActe de propriété'
});
assert.ok(plan.subject.indexOf('vendredi 20 novembre 2026') >= 0);
assert.ok(plan.html.indexOf('Léa') >= 0);
assert.ok(plan.html.indexOf('Bernard') >= 0);
assert.ok(plan.html.indexOf('14:30') >= 0);
assert.ok(plan.html.indexOf('DPE<br>Acte de propriété') >= 0);
assert.ok(plan.text.indexOf('DPE') >= 0);

console.log('devisDiagnostiqueurMail.test.js ok');
