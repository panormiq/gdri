const assert = require('assert');
const { vizNodesForAction, foldVizMapsIntoCompose, composeValueFromMap } = require('./vizMapCompose');

assert.equal(composeValueFromMap('clients.name'), '{{clients.name}}');
assert.equal(composeValueFromMap('{{clients.name}}'), '{{clients.name}}');
assert.equal(composeValueFromMap('', 'Clients'), 'Clients');
assert.equal(composeValueFromMap('__literal__', 'Clients'), 'Clients');

{
  const flow = {
    canvas: {
      nodes: [
        { id: 'viz-1', brickId: 'visualization', config: { map: { title: 'clients.name' }, labelField: 'clients.name' } }
      ]
    }
  };
  const cfg = foldVizMapsIntoCompose(
    { mappedVizIds: ['viz-1'], variables: [], values: {} },
    vizNodesForAction(flow, { mappedVizIds: ['viz-1'] }, {})
  );
  assert.ok(cfg.variables.some((v) => v.key === 'title'));
  assert.equal(cfg.values.title, '{{clients.name}}');
}

{
  const extras = {
    nextNodes: [
      { id: 'viz-2', brickId: 'visualization', config: { label: 'Mon app', map: {} } }
    ]
  };
  const cfg = foldVizMapsIntoCompose(
    { variables: [], values: {} },
    vizNodesForAction({ canvas: { nodes: [] } }, {}, extras)
  );
  assert.equal(cfg.values.title, 'Mon app');
}

console.log('vizMapCompose.test.js ok');
