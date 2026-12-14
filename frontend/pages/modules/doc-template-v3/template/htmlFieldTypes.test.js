const assert = require('assert');

async function run() {
  const {
    FIELD_TYPES,
    fieldTypeHint,
    fieldTypeId,
    fieldTypeLabel,
    fieldTypeOfField,
    fieldTypeSpec
  } = await import('./htmlFieldTypes.js');

  assert.ok(FIELD_TYPES.length >= 14);
  assert.equal(fieldTypeId('Image'), 'image');
  assert.equal(fieldTypeId('TextArea'), 'textarea');
  assert.equal(fieldTypeLabel('boolean'), 'Oui / Non');
  assert.equal(fieldTypeSpec('enum').form.indexOf('Menu déroulant') >= 0, true);
  assert.ok(fieldTypeHint('color').indexOf('Sélecteur de couleur') >= 0);
  assert.equal(fieldTypeOfField({ uiType: 'Couleur' }), 'color');
  assert.equal(fieldTypeOfField({ type: 'tags' }), 'array');
  const ids = FIELD_TYPES.map((t) => t.id);
  ['text', 'textarea', 'number', 'boolean', 'date', 'datetime', 'url', 'image', 'file', 'color', 'enum', 'array', 'connection', 'secret']
    .forEach((id) => assert.ok(ids.indexOf(id) >= 0, id));
  console.log('htmlFieldTypes.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
