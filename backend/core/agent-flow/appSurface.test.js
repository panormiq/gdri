const assert = require('assert');
const {
  flowHasOpenTrigger,
  flowHasButtonTrigger,
  resolveAppPublished,
  enrichFlowApp
} = require('./appSurface');

const openFlow = {
  trigger: { brickId: 'trigger', config: { mode: 'open', openScope: 'app' } },
  canvas: {
    nodes: [{ id: 't', brickId: 'trigger', kind: 'trigger', config: { mode: 'open', openScope: 'app' } }]
  },
  app: { publish: 'auto', buttonLabel: 'Lancer', pages: [] }
};

assert.equal(flowHasOpenTrigger(openFlow), true);
assert.equal(flowHasButtonTrigger(openFlow), false);
assert.equal(resolveAppPublished(openFlow), false, 'ouverture seule = bouton sur l’agent, pas encore dans Applications');
assert.equal(enrichFlowApp(openFlow).hasUserSurface, true);

const published = enrichFlowApp({
  ...openFlow,
  app: { publish: 'yes', pages: [] }
});
assert.equal(published.hasOpenTrigger, true);
assert.equal(published.appPublished, true);

const play = {
  canvas: {
    nodes: [{ id: 't', brickId: 'trigger', kind: 'trigger', config: { mode: 'button' } }]
  },
  app: { publish: 'auto', pages: [] }
};
assert.equal(flowHasButtonTrigger(play), true);
assert.equal(flowHasOpenTrigger(play), false);

const vizBtn = {
  canvas: {
    nodes: [{
      id: 't',
      brickId: 'trigger',
      kind: 'trigger',
      config: { mode: 'button', buttonTarget: 'node-crud:create' }
    }]
  }
};
assert.equal(flowHasButtonTrigger(vizBtn), false, 'bouton visé = pas le Lancer de la carte');
assert.equal(resolveAppPublished(play), false);

const autoPages = {
  ...openFlow,
  app: { publish: 'auto', pages: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }] }
};
assert.equal(resolveAppPublished(autoPages), false, 'plusieurs pages sans Publier ≠ liste Applications');

console.log('appSurface.test.js ok');
