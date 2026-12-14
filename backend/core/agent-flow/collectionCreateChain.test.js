const assert = require('assert');
const {
  collectionFieldsOf,
  isFieldSchemaSource,
  itemRowKeysNotInFields,
  dropItemRowsUsedAsFields,
  proposeCreateActionConfig,
  proposeUpdateActionConfig,
  proposeCreateOutputMapping,
  proposeCreateOutputConfig,
  proposeUpdateOutputConfig,
  proposeDeleteActionConfig,
  proposeDeleteOutputConfig
} = require('./collectionCreateChain');

const col = {
  config: {
    collectionId: 'col-1',
    modelName: 'Éléments',
    modelFields: [
      { key: 'name', label: 'Titre', type: 'text' },
      { key: 'note', label: 'Note', type: 'textarea' }
    ]
  }
};
const fields = collectionFieldsOf(col);
assert.equal(fields.length, 2);

const action = proposeCreateActionConfig(fields, 'collection');
assert.equal(action.fieldsFrom, 'collection');
assert.deepEqual(action.variables.map((v) => v.key), ['name', 'note']);
assert.equal(action.values.name, '{{name}}');
assert.equal(action.values.note, '{{note}}');

assert.deepEqual(proposeCreateOutputMapping(fields, 'fiche'), {
  name: 'fiche.name',
  note: 'fiche.note'
});

const out = proposeCreateOutputConfig(fields, 'fiche', col);
assert.equal(out.provider, 'collection');
assert.equal(out.writeMode, 'insert');
assert.equal(out.collectionId, 'col-1');
assert.equal(out.mapping.name, 'fiche.name');

const updAction = proposeUpdateActionConfig(fields, 'collection');
assert.ok(updAction.variables.some((v) => v.key === 'id'));
assert.equal(updAction.values.id, '{{id}}');
assert.equal(updAction.values.name, '{{name}}');

const upd = proposeUpdateOutputConfig(fields, 'fiche_modif', col);
assert.equal(upd.writeMode, 'update');
assert.equal(upd.matchField, 'id');
assert.equal(upd.mapping.name, 'fiche_modif.name');
assert.equal(upd.mapping.matchValue, 'fiche_modif.id');

const delAction = proposeDeleteActionConfig('collection');
assert.ok(delAction.variables.some((v) => v.key === 'id'));
const del = proposeDeleteOutputConfig('fiche_suppr', col);
assert.equal(del.writeMode, 'delete');
assert.equal(del.matchField, 'id');
assert.equal(del.mapping.matchValue, 'fiche_suppr.id');

const intentionData = {
  slug: 'donnees',
  config: {
    modelName: 'Intentions',
    modelFields: [
      { key: 'name', label: 'Nom', type: 'text' },
      { key: 'definition', label: 'Définition', type: 'text' },
      { key: 'priority', label: 'Priorité', type: 'enum' },
      { key: 'mail', label: 'mail', type: 'text' }
    ],
    modelRows: [
      { name: 'commercial' },
      { name: 'sav' },
      { name: 'technique' },
      { name: 'administratif' },
      { name: 'generic' }
    ]
  }
};
assert.equal(isFieldSchemaSource(intentionData), false);
assert.equal(isFieldSchemaSource({ slug: 'collection_design', config: { schemaSlug: 'x' } }), true);
assert.deepEqual(itemRowKeysNotInFields(intentionData), [
  'commercial', 'sav', 'technique', 'administratif', 'generic'
]);
const cleaned = dropItemRowsUsedAsFields(
  [
    { key: 'commercial' },
    { key: 'name' },
    { key: 'definition' },
    { key: 'priority' },
    { key: 'mail' }
  ],
  { commercial: '{{commercial}}', name: '{{name}}', mail: '{{mail}}' },
  itemRowKeysNotInFields(intentionData)
);
assert.deepEqual(cleaned.variables.map((v) => v.key), ['name', 'definition', 'priority', 'mail']);
assert.equal(cleaned.values.commercial, undefined);
assert.equal(cleaned.values.name, '{{name}}');
assert.equal(cleaned.values.mail, '{{mail}}');

console.log('collectionCreateChain.test.js ok');
