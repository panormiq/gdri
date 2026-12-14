/**
 * node backend/routes/publicDiagnosticSector.test.js
 */
var assert = require('assert');
var sector = require('./publicDiagnosticSector');

assert.equal(sector.sanitizeSector('  Cabinet\ncomptable  '), 'Cabinet comptable');
assert.equal(sector.sanitizeSector('x'.repeat(200)).length, 120);
assert.equal(sector.sanitizeProblem('  Double\nsaisie des devis  '), 'Double saisie des devis');
assert.equal(sector.sanitizeProblem('x'.repeat(800)).length, 600);

var prompt = sector.buildSectorPrompt('activité inconnue', 'double saisie', ['emails']);
assert.equal(prompt.indexOf('SECTEUR: "activité inconnue"') >= 0, true);
assert.equal(prompt.indexOf('PROBLEME: "double saisie"') >= 0, true);
assert.equal(prompt.indexOf('emails, documents') >= 0, true);
assert.equal(prompt.indexOf('"matched":false') >= 0, true);
assert.equal(prompt.indexOf('CHOIX_UTILISATEUR: ["emails"]') >= 0, true);

var parsed = sector.parseSectorResponse(
    '```json\n{"sector":"Événementiel","cases":["emails","marketing","commercial","invalide","emails"],"analysis":"Une proposition contextualisée."}\n```'
);
assert.equal(parsed.sectorName, 'Événementiel');
assert.equal(parsed.matched, true);
assert.deepEqual(parsed.cases, ['emails', 'marketing', 'commercial']);
assert.equal(parsed.analysis, 'Une proposition contextualisée.');

var unmatched = sector.parseSectorResponse('{"sector":"Astrologie","matched":false,"cases":[]}');
assert.equal(unmatched.matched, false);
assert.deepEqual(unmatched.cases, []);

assert.equal(sector.parseSectorResponse('pas de json'), null);
assert.deepEqual(sector.parseSectorResponse('{"sector":"x","cases":["emails"]}').cases, ['emails']);

console.log('publicDiagnosticSector.test.js ok');
