/**
 * node backend/core/agent-flow/vizInputs.test.js
 */

const assert = require('assert');
const { portsOf, edgeInput } = require('./vizInputs');

const flow = {
  canvas: {
    nodes: [
      {
        id: 'analyse',
        slug: 'analyse',
        brickId: 'ia',
        nextIds: ['cas'],
        nextPortIds: { stream: ['vue'] }
      },
      { id: 'cas', slug: 'cas', brickId: 'condition', nextIds: ['params'] },
      { id: 'params', slug: 'parametres', brickId: 'action', nextIds: ['vue'] },
      { id: 'question', slug: 'question', brickId: 'condition', nextIds: ['vue'] },
      { id: 'vue', slug: 'visualisation', brickId: 'visualization' }
    ]
  }
};

assert.equal(edgeInput(flow.canvas.nodes[0], 'vue'), 'reflexion');
assert.equal(edgeInput(flow.canvas.nodes[2], 'vue'), 'affichage');

const shown = portsOf(flow, flow.canvas.nodes[4], {
  previous: {
    __ns: {
      analyse: { response: 'projet', stream: 'une app' },
      parametres: { response: 'chat, projet' }
    }
  }
});
assert.equal(shown.reflexion, 'une app');
assert.equal(shown.affichage, 'chat, projet');

const reply = portsOf(flow, flow.canvas.nodes[4], {
  message: { text: 'test test' },
  previous: {
    __ns: {
      analyse: { response: '{"affichage":"Bonjour"}', stream: '', affichage: 'Bonjour', vue: 'AffichageMessage' },
      parametres: { response: 'projet projet' }
    }
  }
});
assert.equal(reply.affichage, 'Bonjour');

const suite = portsOf(flow, flow.canvas.nodes[4], {
  message: { text: 'On continue.' },
  previous: {
    __ns: {
      question: { type: 'logic-if-result', condition: true }
    }
  }
});
assert.equal(suite.reflexion, '');
assert.equal(suite.affichage, 'On continue.');

console.log('vizInputs.test.js ok');
