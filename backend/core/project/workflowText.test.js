/**
 * Le texte d'un workflow se relit tel qu'il est écrit.
 * Fichier : backend/core/project/workflowText.test.js
 */

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { parse, print, read } = require('./workflowText');

const eva = fs.readFileSync(path.join(__dirname, 'text-workflows', 'evdakina.md'), 'utf8').replace(/\r\n/g, '\n');
const parsed = parse(eva);
assert.strictEqual(parsed.title, 'Evdakina');
assert.deepStrictEqual(parsed.steps, [{
  label: 'Définir si on parle d\'un projet existant ou d\'un nouveau',
  ref: 'projet-en-cours'
}]);
assert.strictEqual(print(parsed), eva);

const leaf = read('projet-en-cours');
assert.deepStrictEqual(leaf.doc.entree, [
  'le texte du chat',
  'la liste des projets {objet collection.liste_projet}'
]);
assert.deepStrictEqual(leaf.doc.sortie, ['le projet retenu, ou un nouveau']);
assert.deepStrictEqual(leaf.doc.condition, ['Sous 80 %, une question.']);
assert.strictEqual(print(leaf.doc), leaf.text);
assert.ok(!leaf.text.includes('changer le projet'));

console.log('workflowText.test.js ok');
