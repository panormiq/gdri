/**
 * node backend/routes/contactValidation.test.js
 */
var assert = require('assert');
var validation = require('./contactValidation');

var validAudit = validation.normalizeContactPayload({
    name: '  Marie Dupont  ',
    email: 'MARIE@example.com',
    phone: ' 01 02 03 04 05 ',
    subject: 'audit',
    message: '  Description du processus  '
});

assert.equal(validAudit.valid, true);
assert.equal(validAudit.payload.name, 'Marie Dupont');
assert.equal(validAudit.payload.email, 'marie@example.com');
assert.equal(validAudit.payload.message, 'Description du processus');

var validDiagnostic = validation.normalizeContactPayload({
    name: 'Paul',
    email: 'paul@example.fr',
    subject: 'autodiagnostic',
    message: 'Score : 75%'
});
assert.equal(validDiagnostic.valid, true);

var invalid = validation.normalizeContactPayload({
    name: '',
    email: 'incorrect',
    subject: 'commande-inconnue',
    message: ''
});
assert.equal(invalid.valid, false);
assert.deepEqual(invalid.errors, ['name', 'email', 'subject', 'message']);

var longMessage = validation.normalizeContactPayload({
    name: 'Paul',
    email: 'paul@example.fr',
    subject: 'audit',
    message: 'x'.repeat(5000)
});
assert.equal(longMessage.payload.message.length, 4000);

assert.equal(
    validation.escapeHtml('<script>alert("x")</script>'),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
);

console.log('contactValidation.test.js ok');
