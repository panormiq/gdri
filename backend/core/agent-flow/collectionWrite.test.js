const assert = require('assert');
const {
  normalizeWriteMode,
  normalizeReadMode,
  normalizeMatchField,
  rowMatches,
  filterCollectionRows,
  resolveCollectionMatchValue,
  applyCollectionWrite,
  resolveWriteCollectionConfig,
  collectionHintFromFlow,
  bindCollectionIdOnNodes,
  isSeedJsonData,
  resolveJsonCollectionRef,
  collectionSlugForFlow,
  persistCollectionBindingsPatch,
  collectionPersistSet,
  runningWriteAction,
  mergeIncomingWriteMap
} = require('./collectionWrite');

assert.equal(normalizeWriteMode(''), 'insert');
assert.equal(normalizeWriteMode('upsert'), 'upsert');
assert.equal(normalizeWriteMode('update'), 'update');
assert.equal(normalizeWriteMode('remove'), 'delete');
assert.equal(normalizeWriteMode('merge'), 'insert');
assert.equal(normalizeReadMode('one'), 'one');
assert.equal(normalizeReadMode(''), 'all');

assert.equal(normalizeMatchField({ writeMode: 'upsert' }), 'sourceRef');
assert.equal(normalizeMatchField({ writeMode: 'update' }), 'id');
assert.equal(normalizeMatchField({ writeMode: 'insert' }), '');
assert.equal(normalizeMatchField({ matchField: 'name', writeMode: 'upsert' }), 'name');

const sav = { id: 'a1', name: 'réclamation', mail: ['sav@x.fr'] };
const devis = { id: 'a2', name: 'devis', mail: ['com@x.fr'] };
assert.equal(rowMatches(sav, 'id', 'a1'), true);
assert.equal(rowMatches(sav, 'name', 'Réclamation'), true);
assert.equal(rowMatches(sav, 'name', 'devis'), false);

const all = filterCollectionRows([sav, devis], '', '', 'all');
assert.equal(all.length, 2);
const one = filterCollectionRows([sav, devis], '', '', 'one');
assert.equal(one.length, 1);
assert.equal(one[0].name, 'réclamation');
const byName = filterCollectionRows([sav, devis], 'name', 'devis', 'all');
assert.equal(byName.length, 1);
assert.equal(byName[0].id, 'a2');

function mockExec(bag) {
  return {
    readContextField(context, path) {
      const prev = (context && context.previous) || bag || {};
      if (Object.prototype.hasOwnProperty.call(prev, path)) return prev[path];
      if (path.indexOf('.') >= 0) {
        const i = path.indexOf('.');
        const root = prev[path.slice(0, i)];
        if (root && typeof root === 'object') return root[path.slice(i + 1)];
      }
      return undefined;
    }
  };
}

{
  const exec = mockExec({ id: 'a1', name: 'sav' });
  const ctx = { previous: { id: 'a1', name: 'sav' } };
  assert.equal(resolveCollectionMatchValue(exec, { matchValue: 'x' }, ctx, 'name'), 'x');
  assert.equal(resolveCollectionMatchValue(exec, {}, ctx, 'id'), 'a1');
  assert.equal(resolveCollectionMatchValue(exec, {}, ctx, 'name'), 'sav');
  assert.equal(resolveCollectionMatchValue(exec, {}, ctx, ''), '');
}

function memoryCol(docs) {
  const data = docs.map((d) => ({ ...d }));
  return {
    _data: data,
    async findOne(q) {
      return data.find((d) => String(d._id) === String(q._id)) || null;
    },
    async insertOne(doc) {
      const _id = 'n' + data.length;
      data.push({ ...doc, _id });
      return { insertedId: _id };
    },
    async updateOne(q, u) {
      const d = data.find((x) => String(x._id) === String(q._id));
      if (d && u.$set) Object.assign(d, u.$set);
      return { modifiedCount: d ? 1 : 0 };
    },
    async deleteOne(q) {
      const i = data.findIndex((x) => String(x._id) === String(q._id));
      if (i < 0) return { deletedCount: 0 };
      data.splice(i, 1);
      return { deletedCount: 1 };
    }
  };
}

