/**
 * A0 découpe. A1 cite la techno.
 * Fichier : backend/core/project/autocreationProject.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { writeAutocreation, FRONT_LINE, DECISION_REASON } = require('./autocreationProject');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-auto-'));
writeAutocreation(root, 'ent-test');
const base = path.join(root, 'ent-test', 'autocreation', 'A0');

const cahier = fs.readFileSync(path.join(base, 'A0.md'), 'utf8');
assert.ok(cahier.includes('multi-agent'));
assert.ok(cahier.includes('fichiers de contrat'));
assert.ok(cahier.includes('recruteur'));
assert.ok(!cahier.includes('Décision 1'));
assert.strictEqual(fs.existsSync(path.join(base, 'architecture')), false);

const frontArch = fs.readFileSync(path.join(base, 'A00', 'architecture', 'architecture.md'), 'utf8');
const decision = fs.readFileSync(path.join(base, 'A00', 'decisions', '001-ecriture.md'), 'utf8');
assert.ok(frontArch.includes(FRONT_LINE));
assert.ok(decision.includes(DECISION_REASON));
const frontMd = fs.readFileSync(path.join(base, 'A00', 'A00.md'), 'utf8');
assert.ok(frontMd.includes('Automatiser'));
assert.ok(frontMd.includes('connecté'));
assert.ok(frontMd.includes('niveau 3'));
assert.ok(frontMd.includes('On nomme une page'));
assert.ok(!frontMd.includes('segments'));
assert.ok(fs.readFileSync(path.join(base, 'A00', 'A000', 'A000.md'), 'utf8').includes('question ouverte'));
const cut = fs.readFileSync(path.join(base, 'A00', 'decisions', '003-decoupage.md'), 'utf8');
assert.ok(cut.includes('design, structure, fonctions, données'));
assert.ok(cut.includes('ne remplacent pas les pages'));
assert.ok(fs.readFileSync(path.join(base, 'A00', 'A000', 'A000.md'), 'utf8').startsWith('# Liste'));
const editor = fs.readFileSync(path.join(base, 'A00', 'A001', 'A001.md'), 'utf8');
assert.ok(editor.includes('conversation en cours'));
assert.ok(editor.includes('on l\'archive'));
assert.ok(editor.includes('dossier du projet'));
assert.ok(!editor.includes('contrat du dossier'));
const listContract = JSON.parse(fs.readFileSync(path.join(base, 'A00', 'A000', 'A000.json'), 'utf8'));
assert.strictEqual(listContract.title, 'Liste');
const site = fs.readFileSync(path.join(base, 'workflows', 'site-web.md'), 'utf8');
assert.ok(site.includes('## 1. Idée et objectifs'));
assert.ok(site.includes('## 12. Maintenir'));
assert.ok(site.includes('Cahier des charges'));
assert.ok(fs.existsSync(path.join(base, 'A01', 'decisions', '002-api.md')));
assert.ok(fs.readFileSync(path.join(base, 'A01', 'A010', 'A010.md'), 'utf8').includes('GET /api/projects'));
assert.strictEqual(fs.existsSync(path.join(base, 'A1-frontend')), false);
const { readNode } = require('./projectStore');
const opened = readNode(root, 'ent-test', 'autocreation', 'A0');
assert.deepStrictEqual(opened.children.map((card) => card.id), ['A00', 'A01']);
const front = readNode(root, 'ent-test', 'autocreation', 'A0/A00');
assert.deepStrictEqual(front.children.map((card) => card.id), ['A000', 'A001']);

console.log('autocreationProject.test.js ok');
