/**
 * Un projet neuf n'a que A0.
 * Fichier : backend/core/project/projectStore.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { createProject, deleteProject, listProjects, readNode, readProject, setProjectLlm, setScenarioFlow } = require('./projectStore');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-project-'));
const entreprise = 'ent-test';

const created = createProject(root, entreprise, 'Site vitrine');
assert.strictEqual(created.name, 'Site vitrine');
assert.strictEqual(listProjects(root, entreprise).length, 1);

const a0 = readNode(root, entreprise, created.id, 'A0');
assert.strictEqual(a0.parent, null);
assert.strictEqual(a0.contract.title, 'Site vitrine');
assert.strictEqual(a0.dialogue.next, null);
assert.throws(() => require('./projectStore').replyToNode(root, entreprise, created.id, 'A0', 'Écrire le plan.'), /Rien à demander/);

const a0Dir = path.join(root, entreprise, created.id, 'A0');
assert.ok(fs.existsSync(path.join(a0Dir, 'A0.md')));
assert.ok(fs.existsSync(path.join(a0Dir, 'A0.json')));
assert.strictEqual(fs.readdirSync(a0Dir).some((name) => name.startsWith('A1-')), false);

assert.throws(() => readNode(root, entreprise, created.id, 'A0/../secret'), /Chemin invalide/);

const dropped = createProject(root, entreprise, 'A jeter');
assert.strictEqual(listProjects(root, entreprise).length, 2);
deleteProject(root, entreprise, dropped.id);
assert.strictEqual(listProjects(root, entreprise).length, 1);
assert.strictEqual(fs.existsSync(path.join(root, entreprise, dropped.id)), false);
setProjectLlm(root, entreprise, created.id, 'srv:aaaaaaaaaaaaaaaaaaaaaaaa:qwen2.5-coder:7b');
assert.strictEqual(readProject(root, entreprise, created.id).llmId, 'srv:aaaaaaaaaaaaaaaaaaaaaaaa:qwen2.5-coder:7b');
assert.throws(() => setProjectLlm(root, entreprise, created.id, '../secret'), /invalide/);
const flowId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
assert.strictEqual(setScenarioFlow(root, entreprise, created.id, flowId).scenarioFlowId, flowId);
assert.strictEqual(readProject(root, entreprise, created.id).scenarioFlowId, flowId);
assert.strictEqual(setScenarioFlow(root, entreprise, created.id, '').scenarioFlowId, '');
assert.strictEqual(readProject(root, entreprise, created.id).scenarioFlowId, undefined);
assert.throws(() => setScenarioFlow(root, entreprise, created.id, 'pas-un-agent'), /invalide/);

assert.throws(() => deleteProject(root, entreprise, dropped.id), /introuvable/);
assert.throws(() => readNode(root, entreprise, dropped.id, 'A0'), /introuvable/);

console.log('projectStore.test.js ok');
