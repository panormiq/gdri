/**
 * Une discussion simple se ferme. Une discussion de projet s'archive.
 * Fichier : backend/core/project/lobbyChat.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { createProject } = require('./projectStore');
const lobby = require('./lobbyChat');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-lobby-talks-'));
const entreprise = 'ent-test';
const house = createProject(root, entreprise, 'Maison');
const simple = lobby.create(root, entreprise, '').conversation;
const linked = lobby.create(root, entreprise, house.id).conversation;

assert.strictEqual(simple.status, 'open');
assert.throws(() => lobby.remove(root, entreprise, linked.id), (error) => error.status === 400);
assert.throws(() => lobby.archive(root, entreprise, simple.id), (error) => error.status === 400);

const archived = lobby.archive(root, entreprise, linked.id);
assert.strictEqual(archived.conversation.status, 'archived');
assert.strictEqual(archived.conversations.find((item) => item.id === linked.id).status, 'archived');

const opened = lobby.reopen(root, entreprise, linked.id);
assert.strictEqual(opened.conversation.status, 'open');

const left = lobby.remove(root, entreprise, simple.id);
assert.ok(!left.conversations.some((item) => item.id === simple.id));

const again = lobby.create(root, entreprise, house.id);
lobby.setPin(root, entreprise, house.id);
const forgotten = lobby.forgetProject(root, entreprise, house.id);
assert.ok(!forgotten.conversations.some((item) => item.projectId === house.id));
assert.strictEqual(lobby.state(root, entreprise).project, null);
assert.ok(fs.existsSync(path.join(root, entreprise, house.id, 'project.json')));

console.log('lobbyChat.test.js ok');
