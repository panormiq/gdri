const assert = require('assert');
const {
  appendVariableSection,
  appendVariableShape,
  variableBody,
  readyPromptVars
} = require('./promptVariables');

const list = [{
  object: 'reponse',
  key: 'nom',
  text: 'détermine à quel schéma le {text} correspond\n{{#schemas}}{{nom}}{{/schemas}}'
}];

const body = variableBody(list);
assert.ok(!body.includes('"reponse"'));
assert.equal(body.split('{{#schemas}}').length - 1, 1);

const shaped = appendVariableShape('Réponds directement en JSON.\n- affichage : Bonjour', list);
assert.ok(shaped.endsWith('{"reponse":{"nom":""}}'));
assert.ok(!shaped.slice(shaped.lastIndexOf('Inclus aussi')).includes('schemas'));
assert.ok(shaped.includes('affichage'));
assert.equal(appendVariableShape(shaped, list), shaped);

const sent = appendVariableSection('détermine reponse.nom', list);
assert.ok(sent.indexOf('détermine reponse.nom') === 0);
assert.ok(sent.includes('--- Variables ---\nreponse.nom\n'));
assert.equal(sent.split('{{#schemas}}').length - 1, 1);
assert.equal(appendVariableSection(sent, list), sent);

const mixedVars = [
  { object: 'reponse', key: 'nom', text: 'question schéma' },
  { object: 'ia', key: 'titre', text: 'question titre' },
  { object: 'vue', key: 'x', text: 'ignoré' }
];
const mixed = variableBody(mixedVars);
assert.ok(mixed.includes('reponse.nom\nquestion schéma'));
assert.ok(mixed.includes('ia.titre\nquestion titre'));
assert.ok(!mixed.includes('ignoré'));
assert.ok(appendVariableShape('', mixedVars).includes('{"reponse":{"nom":""},"ia":{"titre":""}}'));
assert.ok(!appendVariableShape('', mixedVars).includes('ignoré'));

assert.equal(appendVariableSection('prompt seul', [{ object: 'reponse', key: 'nom', text: '  ' }]), 'prompt seul');
assert.deepEqual(readyPromptVars([{ object: 'ia', key: 'Nom du cas', text: 'q' }]), [
  { object: 'ia', key: 'nom_du_cas', text: 'q' }
]);

console.log('promptVariables ok');
