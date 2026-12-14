const assert = require('assert');
const { foldOutputMapTables } = require('./zoneContracts');

{
  const cfg = {
    variables: [],
    values: {},
    outputMaps: {
      out1: {
        table: true,
        tableSource: 'contacts',
        tableWhere: { key: 'name', from: 'ia.intention' },
        slotMap: { to: 'mail', subject: 'sujet', body: 'text' },
        slotFlags: { to: { explode: true, unique: false } }
      }
    }
  };
  foldOutputMapTables(cfg);
  const to = cfg.variables.find((v) => v.key === 'to');
  assert.ok(to && to.table);
  assert.equal(to.tableSource, 'contacts');
  assert.deepEqual(to.tableColumns, [
    { key: 'mail', as: 'to', explode: true, unique: false },
    { key: 'sujet', as: 'subject', explode: false, unique: false },
    { key: 'text', as: 'body', explode: false, unique: false }
  ]);
}

{
  const rows = [
    { to: 'a@x.fr', subject: 'S1', body: 'B1' },
    { to: 'b@x.fr', subject: 'S2', body: 'B2' }
  ];
  const cfg = {
    variables: [],
    values: {},
    outputMaps: {
      out1: {
        table: true,
        rows,
        slotMap: {}
      }
    }
  };
  foldOutputMapTables(cfg);
  assert.equal(cfg.values.to, rows);
  const to = cfg.variables.find((v) => v.key === 'to');
  assert.ok(to && to.table);
  assert.equal(to.tableSource, '');
}

{
  const cfg = {
    variables: [],
    values: {},
    outputMaps: {
      out1: {
        table: true,
        tableSource: 'contacts',
        slotSource: { to: 'contacts' },
        slotMap: { to: 'mail', subject: 'sujet' },
        slotFlags: { to: { explode: true, unique: false } },
        values: { subject: 'Devis fixe' }
      }
    }
  };
  foldOutputMapTables(cfg);
  const to = cfg.variables.find((v) => v.key === 'to');
  assert.equal(to.tableSource, 'contacts');
  assert.deepEqual(to.tableColumns, [
    { key: 'mail', as: 'to', explode: true, unique: false }
  ]);
}

console.log('zoneContracts.test.js ok');
