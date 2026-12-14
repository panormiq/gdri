const assert = require('assert');
const {
  MAX_HOME_SHORTCUTS,
  sanitizeHomeShortcutIds,
  readHomeShortcuts
} = require('./homeShortcuts');

assert.deepEqual(
  sanitizeHomeShortcutIds(['UGAP', 'ugap', 'bad id', '', 'annuaire']),
  ['ugap', 'annuaire']
);
assert.equal(
  sanitizeHomeShortcutIds(Array.from({ length: 20 }, (_, i) => 'app-' + i)).length,
  MAX_HOME_SHORTCUTS
);
assert.deepEqual(sanitizeHomeShortcutIds('ugap'), []);
assert.deepEqual(readHomeShortcuts({}), { ids: [], configured: false });
assert.deepEqual(readHomeShortcuts({ homeAppShortcuts: [] }), { ids: [], configured: true });
assert.deepEqual(readHomeShortcuts({ homeAppShortcuts: ['Parc', 'parc'] }), { ids: ['parc'], configured: true });

console.log('homeShortcuts.test.js ok');
