const assert = require('assert');
const { ObjectId } = require('mongodb');
const { ProgramBlueprintService } = require('./ProgramBlueprintService');

function same(left, right) {
  return String(left) === String(right);
}

function matches(document, query) {
  return Object.keys(query || {}).every((key) => {
    if (key === '_id') return same(document._id, query._id);
    return document[key] === query[key];
  });
}

class MemoryCollection {
  constructor() {
    this.documents = [];
  }

  async createIndex() {
    return 'ok';
  }

  find(query) {
    const documents = this.documents.filter((document) => matches(document, query));
    return {
      sort() {
        return {
          async toArray() {
            return documents.slice();
          }
        };
      }
    };
  }

  async findOne(query) {
    return this.documents.find((document) => matches(document, query)) || null;
  }

  async insertOne(document) {
    const stored = { ...document, _id: new ObjectId() };
    this.documents.push(stored);
    return { insertedId: stored._id };
  }

  async updateOne(query, update) {
    const index = this.documents.findIndex((document) => matches(document, query));
    if (index < 0) return { modifiedCount: 0 };
    this.documents[index] = { ...this.documents[index], ...(update.$set || {}) };
    return { modifiedCount: 1 };
  }

  async deleteOne(query) {
    const index = this.documents.findIndex((document) => matches(document, query));
    if (index < 0) return { deletedCount: 0 };
    this.documents.splice(index, 1);
    return { deletedCount: 1 };
  }
}

async function run() {
  const collection = new MemoryCollection();
  const service = new ProgramBlueprintService({
    getCollection(name) {
      assert.equal(name, 'program_blueprints');
      return collection;
    }
  });

  await service.ensureIndexes();
  const created = await service.create('entity-1', {
    name: 'Portail client',
    purpose: 'Suivre les commandes'
  }, 'user-1');
  assert.ok(created._id);
  assert.equal(created.revision, 1);
  assert.equal(created.entrepriseId, 'entity-1');

  const listed = await service.list('entity-1');
  assert.equal(listed.length, 1);
  assert.equal((await service.list('other')).length, 0);

  const rootId = created.canvas.nodes[0].id;
  const applied = await service.applyOperations(created._id, 'entity-1', [{
    operation: 'createNode',
    node: { id: 'frontend', type: 'surface', parentId: rootId, name: 'Frontend' }
  }], 1);
  assert.equal(applied.blueprint.revision, 2);
  assert.ok(applied.blueprint.canvas.nodes.some((node) => node.id === 'frontend'));

  await assert.rejects(
    service.applyOperations(created._id, 'entity-1', [{
      operation: 'setTechnology',
      nodeId: 'frontend',
      technology: 'React'
    }], 1),
    (error) => error.statusCode === 409
  );

  const replaced = await service.replace(created._id, 'entity-1', {
    ...applied.blueprint,
    description: 'Description mise à jour'
  }, 2);
  assert.equal(replaced.revision, 3);
  assert.equal(replaced.description, 'Description mise à jour');

  assert.equal(await service.remove(created._id, 'other'), false);
  assert.equal(await service.remove(created._id, 'entity-1'), true);
  assert.equal(await service.getById(created._id, 'entity-1'), null);
}

run()
  .then(() => console.log('ProgramBlueprintService.test.js ok'))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
