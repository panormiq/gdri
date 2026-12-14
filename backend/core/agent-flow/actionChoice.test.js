const assert = require('assert');
const {
  normalizeActionChoice,
  fieldChoicesFromConfig,
  choiceValueMissing,
  applyChoiceToResult,
  collectActionChoices,
  groupChoicesByPlace,
  familyChoices,
  choiceWarnings,
  applyChildChoices
} = require('./actionChoice');

assert.equal(normalizeActionChoice({}).mode, 'manual');
assert.equal(normalizeActionChoice({ choice: { mode: 'choice', place: 'onglet', tabName: 'Mails' } }).place, 'tab');
assert.equal(normalizeActionChoice({ choice: { mode: 'choice', place: 'onglet', tabName: 'Mails' } }).tabName, 'Mails');
assert.equal(normalizeActionChoice({ choice: { mode: 'choice' } }).mode, 'choice');

assert.equal(fieldChoicesFromConfig({
  variables: [
    { key: 'sujet', fill: 'manual' },
    { key: 'dest', label: 'Destinataire', fill: 'choice', choice: { sourceId: 'd1', place: 'panel' } }
  ],
  values: { dest: 'uid-1' }
}).length, 1);

assert.equal(choiceValueMissing({
  variables: [{ key: 'dest', fill: 'choice', choice: { sourceId: 'd1' } }]
}), true);
assert.equal(choiceValueMissing({
  variables: [{ key: 'dest', fill: 'choice', choice: { sourceId: 'd1' } }],
  values: { dest: 'uid-1' }
}), false);

const mixed = applyChoiceToResult({ ok: true, zones: { sujet: 'Re:' } }, {
  variables: [
    { key: 'sujet', fill: 'manual' },
    { key: 'dest', fill: 'choice', choice: { sourceId: 'd1', value: 'uid-1', label: 'Facture', place: 'panel' } }
  ],
  values: { dest: 'uid-1', sujet: 'Re:' }
});
assert.equal(mixed.values.dest, 'uid-1');
assert.equal(mixed.zones.dest, 'uid-1');
assert.equal(mixed.zones.sujet, 'Re:');
assert.ok(!mixed.items, 'pas de liste à l’exécution');

const legacy = applyChoiceToResult({ ok: true }, {
  choice: { mode: 'choice', value: 'uid-1', label: 'Facture', place: 'panel' }
});
assert.equal(legacy.chosen, 'uid-1');
assert.equal(legacy.values.chosen, 'uid-1');

const flow = {
  canvas: {
    nodes: [
      {
        id: 'a1', brickId: 'action', name: 'Mail', slug: 'mail_choix',
        config: {
          variables: [
            { key: 'mail', label: 'Mail à traiter', fill: 'choice', choice: { sourceId: 'd1', place: 'panel', expose: true } },
            { key: 'note', label: 'Note', fill: 'manual' }
          ]
        }
      },
      {
        id: 'a2', brickId: 'action', name: 'Compte',
        config: {
          variables: [
            { key: 'compte', label: 'Compte', fill: 'choice', choice: { sourceId: 'd1', place: 'modal', value: 'x', expose: true } }
          ],
          values: { compte: 'x' }
        }
      },
      { id: 'a3', brickId: 'action', config: { variables: [{ key: 'x', fill: 'manual' }] } }
    ]
  }
};

const collected = collectActionChoices(flow);
assert.equal(collected.length, 2);
const grouped = groupChoicesByPlace(collected);
assert.equal(grouped.panel.length, 1);
assert.equal(grouped.modal.length, 1);

const child = {
  _id: 'c1',
  name: 'Enfant',
  canvas: {
    nodes: [{
      id: 'ca', brickId: 'action', name: 'Contact',
      config: {
        variables: [{
          key: 'who', label: 'Contact', fill: 'choice',
          choice: { sourceSlug: 'contacts', place: 'panel', expose: true }
        }]
      }
    }]
  }
};
const family = familyChoices(flow, [child]);
assert.ok(family.some((c) => c.owner === 'child' && c.place === 'panel' && c.fieldKey === 'who'));

const warns = choiceWarnings(flow, [child]);
assert.ok(warns.some((w) => w.label === 'Mail à traiter'));
assert.ok(warns.some((w) => w.owner === 'child'));

const packed = {
  canvas: {
    nodes: [{
      id: 'ca', brickId: 'action',
      config: {
        variables: [{ key: 'who', fill: 'choice', choice: { sourceId: 'd1' } }]
      }
    }]
  }
};
applyChildChoices(packed, { ca: { fields: { who: { value: 'c9', label: 'Ada' } } } });
assert.equal(packed.canvas.nodes[0].config.values.who, 'c9');
assert.equal(packed.canvas.nodes[0].config.variables[0].choice.label, 'Ada');

console.log('actionChoice.test.js ok');
