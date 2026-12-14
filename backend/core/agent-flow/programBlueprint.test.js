const assert = require('assert');
const {
  NODE_TYPES,
  LINK_TYPES,
  createProgramBlueprint,
  validateProgramBlueprint,
  applyProgramOperations
} = require('./programBlueprint');

assert.ok(NODE_TYPES.includes('surface'));
assert.ok(NODE_TYPES.includes('function'));
assert.ok(LINK_TYPES.includes('http'));

const initial = createProgramBlueprint({
  name: 'Gestion commerciale',
  purpose: 'Gérer les clients et les devis'
});
assert.equal(initial.kind, 'program-blueprint');
assert.equal(initial.canvas.nodes.length, 1);
assert.equal(validateProgramBlueprint(initial).valid, true);

const rootId = initial.canvas.nodes[0].id;
const withSurfaces = applyProgramOperations(initial, [{
  operation: 'createChildren',
  parentId: rootId,
  nodes: [
    { id: 'front', type: 'surface', name: 'Frontend' },
    { id: 'back', type: 'surface', name: 'Backend' }
  ]
}]).blueprint;
assert.equal(withSurfaces.canvas.nodes.length, 3);
assert.equal(withSurfaces.revision, 2);

const withModules = applyProgramOperations(withSurfaces, [
  {
    operation: 'createChildren',
    parentId: 'back',
    nodes: [{ id: 'auth', type: 'module', name: 'Authentification' }]
  },
  {
    operation: 'createChildren',
    parentId: 'auth',
    nodes: [{ id: 'auth-file', type: 'file', name: 'AuthService.js' }]
  },
  {
    operation: 'createChildren',
    parentId: 'auth-file',
    nodes: [{ id: 'login', type: 'function', name: 'login' }]
  },
  {
    operation: 'connectNodes',
    link: { id: 'front-back', from: 'front', to: 'back', kind: 'http' }
  },
  {
    operation: 'setContract',
    linkId: 'front-back',
    contract: { operation: 'POST /login', response: 'AuthToken' }
  },
  {
    operation: 'setTechnology',
    nodeId: 'front',
    technology: 'React'
  }
]).blueprint;

assert.equal(validateProgramBlueprint(withModules).valid, true);
assert.equal(withModules.canvas.links[0].contract.operation, 'POST /login');
assert.equal(withModules.canvas.nodes.find((node) => node.id === 'front').technology, 'React');

assert.throws(() => applyProgramOperations(withModules, [{
  operation: 'moveNode',
  nodeId: 'front',
  parentId: 'auth-file'
}]), /surface ne peut pas être enfant de file/);

assert.throws(() => applyProgramOperations(withModules, [{
  operation: 'createNode',
  node: { id: 'bad-function', type: 'function', parentId: 'back', name: 'bad' }
}]), /function ne peut pas être enfant de surface/);

assert.throws(() => applyProgramOperations(withModules, [{
  operation: 'deleteNode',
  nodeId: rootId
}]), /racine ne peut pas être supprimé/);

const withoutAuth = applyProgramOperations(withModules, [{
  operation: 'deleteNode',
  nodeId: 'auth'
}]).blueprint;
assert.ok(!withoutAuth.canvas.nodes.some((node) => node.id === 'auth-file'));
assert.ok(!withoutAuth.canvas.nodes.some((node) => node.id === 'login'));

console.log('programBlueprint.test.js ok');
