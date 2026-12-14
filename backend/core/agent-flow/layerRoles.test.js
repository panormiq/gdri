const assert = require('assert');
const {
  ROLE,
  isConfigSurface,
  configTabFromFlow,
  collectActionFields,
  collectValidationHow,
  publicationOu,
  readSelectedValues,
  hasValidationHow
} = require('./layerRoles');

const flow = {
  palette: { hookSurface: 'panel' },
  canvas: {
    nodes: [
      {
        id: 'a1',
        brickId: 'action',
        slug: 'liste',
        name: 'Préparer liste',
        nextIds: ['v1'],
        config: {
          variables: [
            { key: 'hookId', label: 'Hook', type: 'text' },
            { key: 'label', label: 'Libellé', type: 'text' }
          ],
          values: { hookId: 'tab', label: 'Onglet' }
        }
      },
      {
        id: 'v1',
        brickId: 'validation',
        slug: 'choix_type',
        name: 'Type de validation',
        nextIds: ['z1'],
        config: { fieldType: 'checkbox', commitWhen: 'finish' }
      },
      {
        id: 'z1',
        brickId: 'visualization',
        slug: 'accroche',
        name: 'Accroche config',
        config: { surface: 'configuration' }
      }
    ]
  }
};

assert.equal(ROLE.action, 'quoi');
assert.equal(ROLE.validation, 'comment');
assert.equal(ROLE.visualization, 'ou');
assert.ok(isConfigSurface('configuration'));
assert.ok(isConfigSurface('config'));
assert.ok(!isConfigSurface('tab'));

const quoi = collectActionFields(flow, flow.canvas.nodes[2]);
assert.equal(quoi.length, 2);
assert.equal(quoi[0].key, 'hookId');
assert.equal(quoi[0].value, 'tab');

const how = collectValidationHow(flow, flow.canvas.nodes[2]);
assert.equal(how.fieldType, 'checkbox');
assert.equal(how.commitWhen, 'finish');

const tab = configTabFromFlow(flow);
assert.ok(tab.active);
assert.equal(tab.fields.length, 2);
assert.equal(tab.fields[0].type, 'checkbox');
assert.equal(tab.fields[0].commitWhen, 'finish');
assert.equal(tab.publishSurface.surface, 'panel');

const values = readSelectedValues(flow);
assert.equal(values.hookId, 'tab');
assert.equal(values.label, 'Onglet');

assert.ok(hasValidationHow({ fieldType: 'enum' }));
assert.ok(!hasValidationHow({ subTemplateId: 'agent-design-page-web' }));

const pub = publicationOu({ configuration: { publishSurface: 'modal' } });
assert.equal(pub.surface, 'modal');

const empty = configTabFromFlow({ canvas: { nodes: [{ id: 'z', brickId: 'visualization', config: { surface: 'tab' } }] } });
assert.equal(empty.active, false);
assert.equal(empty.fields.length, 0);

const vizBeforeAction = {
  canvas: {
    nodes: [
      {
        id: 'z2',
        brickId: 'visualization',
        slug: 'vue',
        name: 'Vue',
        nextIds: ['a2'],
        config: { surface: 'configuration' }
      },
      {
        id: 'a2',
        brickId: 'action',
        slug: 'champs',
        name: 'Champs',
        config: {
          variables: [{ key: 'titre', label: 'Titre', type: 'text' }],
          values: { titre: 'Hello' }
        }
      }
    ]
  }
};
const fromFront = collectActionFields(vizBeforeAction, vizBeforeAction.canvas.nodes[0]);
assert.equal(fromFront.length, 1);
assert.equal(fromFront[0].key, 'titre');
const tabFront = configTabFromFlow(vizBeforeAction);
assert.ok(tabFront.active);
assert.equal(tabFront.fields.length, 1);

console.log('layerRoles.test.js ok');
