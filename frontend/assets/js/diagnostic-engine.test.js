/**
 * node frontend/assets/js/diagnostic-engine.test.js
 */
var assert = require('assert');
var diagnostic = require('./diagnostic-engine.js');

assert.equal(diagnostic.USE_CASES.length, 12);
assert.equal(diagnostic.STANDARDIZATION.length, 4);
assert.equal(diagnostic.findUseCase('emails').monthlyCapacity, 1000);
assert.equal(diagnostic.findUseCase('emails').defaults.occurrences, 157);
assert.equal(diagnostic.findUseCase('emails').defaults.minutes, 5);
assert.equal(diagnostic.findUseCase('emails').defaults.standardization, 2);
assert.equal(
    diagnostic.findUseCase('commercial').questions.occurrences,
    'Combien de prospects ou d’opportunités traitez-vous chaque semaine ?'
);
assert.equal(diagnostic.findUseCase('commercial').subtasks.length, 5);
diagnostic.USE_CASES.forEach(function (useCase) {
    assert.equal(useCase.defaults.occurrences > 0, true);
    assert.equal(useCase.defaults.minutes > 0, true);
    assert.equal(useCase.defaults.standardization >= 0, true);
    assert.equal(Array.isArray(useCase.subtasks), true);
    assert.equal(useCase.subtasks.length >= 5, true);
    assert.equal(typeof useCase.questions.occurrences, 'string');
    assert.equal(typeof useCase.questions.minutes, 'string');
    assert.equal(typeof useCase.questions.people, 'string');
    assert.equal(typeof useCase.questions.standardization, 'string');
});
assert.equal(diagnostic.findUseCase('inconnu'), null);

var email = diagnostic.evaluateCase('emails', {
    occurrences: 150,
    minutes: 5,
    people: 1,
    standardization: 2
}, 35);

assert.equal(email.currentHoursWeek, 12.5);
assert.equal(email.automationRate, 0.70);
assert.equal(email.gainHoursWeek, 8.8);
assert.equal(email.gainHoursYear, 411);
assert.equal(email.annualValue, 14394);
assert.equal(email.complexity.id, 'small');
assert.equal(email.setupCost, 0);
assert.equal(email.monthlyCost, 50);
assert.equal(email.annualCost, 600);
assert.equal(email.roiPercent, 2299);
assert.equal(email.paybackMonths, 0);

var medium = diagnostic.evaluateCase('documents', {
    occurrences: 50,
    minutes: 10,
    people: 2,
    standardization: 2
}, 35);
assert.equal(medium.complexity.id, 'medium');
assert.equal(medium.setupCost, 1000);
assert.equal(medium.monthlyCost, 100);
assert.equal(medium.annualCost, 2200);
assert.equal(medium.paybackMonths > 0, true);

var commercial = diagnostic.evaluateCase('commercial', {
    occurrences: 20,
    minutes: 15,
    people: 2,
    standardization: 2,
    subtasks: ['prospection', 'offre', 'invalide']
}, 35);
assert.deepEqual(commercial.input.subtasks, ['prospection', 'offre']);
assert.deepEqual(commercial.selectedSubtasks, [
    'Trouver et enrichir de nouveaux prospects',
    'Préparer une offre, une proposition ou un devis'
]);

var volumeTier = diagnostic.evaluateCase('emails', {
    occurrences: 600,
    minutes: 2,
    people: 1,
    standardization: 3
}, 35);
assert.equal(volumeTier.usageTier, 3);
assert.equal(volumeTier.complexity.id, 'medium');
assert.equal(volumeTier.monthlyCost, 300);

var large = diagnostic.evaluateCase('documents', {
    occurrences: 2000,
    minutes: 5,
    people: 20,
    standardization: 3
}, 35);
assert.equal(large.complexity.id, 'large');
assert.equal(large.setupCost, null);
assert.equal(large.monthlyCost, null);
assert.equal(large.roiPercent, null);
assert.equal(large.paybackMonths, null);

var lowStandardization = diagnostic.evaluateCase('emails', {
    occurrences: 10,
    minutes: 10,
    people: 1,
    standardization: 0
}, 35);
assert.equal(lowStandardization.automationRate, 0.25);
assert.equal(lowStandardization.complexity.id, 'medium');

var mapping = diagnostic.evaluateMapping([
    { id: 'emails', occurrences: 150, minutes: 5, people: 1, standardization: 2 },
    { id: 'reunions', occurrences: 5, minutes: 30, people: 2, standardization: 3 },
    { id: 'reporting', occurrences: 2, minutes: 120, people: 2, standardization: 2 },
    { id: 'documents', occurrences: 9999, minutes: 999, people: 999, standardization: 3 }
], 35);

assert.equal(mapping.results.length, 3);
assert.equal(mapping.totals.gainHoursWeek > 0, true);
assert.equal(mapping.totals.annualValue > 0, true);
assert.equal(mapping.results[0].priorityScore >= mapping.results[1].priorityScore, true);

var clamped = diagnostic.evaluateCase('emails', {
    occurrences: -5,
    minutes: 'incorrect',
    people: 0,
    standardization: 99
}, 1);
assert.equal(clamped.input.occurrences, 0);
assert.equal(clamped.input.minutes, 0);
assert.equal(clamped.input.people, 1);
assert.equal(clamped.input.standardization, 3);
assert.equal(clamped.annualValue, 0);

console.log('diagnostic-engine.test.js ok');
