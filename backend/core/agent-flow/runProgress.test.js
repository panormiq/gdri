const assert = require('assert');
const { summarizeOutput } = require('./runProgress');

const preview = summarizeOutput({
  type: 'output-result',
  success: true,
  provider: 'collection',
  writeMode: 'insert',
  elementId: '6a8d49b237fed2bf92af7399',
  id: '6a8d49b237fed2bf92af7399',
  name: 'commercial',
  items: [{ id: '6a8d49b237fed2bf92af7399', name: 'commercial' }],
  itemsCount: 1,
  body: 'créé · commercial'
});
assert.equal(preview.empty, false);
assert.equal(preview.writeMode, 'insert');
assert.equal(preview.itemsCount, 1);
assert.equal(preview.items[0].cells.name, 'commercial');
assert.equal(preview.collectionName, null);

const written = summarizeOutput({
  type: 'output-result',
  success: true,
  provider: 'collection',
  writeMode: 'insert',
  collectionName: 'Intentions',
  collectionId: 'col-1',
  elementId: 'abc',
  values: { id: 'abc', name: 'rezqr', mail: 'a@b.c' },
  items: [{ id: 'abc', name: 'rezqr', mail: 'a@b.c' }],
  itemsCount: 1,
  body: 'créé · rezqr'
});
assert.equal(written.collectionName, 'Intentions');
assert.equal(written.values.name, 'rezqr');
assert.equal(written.values.mail, 'a@b.c');
assert.equal(written.writeMode, 'insert');
assert.equal(written.empty, false);
assert.equal(written.items[0].cells.mail, 'a@b.c');

const silent = summarizeOutput({
  type: 'output-result',
  success: true,
  provider: 'collection',
  writeMode: 'update',
  elementId: 'abc'
});
assert.equal(silent.empty, false);
assert.equal(silent.writeMode, 'update');
assert.equal(silent.elementId, 'abc');

const trig = summarizeOutput({
  type: 'trigger-event',
  success: true,
  __vizOp: 'create',
  values: { name: 'commercial', priority: 'medium', mail: 'a@b.c' },
  name: 'commercial',
  priority: 'medium',
  items: [{ name: 'commercial', priority: 'medium', mail: 'a@b.c', definition: 'Demande' }],
  itemsCount: 1
});
assert.equal(trig.empty, false);
assert.equal(trig.vizOp, 'create');
assert.equal(trig.values.name, 'commercial');
assert.equal(trig.items[0].cells.priority, 'medium');
assert.equal(trig.items[0].cells.mail, 'a@b.c');

const mailList = summarizeOutput({
  type: 'trigger-event',
  __vizOp: 'save',
  values: { mail: ['a@b.c', 'b@c.d'] },
  items: [{ mail: ['a@b.c', 'b@c.d'] }],
  itemsCount: 1
});
assert.equal(mailList.values.mail, 'a@b.c, b@c.d');
assert.equal(mailList.items[0].cells.mail, 'a@b.c, b@c.d');

const vizClick = summarizeOutput({
  type: 'visualization',
  success: true,
  __vizOp: 'create',
  values: { name: 'rezqr', mail: 'a@b.c' },
  items: [{ name: 'rezqr', mail: 'a@b.c', __vizOp: 'create' }],
  itemsCount: 1,
  __incomingTables: [{ slug: 'collection', itemsCount: 5, items: [] }]
});
assert.equal(vizClick.vizOp, 'create');
assert.equal(vizClick.values.name, 'rezqr');
assert.equal(vizClick.itemsCount, 1);
assert.equal(vizClick.tables.filter((t) => t.role === 'in').length, 1);

const { buildBlockIoDebug } = require('./runProgress');
const colDebug = buildBlockIoDebug({
  provider: 'collection',
  writeMode: 'insert',
  collectionName: 'Intentions',
  elementId: 'abc',
  success: true,
  values: { name: 'rezqr' },
  items: [{ id: 'abc', name: 'rezqr' }],
  body: 'créé · rezqr'
}, 'output', null);
assert.equal(colDebug.request.writeMode, 'insert');
assert.equal(colDebug.request.values.name, 'rezqr');
assert.equal(colDebug.response.elementId, 'abc');
assert.equal(colDebug.response.email_id, undefined);

const writtenLive = summarizeOutput({
  type: 'output-result',
  success: true,
  provider: 'collection',
  writeMode: 'delete',
  elementId: 'del-1',
  deleted: true,
  body: 'supprimé'
});
assert.ok(writtenLive.debug);
assert.equal(writtenLive.debug.response.deleted, true);
assert.equal(writtenLive.debug.response.elementId, 'del-1');

console.log('runProgress.test.js ok');
