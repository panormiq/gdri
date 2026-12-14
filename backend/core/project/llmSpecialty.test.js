/**
 * Le nom du modèle donne sa spécialité.
 * Fichier : backend/core/project/llmSpecialty.test.js
 */

const assert = require('assert');
const { specialtiesFor } = require('./llmSpecialty');

function ids(name, model) {
  return specialtiesFor(name, model).map((item) => item.id);
}

assert.deepStrictEqual(ids('qwen2.5-coder', 'qwen2.5-coder:7b'), ['code']);
assert.deepStrictEqual(ids('DeepSeek R1', 'deepseek-r1'), ['raisonnement']);
assert.deepStrictEqual(ids('Flux', 'flux-dev'), ['image']);
assert.deepStrictEqual(ids('LLaVA', 'llava:13b'), ['vision']);
assert.deepStrictEqual(ids('Mistral', 'mistral:latest'), ['texte']);
assert.deepStrictEqual(ids('Codestral', 'codestral'), ['code']);

console.log('llmSpecialty.test.js ok');
