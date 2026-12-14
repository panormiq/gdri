/**
 * Persistance MongoDB des blueprints de programme.
 * Collection séparée des agent_flows : un blueprint n'est jamais exécutable.
 */

const { ObjectId } = require('mongodb');
const {
  createProgramBlueprint,
  normalizeProgramBlueprint,
  validateProgramBlueprint,
  applyProgramOperations
} = require('./programBlueprint');

const COLLECTION = 'program_blueprints';

function objectId(value) {
  const id = String(value || '').trim();
  return ObjectId.isValid(id) && id.length === 24 ? new ObjectId(id) : null;
}

function serviceError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

class ProgramBlueprintService {
  constructor(database) {
    this.database = database;
  }

  collection() {
    return this.database.getCollection(COLLECTION);
  }

  async ensureIndexes() {
    await this.collection().createIndex({ entrepriseId: 1, updatedAt: -1 });
    await this.collection().createIndex({ entrepriseId: 1, status: 1 });
  }

  async list(entrepriseId) {
    return this.collection()
      .find({ entrepriseId: String(entrepriseId) })
      .sort({ updatedAt: -1 })
      .toArray();
  }

  async getById(blueprintId, entrepriseId) {
    const _id = objectId(blueprintId);
    if (!_id) return null;
    return this.collection().findOne({
      _id,
      entrepriseId: String(entrepriseId)
    });
  }

  async create(entrepriseId, payload = {}, createdBy = null) {
    const now = new Date();
    const blueprint = createProgramBlueprint(payload);
    const validation = validateProgramBlueprint(blueprint);
    if (!validation.valid) throw serviceError(validation.errors.join('; '), 400);
    const document = {
      ...validation.blueprint,
      entrepriseId: String(entrepriseId),
      createdBy: createdBy ? String(createdBy) : null,
      createdAt: now,
      updatedAt: now
    };
    const result = await this.collection().insertOne(document);
    return { ...document, _id: result.insertedId };
  }

  async replace(blueprintId, entrepriseId, payload = {}, expectedRevision = null) {
    const current = await this.getById(blueprintId, entrepriseId);
    if (!current) throw serviceError('Blueprint introuvable', 404);
    if (
      expectedRevision != null &&
      Number(expectedRevision) !== Number(current.revision)
    ) {
      throw serviceError('Le blueprint a été modifié dans une autre session', 409);
    }

    const normalized = normalizeProgramBlueprint({
      ...payload,
      revision: Number(current.revision) + 1
    });
    const validation = validateProgramBlueprint(normalized);
    if (!validation.valid) throw serviceError(validation.errors.join('; '), 400);
    const next = {
      ...validation.blueprint,
      entrepriseId: current.entrepriseId,
      createdBy: current.createdBy || null,
      createdAt: current.createdAt,
      updatedAt: new Date()
    };
    delete next._id;

    const result = await this.collection().updateOne(
      {
        _id: current._id,
        entrepriseId: String(entrepriseId),
        revision: current.revision
      },
      { $set: next }
    );
    if (!result.modifiedCount) {
      throw serviceError('Le blueprint a été modifié dans une autre session', 409);
    }
    return { ...next, _id: current._id };
  }

  async applyOperations(
    blueprintId,
    entrepriseId,
    operations,
    expectedRevision = null
  ) {
    const current = await this.getById(blueprintId, entrepriseId);
    if (!current) throw serviceError('Blueprint introuvable', 404);
    if (
      expectedRevision != null &&
      Number(expectedRevision) !== Number(current.revision)
    ) {
      throw serviceError('Le blueprint a été modifié dans une autre session', 409);
    }

    let applied;
    try {
      applied = applyProgramOperations(current, operations);
    } catch (error) {
      throw serviceError(error.message, 400);
    }
    const next = {
      ...applied.blueprint,
      entrepriseId: current.entrepriseId,
      createdBy: current.createdBy || null,
      createdAt: current.createdAt,
      updatedAt: new Date()
    };
    delete next._id;

    const result = await this.collection().updateOne(
      {
        _id: current._id,
        entrepriseId: String(entrepriseId),
        revision: current.revision
      },
      { $set: next }
    );
    if (!result.modifiedCount) {
      throw serviceError('Le blueprint a été modifié dans une autre session', 409);
    }
    return {
      blueprint: { ...next, _id: current._id },
      results: applied.results
    };
  }

  async remove(blueprintId, entrepriseId) {
    const _id = objectId(blueprintId);
    if (!_id) return false;
    const result = await this.collection().deleteOne({
      _id,
      entrepriseId: String(entrepriseId)
    });
    return result.deletedCount > 0;
  }
}

module.exports = {
  COLLECTION,
  ProgramBlueprintService
};
