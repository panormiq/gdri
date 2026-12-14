/**
 * node frontend/assets/js/sector-catalog.test.js
 */
var assert = require('assert');
var catalog = require('./sector-catalog.js');

assert.equal(catalog.SECTORS.length >= 12, true);
assert.equal(catalog.normalize('Bâtiment & Électricité'), 'batiment electricite');

var building = catalog.resolveLocal('Je suis artisan dans le bâtiment');
assert.equal(building.sectorId, 'btp');
assert.equal(building.cases.length, 5);
assert.equal(building.cases.indexOf('documents') >= 0, true);

var accountant = catalog.resolveLocal('cabinet d’expert-comptable');
assert.equal(accountant.sectorId, 'juridique');

var ecommerce = catalog.resolveLocal('boutique e-commerce');
assert.equal(ecommerce.sectorId, 'commerce');

assert.equal(catalog.resolveLocal('fabricant de cerfs-volants quantiques'), null);
assert.equal(catalog.resolveLocal(''), null);

var prioritized = catalog.prioritizeCases(
    ['support', 'marketing', 'reporting'],
    'Nous recopions les demandes reçues par mail avant de préparer les devis'
);
assert.deepEqual(prioritized.slice(0, 2), ['emails', 'commercial']);
assert.equal(prioritized.length, 5);
assert.deepEqual(catalog.matchProblemCases('Je recopie des factures PDF'), ['documents', 'finance']);
assert.deepEqual(catalog.matchProblemCases('problème totalement atypique'), []);

console.log('sector-catalog.test.js ok');
