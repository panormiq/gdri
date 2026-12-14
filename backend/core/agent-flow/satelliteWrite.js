/**
 * Écriture satellite : insert/update/delete va jusqu’à la collection parente.
 * Lecture = join parent ← satellite ; sans ligne parent, le refresh n’affiche rien.
 */

const {
  parentIdOf,
  collectionIdOf,
  parentElementIdOf,
  fieldKeyOf
} = require('../collection-contract/satelliteParent');

function fieldKeySet(fields) {
  const out = new Set();
  (Array.isArray(fields) ? fields : []).forEach((f) => {
    const k = fieldKeyOf(f);
    if (k) out.add(k);
  });
  return out;
}

function splitSatelliteEntry(entry, parentFields, satFields) {
  const parentKeys = fieldKeySet(parentFields);
  const satKeys = fieldKeySet(satFields);
  const parent = {};
  const satellite = {};
  Object.keys(entry && typeof entry === 'object' ? entry : {}).forEach((k) => {
    if (k === 'parentElementId' || k === 'satelliteElementId' || k === 'id' || k === '_id') return;
    if (parentKeys.has(k)) parent[k] = entry[k];
    else if (satKeys.has(k)) satellite[k] = entry[k];
  });
  return { parent, satellite };
}

async function findByParentElementId(dataCol, parentId) {
  const pid = String(parentId || '').trim();
  if (!pid || !dataCol || typeof dataCol.findOne !== 'function') return null;
  return dataCol.findOne({ parentElementId: pid })
    || dataCol.findOne({ 'values.parentElementId': pid });
}

async function applySatellitePairWrite(opts) {
  const writeMode = String((opts && opts.writeMode) || 'insert').toLowerCase();
  const parent = opts && opts.parent;
  const col = opts && opts.col;
  const db = opts && opts.db;
  const applyWrite = opts && opts.applyCollectionWrite;
  const findExisting = opts && opts.findExistingDoc;
  if (!db || !parent || !col || typeof applyWrite !== 'function') {
    throw new Error('Sortie collection : lien satellite incomplet.');
  }
  const parentColId = collectionIdOf(parent) || String(parent._id || '');
  const satColId = collectionIdOf(col) || String(col._id || '');
  const parentData = db.collection(`collection_data_${parentColId}`);
  const satData = db.collection(`collection_data_${satColId}`);
  const split = splitSatelliteEntry(opts.entry, parent.fields, col.fields);
  const spec = {
    now: opts.now,
    flowId: opts.flowId,
    runId: opts.runId,
    sourceRef: opts.sourceRef
  };

  async function insertPair() {
    const parentApplied = await applyWrite(parentData, {
      ...spec,
      writeMode: 'insert',
      entry: split.parent
    });
    const satApplied = await applyWrite(satData, {
      ...spec,
      writeMode: 'insert',
      entry: { ...split.satellite, parentElementId: parentApplied.elementId }
    });
    return {
      written: 'insert',
      elementId: parentApplied.elementId,
      satelliteElementId: satApplied.elementId,
      found: false
    };
  }

  if (writeMode === 'insert') return insertPair();

  const matchField = String((opts && opts.matchField) || 'id').trim() || 'id';
  const matchValue = opts && opts.matchValue;
  let parentExisting = typeof findExisting === 'function'
    ? await findExisting(parentData, matchField, matchValue, opts.flowId)
    : null;
  let satExisting = null;
  if (parentExisting && parentExisting._id) {
    satExisting = await findByParentElementId(satData, parentExisting._id);
  }
  if (!parentExisting) {
    satExisting = typeof findExisting === 'function'
      ? await findExisting(satData, matchField, matchValue, opts.flowId)
      : null;
    const pid = parentElementIdOf(satExisting);
    if (pid && typeof findExisting === 'function') {
      parentExisting = await findExisting(parentData, 'id', pid, opts.flowId);
    }
  }

  if (writeMode === 'delete') {
    if (!parentExisting && !satExisting) {
      throw new Error('Sortie collection : aucune ligne à supprimer (clé introuvable).');
    }
    if (satExisting) {
      await applyWrite(satData, { ...spec, writeMode: 'delete', existing: satExisting });
    }
    if (parentExisting) {
      await applyWrite(parentData, { ...spec, writeMode: 'delete', existing: parentExisting });
    }
    return {
      written: 'delete',
      elementId: String((parentExisting && parentExisting._id) || (satExisting && satExisting._id)),
      found: true
    };
  }

  if (!parentExisting && writeMode === 'update') {
    throw new Error('Sortie collection : aucune ligne à mettre à jour (clé introuvable).');
  }
  if (!parentExisting) return insertPair();

  const parentId = String(parentExisting._id);
  if (Object.keys(split.parent).length) {
    await applyWrite(parentData, {
      ...spec,
      writeMode: 'update',
      existing: parentExisting,
      entry: split.parent
    });
  }
  const satEntry = { ...split.satellite, parentElementId: parentId };
  if (satExisting) {
    await applyWrite(satData, {
      ...spec,
      writeMode: 'update',
      existing: satExisting,
      entry: satEntry
    });
  } else {
    await applyWrite(satData, { ...spec, writeMode: 'insert', entry: satEntry });
  }
  return { written: 'update', elementId: parentId, found: true };
}

module.exports = {
  parentIdOf,
  splitSatelliteEntry,
  findByParentElementId,
  applySatellitePairWrite
};
