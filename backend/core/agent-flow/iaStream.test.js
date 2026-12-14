/**
 * node backend/core/agent-flow/iaStream.test.js
 */

const assert = require('assert');
const { splitIaAnswer } = require('./iaStream');

const split = splitIaAnswer('projet\nraison: une app', '');
assert.equal(split.response, 'projet');
assert.equal(split.stream, 'une app');

const thought = splitIaAnswer('chat', 'Je compare les outils.');
assert.equal(thought.response, 'chat');
assert.equal(thought.stream, 'Je compare les outils.');

const plain = splitIaAnswer('juste une réponse', '');
assert.equal(plain.response, 'juste une réponse');
assert.equal(plain.stream, '');

console.log('iaStream.test.js ok');
