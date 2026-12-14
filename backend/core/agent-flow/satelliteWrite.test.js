const assert = require('assert');
const { splitSatelliteEntry, applySatellitePairWrite } = require('./satelliteWrite');
const { applyCollectionWrite, findExistingDoc } = require('./collectionWrite');

const parentFields = [{ name: 'name' }, { name: 'priority' }];
const satFields = [{ name: 'mail' }, { name: 'note' }];

const split = splitSatelliteEntry(
  { name: 'Devis', priority: 'haute', mail: 'a@b.c', note: 'x', parentElementId: 'ignore' },
  parentFields,
  satFields
);
assert.deepEqual(split.parent, { name: 'Devis', priority: 'haute' });
assert.deepEqual(split.satellite, { mail: 'a@b.c', note: 'x' });

function memoryCol(docs) {
  const data = docs.map((d) => ({ ...d }));
  return {
    _data: data,
    async findOne(q) {
      if (!q || typeof q !== 'object') return null;
      if (q.$or) {
        for (let i = 0; i < q.$or.length; i += 1) {
          const hit = await this.findOne(q.$or[i]);
          if (hit) return hit;
        }
        return null;
      }
      if (q._id != null) return data.find((d) => String(d._id) === String(q._id)) || null;
      if (q.id != null) {
        return data.find((d) => String(d.id) === String(q.id) || String(d._id) === String(q.id)) || null;
      }
      if (q.parentElementId) {
        return data.find((d) => String(d.parentElementId) === String(q.parentElementId)) || null;
      }
      if (q['values.parentElementId']) {
        const want = String(q['values.parentElementId']);
        return data.find((d) => d.values && String(d.values.parentElementId) === want) || null;
      }
      return null;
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

function mockDb(parentCol, satCol) {
  return {
    collection(name) {
      if (String(name).indexOf('collection_data_parent') === 0) return parentCol;
      if (String(name).indexOf('collection_data_sat') === 0) return satCol;
      throw new Error('unknown col ' + name);
    }
  };
}

async function run() {
  const parentData = memoryCol([]);
  const satData = memoryCol([]);
  const parent = { _id: 'parent', fields: parentFields };
  const col = { _id: 'sat', satelliteParentId: 'parent', fields: satFields };
  const db = mockDb(parentData, satData);

  const inserted = await applySatellitePairWrite({
    db,
    col,
    parent,
    writeMode: 'insert',
    entry: { name: 'Devis', mail: 'a@b.c' },
    applyCollectionWrite,
    findExistingDoc
  });
  assert.equal(inserted.written, 'insert');
  assert.equal(parentData._data.length, 1);
  assert.equal(satData._data.length, 1);
  assert.equal(parentData._data[0].name, 'Devis');
  assert.equal(satData._data[0].mail, 'a@b.c');
  assert.equal(String(satData._data[0].parentElementId), String(inserted.elementId));
  assert.equal(inserted.elementId, String(parentData._data[0]._id));

  const updated = await applySatellitePairWrite({
    db,
    col,
    parent,
    writeMode: 'update',
    matchField: 'id',
    matchValue: inserted.elementId,
    entry: { name: 'Devis 2', mail: 'b@c.d' },
    applyCollectionWrite,
    findExistingDoc
  });
  assert.equal(updated.written, 'update');
  assert.equal(parentData._data[0].name, 'Devis 2');
  assert.equal(satData._data[0].mail, 'b@c.d');

  const removed = await applySatellitePairWrite({
    db,
    col,
    parent,
    writeMode: 'delete',
    matchField: 'id',
    matchValue: inserted.elementId,
    entry: {},
    applyCollectionWrite,
    findExistingDoc
  });
  assert.equal(removed.written, 'delete');
  assert.equal(parentData._data.length, 0);
  assert.equal(satData._data.length, 0);
}

run().then(() => {
  console.log('satelliteWrite.test.js ok');
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
