const assert = require('assert');
const { cleanQuery, searchLabel } = require('./searchLabel');
const { listSearches, rememberSearch, keepSearch, removeSearch, DAY_MS } = require('./searchHistory');

function match(doc, filter) {
  return Object.keys(filter).every((key) => {
    const expected = filter[key];
    if (expected && typeof expected === 'object' && !(expected instanceof Date)) {
      if (expected.$lte != null && !(doc[key] <= expected.$lte)) return false;
      if (Object.prototype.hasOwnProperty.call(expected, '$ne') && doc[key] === expected.$ne) return false;
      return expected.$lte != null || Object.prototype.hasOwnProperty.call(expected, '$ne');
    }
    return doc[key] === expected;
  });
}

function memoryDb() {
  const docs = [];
  return {
    collection() {
      return {
        docs,
        createIndex() {
          return Promise.resolve();
        },
        async insertOne(doc) {
          docs.push(doc);
        },
        async findOne(filter) {
          return docs.find((doc) => match(doc, filter)) || null;
        },
        find(filter) {
          let rows = docs.filter((doc) => match(doc, filter));
          const chain = {
            sort(spec) {
              const key = Object.keys(spec)[0];
              const dir = spec[key];
              rows = rows.slice().sort((left, right) => {
                if (left[key] === right[key]) return 0;
                return left[key] > right[key] ? dir : -dir;
              });
              return chain;
            },
            limit(count) {
              rows = rows.slice(0, count);
              return chain;
            },
            toArray() {
              return Promise.resolve(rows.slice());
            }
          };
          return chain;
        },
        async updateOne(filter, update) {
          const doc = docs.find((item) => match(item, filter));
          if (!doc) return { matchedCount: 0 };
          if (update.$set) Object.assign(doc, update.$set);
          return { matchedCount: 1 };
        },
        async deleteOne(filter) {
          const index = docs.findIndex((doc) => match(doc, filter));
          if (index < 0) return { deletedCount: 0 };
          docs.splice(index, 1);
          return { deletedCount: 1 };
        },
        async deleteMany(filter) {
          for (let index = docs.length - 1; index >= 0; index -= 1) {
            if (match(docs[index], filter)) docs.splice(index, 1);
          }
        }
      };
    }
  };
}

async function run() {
  assert.equal(cleanQuery('departement=72&q=menuiserie&page=2'), 'departement=72&q=menuiserie');
  assert.equal(cleanQuery('q=menuiserie&departement=72'), cleanQuery('departement=72&q=menuiserie'));
  assert.equal(searchLabel('q=menuiserie&departement=72&activite=10.71C'), 'menuiserie · 10.71C · 72');

  const db = memoryDb();
  const scope = { entrepriseId: 'e1', userId: 'u1' };
  const start = new Date('2026-11-17T08:00:00.000Z');
  const first = await rememberSearch(db, scope, 'q=menuiserie&departement=72&page=3', start);
  assert.equal(first.saved, false);
  assert.equal(first.label, 'menuiserie · 72');
  assert.equal(new Date(first.expiresAt).getTime() - start.getTime(), DAY_MS);

  const again = await rememberSearch(db, scope, 'departement=72&q=menuiserie', new Date(start.getTime() + 1000));
  assert.equal(again.id, first.id);

  const kept = await keepSearch(db, scope, first.id);
  assert.equal(kept.saved, true);
  assert.equal(kept.expiresAt, null);

  const other = await rememberSearch(db, scope, 'q=boulangerie', start);
  const later = new Date(start.getTime() + DAY_MS + 1000);
  const visible = await listSearches(db, scope, later);
  assert.deepEqual(visible.map((item) => item.id), [kept.id]);

  await removeSearch(db, scope, kept.id);
  const empty = await listSearches(db, scope, later);
  assert.equal(empty.length, 0);
  await assert.rejects(() => removeSearch(db, scope, other.id), /introuvable/);

  console.log('prospect searchHistory OK');
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
