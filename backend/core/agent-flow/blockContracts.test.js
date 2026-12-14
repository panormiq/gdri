const assert = require('assert');
const registry = require('./FlowBrickRegistry');
const {
  ROLE_FAMILIES,
  roleContractOf,
  listBlockRoleContracts,
  getBlockRoleContract,
  getBlockInputContract
} = require('./blockContracts');

registry.discover();

const roles = listBlockRoleContracts(registry);
assert.equal(roles.length, ROLE_FAMILIES.length, 'chaque famille a un roleContract');

ROLE_FAMILIES.forEach((id) => {
  const role = getBlockRoleContract(registry, id);
  assert.ok(role, `${id}: roleContract manquant`);
  assert.equal(role.brickId, id);
  assert.ok(role.purpose, `${id}: purpose vide`);
  assert.ok(role.does.length, `${id}: does vide`);
  assert.ok(role.doesNot.length, `${id}: doesNot vide`);
  assert.ok(role.constraints.length, `${id}: constraints vide`);
  assert.ok(role.version, `${id}: version vide`);
});

const ia = getBlockRoleContract(registry, 'ia');
assert.ok(ia.doesNot.some((s) => /mail|facebook|webhook/i.test(s)), 'IA n’émet pas');

const action = getBlockRoleContract(registry, 'action');
assert.ok(action.doesNot.some((s) => /IA/i.test(s)), 'Action n’exécute pas l’IA');
assert.ok(action.doesNot.some((s) => /Sortie|émet/i.test(s)), 'Action n’émet pas');

const validation = getBlockRoleContract(registry, 'validation');
assert.ok(validation.doesNot.some((s) => /quoi/i.test(s)), 'Validation ≠ quoi');
assert.ok(validation.doesNot.some((s) => /où/i.test(s)), 'Validation ≠ où');

const viz = getBlockRoleContract(registry, 'visualization');
assert.ok(viz.doesNot.some((s) => /quoi/i.test(s)), 'Visualisation ≠ quoi');

const output = getBlockRoleContract(registry, 'output');
assert.ok(output.constraints.some((s) => /émettre|réseau/i.test(s)), 'Sortie seule à émettre');

const data = getBlockRoleContract(registry, 'data');
assert.ok(data.doesNot.some((s) => /envoie|N’envoie/i.test(s)), 'Entrées ne sortent pas');

const packed = getBlockInputContract(registry, 'ia');
assert.ok(packed && packed.role && packed.role.purpose === ia.purpose);
assert.ok(packed.fields.some((f) => f.key === 'prompt' && f.required));

assert.equal(roleContractOf(null), null);
assert.equal(roleContractOf({ id: 'x' }), null);
assert.equal(getBlockRoleContract(registry, 'inconnu'), null);

console.log('blockContracts.test.js ok');
