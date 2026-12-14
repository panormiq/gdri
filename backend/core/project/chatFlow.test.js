/**
 * Le chat garde la phrase française quand le JSON manque.
 * Fichier : backend/core/project/chatFlow.test.js
 */

const assert = require('assert');
const { MARK } = require('./codeReason');
const { parse } = require('./chatFlow');

const json = parse(`Bien reçu.\n${MARK}\n{"handoff":false,"exit":"","reply":"Je peux aider."}`);
assert.strictEqual(json.reply, 'Je peux aider.');
assert.strictEqual(json.handoff, false);

const prose = parse('En quoi puis-je vous aider ?');
assert.strictEqual(prose.reply, 'En quoi puis-je vous aider ?');
assert.strictEqual(prose.handoff, false);

const emptyReply = parse(`Voici la réponse.\n${MARK}\n{"handoff":false,"exit":"","reply":""}`);
assert.strictEqual(emptyReply.reply, 'Voici la réponse.');

const image = parse(`${MARK}\n{"handoff":true,"exit":"image","reply":""}`);
assert.strictEqual(image.handoff, true);
assert.strictEqual(image.exit, 'image');

assert.throws(() => parse(''), (error) => error.status === 502);

console.log('chatFlow.test.js ok');
