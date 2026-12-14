const assert = require('assert');
const { resolveDataReadProvider } = require('./FamilyDispatch');

assert.equal(resolveDataReadProvider({ provider: 'json' }), 'json');
assert.equal(resolveDataReadProvider({ provider: 'collection' }), 'json');
assert.equal(resolveDataReadProvider({ provider: 'mail', instanceId: 'acc-1' }), 'mail');
assert.equal(resolveDataReadProvider({ provider: 'mail', modelFields: [{ key: 'name' }] }), 'json');
assert.equal(resolveDataReadProvider({ provider: 'mail', instanceId: 'acc-1', modelFields: [{ key: 'name' }] }), 'mail');
assert.equal(resolveDataReadProvider({ provider: '' }), 'json');
assert.equal(resolveDataReadProvider({}), 'json');
assert.equal(
  resolveDataReadProvider({ provider: '', collectionId: 'col-1' }),
  'json'
);
assert.equal(
  resolveDataReadProvider({ provider: 'mail', modelFields: [{ key: 'name' }] }),
  'json'
);
assert.equal(
  resolveDataReadProvider({ provider: '', instanceId: 'acc-1' }),
  'mail'
);

console.log('dataProvider.test.js ok');
