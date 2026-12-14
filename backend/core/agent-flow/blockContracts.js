/**
 * Contrats des blocs agent.
 * — inputContract / outputContract : forme (champs).
 * — roleContract : loi (fait / ne fait pas / contraintes). Source : bricks/<id>/flow-node.json.
 * Un template se lie à { brickId, version } et remplit les champs du contrat de forme.
 */

const ROLE_FAMILIES = [
  'trigger', 'data', 'action', 'validation', 'visualization', 'ia', 'condition', 'loop', 'output'
];

function asFields(list) {
  return (Array.isArray(list) ? list : []).map((f) => ({
    key: String((f && (f.key || f.id)) || '').trim(),
    label: String((f && (f.label || f.key)) || ''),
    required: !!(f && f.required),
    description: String((f && f.description) || ''),
    type: String((f && f.type) || 'textarea'),
    advanced: !!(f && f.advanced),
    overlay: f && f.overlay === false ? false : true
  })).filter((f) => f.key);
}

function asStringList(list) {
  return (Array.isArray(list) ? list : [])
    .map((s) => String(s || '').trim())
    .filter(Boolean);
}

function outputFieldsOf(brick) {
  if (!brick || typeof brick !== 'object') return [];
  const oc = brick.outputContract && typeof brick.outputContract === 'object'
    ? brick.outputContract
    : {};
  if (Array.isArray(oc.fields) && oc.fields.length) return asFields(oc.fields);
  const ops = brick.operations && typeof brick.operations === 'object' ? brick.operations : {};
  const first = Object.keys(ops).map((k) => ops[k]).find((op) => op && op.outputMessage && Array.isArray(op.outputMessage.fields));
  return asFields(first && first.outputMessage && first.outputMessage.fields);
}

function roleContractOf(brick) {
  if (!brick || typeof brick !== 'object') return null;
  const rc = brick.roleContract && typeof brick.roleContract === 'object'
    ? brick.roleContract
    : {};
  const purpose = String(rc.purpose || '').trim();
  const does = asStringList(rc.does);
  const doesNot = asStringList(rc.doesNot);
  const constraints = asStringList(rc.constraints);
  if (!purpose && !does.length) return null;
  return {
    brickId: String(brick.id || ''),
    name: String(brick.name || brick.id || ''),
    brickVersion: String(brick.version || '1.0.0'),
    version: String(rc.version || '1.0.0'),
    purpose,
    does,
    doesNot,
    constraints
  };
}

function inputContractOf(brick) {
  if (!brick || typeof brick !== 'object') return null;
  const ic = brick.inputContract && typeof brick.inputContract === 'object'
    ? brick.inputContract
    : {};
  const oc = brick.outputContract && typeof brick.outputContract === 'object'
    ? brick.outputContract
    : {};
  return {
    brickId: String(brick.id || ''),
    name: String(brick.name || brick.id || ''),
    brickVersion: String(brick.version || '1.0.0'),
    version: String(ic.version || brick.version || '1.0.0'),
    fields: asFields(ic.fields),
    output: {
      version: String(oc.version || '1.0.0'),
      fields: outputFieldsOf(brick)
    },
    role: roleContractOf(brick)
  };
}

function listBlockInputContracts(registry) {
  const items = registry && typeof registry.list === 'function' ? registry.list() : [];
  return items.map(inputContractOf).filter((c) => c && c.brickId && c.fields.length);
}

function listBlockRoleContracts(registry) {
  const items = registry && typeof registry.list === 'function' ? registry.list() : [];
  return items.map(roleContractOf).filter((c) => c && c.brickId && c.purpose && c.does.length);
}

function getBlockInputContract(registry, brickId) {
  const id = String(brickId || '').trim();
  if (!id || !registry || typeof registry.get !== 'function') return null;
  const brick = registry.get(id);
  if (!brick) return null;
  return inputContractOf(brick);
}

function getBlockRoleContract(registry, brickId) {
  const id = String(brickId || '').trim();
  if (!id || !registry || typeof registry.get !== 'function') return null;
  return roleContractOf(registry.get(id));
}

module.exports = {
  ROLE_FAMILIES,
  asFields,
  asStringList,
  outputFieldsOf,
  roleContractOf,
  inputContractOf,
  listBlockInputContracts,
  listBlockRoleContracts,
  getBlockInputContract,
  getBlockRoleContract
};
