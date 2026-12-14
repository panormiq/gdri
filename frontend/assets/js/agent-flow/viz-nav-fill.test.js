const assert = require('assert');
const fill = require('./viz-nav-fill.js');

assert.equal(fill.fieldValueText(['a', '', 'b']), 'a, b');
assert.equal(fill.fieldValueText('["baratte.a@gmail.com"]'), 'baratte.a@gmail.com');
assert.deepEqual(
  fill.flattenBag({ values: { name: 'Alpha', note: 'x' }, id: '1', name: '' }),
  { name: 'Alpha', note: 'x', id: '1' }
);

const merged = fill.mergeCreatedValues(
  { name: 'Saisi', note: 'Bonjour', mail: 'a@b.c' },
  { elementId: 'abc', values: { id: 'abc' }, items: [{ id: 'abc' }] },
  { id: 'abc', values: { name: '' } }
);
assert.equal(merged.name, 'Saisi', 'la saisie survit si l’écriture ne renvoie pas le champ');
assert.equal(merged.note, 'Bonjour');
assert.equal(merged.mail, 'a@b.c');
assert.equal(merged.id, 'abc');

const writtenWins = fill.mergeCreatedValues(
  { name: 'Saisi' },
  { values: { name: 'Enregistré' } },
  {}
);
assert.equal(writtenWins.name, 'Saisi', 'le formulaire reste la source affichée après créer');

const attrs = {};
const input = {
  tagName: 'INPUT',
  type: 'text',
  value: '',
  getAttribute: function (k) { return attrs[k]; },
  setAttribute: function (k, v) { attrs[k] = v; },
  removeAttribute: function (k) { delete attrs[k]; }
};
fill.fillControl(input, 'Rezqr');
assert.equal(input.value, 'Rezqr');
assert.equal(attrs.value, 'Rezqr', 'innerHTML doit voir l’attribut value');

const ta = {
  tagName: 'TEXTAREA',
  type: 'textarea',
  value: '',
  textContent: '',
  getAttribute: function () { return null; },
  setAttribute: function () {},
  removeAttribute: function () {}
};
fill.fillControl(ta, 'Bloc note');
assert.equal(ta.textContent, 'Bloc note', 'textarea : le HTML garde le texte');

console.log('viz-nav-fill.test.js ok');