async function runWrites() {
  const col = memoryCol([{ _id: 'a1', name: 'sav', mail: ['old@x.fr'] }]);
  const inserted = await applyCollectionWrite(col, {
    writeMode: 'insert',
    entry: { name: 'devis', mail: ['com@x.fr'] }
  });
  assert.equal(inserted.written, 'insert');
  assert.equal(col._data.length, 2);
  assert.equal(col._data[1].name, 'devis');
  assert.equal(col._data[1].values.name, 'devis');

  const updated = await applyCollectionWrite(col, {
    writeMode: 'update',
    existing: col._data[0],
    entry: { mail: ['new@x.fr'] }
  });
  assert.equal(updated.written, 'update');
  assert.deepEqual(col._data[0].mail, ['new@x.fr']);

  const upserted = await applyCollectionWrite(col, {
    writeMode: 'upsert',
    existing: col._data[0],
    entry: { name: 'sav', mail: ['both@x.fr'] }
  });
  assert.equal(upserted.written, 'update');
  assert.equal(col._data[0].mail[0], 'both@x.fr');

  const created = await applyCollectionWrite(col, {
    writeMode: 'upsert',
    existing: null,
    entry: { name: 'info', mail: ['info@x.fr'] }
  });
  assert.equal(created.written, 'insert');
  assert.equal(col._data.length, 3);

  const removed = await applyCollectionWrite(col, {
    writeMode: 'delete',
    existing: col._data[1]
  });
  assert.equal(removed.written, 'delete');
  assert.equal(col._data.length, 2);

  let threw = false;
  try {
    await applyCollectionWrite(col, { writeMode: 'update', existing: null, entry: { name: 'x' } });
  } catch (err) {
    threw = /mettre à jour/.test(err.message);
  }
  assert.ok(threw, 'update sans ligne doit échouer');
}

{
  const logos = {
    provider: 'json',
    modelName: 'Logos',
    modelFields: [
      { key: 'name', label: 'Nom' },
      { key: 'url', label: 'URL' }
    ],
    modelRows: [{ name: 'Bleu', url: 'x' }]
  };
  const elements = {
    provider: 'json',
    modelName: 'Éléments',
    modelFields: [
      { key: 'name', label: 'Titre' },
      { key: 'logo', label: 'Logo' },
      { key: 'note', label: 'Note' }
    ],
    modelRows: []
  };
  assert.equal(isSeedJsonData(logos), true);
  assert.equal(isSeedJsonData(elements), false);
  const flow = {
    canvas: {
      nodes: [
        { brickId: 'data', config: logos },
        { brickId: 'data', config: elements },
        { brickId: 'output', config: { provider: 'collection', writeMode: 'insert' } }
      ]
    }
  };
  const hint = collectionHintFromFlow(flow);
  assert.equal(hint.modelName, 'Éléments');
  const resolved = resolveWriteCollectionConfig(flow, { provider: 'collection' }, {});
  assert.equal(resolved.modelName, 'Éléments');
  assert.equal(resolved.modelFields.length, 3);
  const nodes = [
    { brickId: 'data', config: { ...logos } },
    { brickId: 'data', config: { ...elements, modelFields: elements.modelFields.slice() } },
    { brickId: 'output', config: { provider: 'collection', modelName: 'Éléments', modelFields: elements.modelFields.slice() } }
  ];
  const bound = bindCollectionIdOnNodes(nodes, 'col-1', 'agent-elements', elements);
  assert.equal(bound, true);
  assert.equal(nodes[0].config.collectionId, undefined);
  assert.equal(nodes[1].config.collectionId, 'col-1');
  assert.equal(nodes[2].config.collectionId, 'col-1');
  assert.equal(nodes[1].config.collectionNamespace, 'agent-elements');

  const loose = { brickId: 'data', config: { provider: 'json', modelName: 'Éléments' } };
  bindCollectionIdOnNodes([loose], 'col-2', 'ns-2', { modelName: 'Éléments' });
  assert.equal(loose.config.collectionId, 'col-2');

  const stray = { brickId: 'data', config: { provider: '' } };
  bindCollectionIdOnNodes([stray], 'col-3', 'ns-3', { modelName: 'Éléments' });
  assert.equal(stray.config.collectionId, undefined);

  const fromOut = resolveJsonCollectionRef({
    canvas: {
      nodes: [
        { brickId: 'data', config: { provider: 'json', modelName: 'Éléments', modelFields: elements.modelFields } },
        { brickId: 'output', config: { provider: 'collection', collectionId: 'out-col', modelName: 'Éléments' } }
      ]
    }
  }, { provider: 'json', modelName: 'Éléments', modelFields: elements.modelFields });
  assert.equal(fromOut.collectionId, 'out-col');

  const fromBind = resolveJsonCollectionRef(
    { collectionBindings: { default: 'bind-col' } },
    { provider: 'json', modelName: 'Éléments', modelFields: elements.modelFields }
  );
  assert.equal(fromBind.collectionId, 'bind-col');

  const slugFlow = { _id: 'abcdef1234567890abcd' };
  const fromSlug = resolveJsonCollectionRef(slugFlow, {
    provider: 'json',
    modelName: 'Éléments',
    modelFields: elements.modelFields
  });
  assert.equal(fromSlug.collectionNamespace, collectionSlugForFlow(slugFlow, 'Éléments'));

  const logosRef = resolveJsonCollectionRef(
    { collectionBindings: { default: 'bind-col' } },
    logos
  );
  assert.equal(logosRef.collectionId, '');

  const persistPatch = persistCollectionBindingsPatch(
    { collectionBindings: {} },
    'col-9',
    'agent-elements',
    { modelName: 'Éléments' }
  );
  assert.equal(persistPatch.collectionBindings.default, 'col-9');
  assert.equal(persistPatch.canvas, undefined);
  assert.equal(persistPatch.steps, undefined);
  assert.equal(persistPatch.updatedAt, undefined);

  const persistDoc = {
    canvas: {
      nodes: [
        { brickId: 'data', config: { provider: 'json', modelName: 'Logos', modelRows: [{ name: 'Bleu' }] } },
        { brickId: 'data', config: { ...elements, modelFields: elements.modelFields.slice() } },
        { brickId: 'output', config: { provider: 'collection', modelName: 'Éléments', modelFields: elements.modelFields.slice() } }
      ]
    },
    collectionBindings: {}
  };
  const persistSet = collectionPersistSet(persistDoc, 'col-9', 'agent-elements', elements);
  assert.equal(persistSet.collectionBindings.default, 'col-9');
  assert.equal(persistSet.canvas.nodes[1].config.collectionId, 'col-9');
  assert.equal(persistSet.canvas.nodes[0].config.collectionId, undefined, 'seed logos non lié');
}

{
  const flow = {
    canvas: {
      nodes: [
        {
          brickId: 'action',
          slug: 'creer',
          nextIds: ['node-out'],
          config: {
            outputMaps: {
              'node-out': {
                functionId: 'collection.insert',
                openKeys: ['name', 'definition', 'priority', 'mail'],
                values: {
                  name: '{{creer.name}}',
                  definition: '{{creer.definition}}',
                  priority: '{{creer.priority}}',
                  mail: '{{creer.mail}}'
                }
              }
            }
          }
        },
        { id: 'node-out', brickId: 'output', config: { provider: 'collection', writeMode: 'insert' } }
      ]
    }
  };
  const merged = mergeIncomingWriteMap(flow, 'node-out', { provider: 'collection', mapping: {} });
  assert.equal(merged.mapping.name, 'creer.name');
  assert.equal(merged.mapping.mail, 'creer.mail');
  assert.deepEqual(merged.modelFields.map((f) => f.key), ['name', 'definition', 'priority', 'mail']);
}

{
  const flow = {
    canvas: {
      nodes: [
        {
          id: 'act-create',
          brickId: 'action',
          slug: 'creer',
          nextIds: ['node-out'],
          config: {
            outputMaps: {
              'node-out': {
                functionId: 'collection.insert',
                openKeys: ['name', 'mail'],
                values: { name: '{{creer.name}}', mail: '{{creer.mail}}' }
              }
            }
          }
        },
        {
          id: 'act-delete',
          brickId: 'action',
          slug: 'supprimer',
          nextIds: ['node-out'],
          config: {
            outputMaps: {
              'node-out': {
                functionId: 'collection.delete',
                openKeys: ['id', 'matchValue'],
                values: { id: '{{supprimer.id}}', matchValue: '{{supprimer.id}}' }
              }
            }
          }
        },
        { id: 'node-out', brickId: 'output', config: { provider: 'collection', writeMode: 'delete' } }
      ]
    }
  };
  const ctx = { previous: { __nsOrder: ['creer'] } };
  assert.equal(runningWriteAction(flow, 'node-out', ctx).slug, 'creer');
  const merged = mergeIncomingWriteMap(flow, 'node-out', { provider: 'collection', mapping: {} }, ctx);
  assert.equal(merged.mapping.name, 'creer.name');
  assert.equal(merged.mapping.id, undefined);

  const delCtx = { previous: { __vizOp: 'delete', __nsOrder: ['creer'] } };
  assert.equal(runningWriteAction(flow, 'node-out', delCtx).slug, 'supprimer');
  const delMerged = mergeIncomingWriteMap(
    flow,
    'node-out',
    { provider: 'collection', writeMode: 'insert', mapping: {} },
    delCtx
  );
  assert.equal(delMerged.mapping.id, 'supprimer.id');
  assert.equal(delMerged.mapping.name, undefined);
}

runWrites().then(() => {
  console.log('collectionWrite.test.js ok');
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
