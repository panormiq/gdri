/**
 * Lien satellite : collection enfant = colonnes en plus d’une collection parente (1-1).
 * Fichier : backend/core/collection-contract/satelliteParent.js
 */

function normalizeDocId(raw) {
  if (raw == null || raw === '') return '';
  if (typeof raw === 'object') {
    if (raw.$oid) return String(raw.$oid);
    if (typeof raw.toHexString === 'function') return raw.toHexString();
    if (raw._bsontype === 'ObjectId' && typeof raw.toString === 'function') {
      return raw.toString();
    }
    if (raw.type === 'Buffer' && Array.isArray(raw.data)) {
      return raw.data.map((b) => Number(b).toString(16).padStart(2, '0')).join('');
    }
    if (raw.buffer && Array.isArray(raw.buffer.data)) {
      return raw.buffer.data.map((b) => Number(b).toString(16).padStart(2, '0')).join('');
    }
  }
  const s = String(raw).trim();
  if (!s || s === '[object Object]' || s === 'null' || s === 'undefined' || s === 'none') {
    return '';
  }
  return s;
}

function collectionIdOf(col) {
  if (!col) return '';
  return normalizeDocId(col._id != null ? col._id : col.id);
}

function normalizeSatelliteParentId(raw) {
  return normalizeDocId(raw);
}

function parentIdOf(col) {
  return normalizeSatelliteParentId(col && col.satelliteParentId);
}

function wouldCycle(selfId, parentId, collections) {
  const self = String(selfId || '').trim();
  let current = normalizeSatelliteParentId(parentId);
  if (!current) return false;
  const byId = {};
  (Array.isArray(collections) ? collections : []).forEach((col) => {
    const id = collectionIdOf(col);
    if (id) byId[id] = col;
  });
  const seen = new Set();
  while (current) {
    if (self && current === self) return true;
    if (seen.has(current)) return true;
    seen.add(current);
    current = parentIdOf(byId[current]);
  }
  return false;
}

function resolveSatelliteParentId(raw, { selfId, collections } = {}) {
  const parentId = normalizeSatelliteParentId(raw);
  if (!parentId) return '';
  if (selfId && parentId === normalizeDocId(selfId)) {
    throw new Error('Une collection ne peut pas être satellite d’elle-même.');
  }
  if (wouldCycle(selfId, parentId, collections)) {
    throw new Error('Lien satellite cyclique : choisissez une autre collection parente.');
  }
  if (Array.isArray(collections) && collections.length) {
    const found = collections.some((col) => collectionIdOf(col) === parentId);
    if (!found) throw new Error('Collection parente introuvable.');
  }
  return parentId;
}

function elementIdOf(el) {
  if (!el) return '';
  return normalizeDocId(el._id != null ? el._id : el.id);
}

function parentElementIdOf(el) {
  if (!el) return '';
  const direct = normalizeDocId(el.parentElementId);
  if (direct) return direct;
  if (el.values && typeof el.values === 'object') {
    return normalizeDocId(el.values.parentElementId);
  }
  return '';
}

function elementFieldValue(el, fieldName) {
  if (!el || !fieldName) return undefined;
  if (el.values && typeof el.values === 'object' && el.values[fieldName] !== undefined) {
    return el.values[fieldName];
  }
  if (el[fieldName] !== undefined) return el[fieldName];
  return undefined;
}

function fieldKeyOf(f) {
  return String((f && (f.name || f.key)) || '').trim();
}

function mergeCollectionFields(parentFields, satFields) {
  const seen = new Set();
  const out = [];
  (Array.isArray(parentFields) ? parentFields : [])
    .concat(Array.isArray(satFields) ? satFields : [])
    .forEach((f) => {
      const k = fieldKeyOf(f);
      if (!k || seen.has(k)) return;
      seen.add(k);
      out.push(f);
    });
  return out;
}

function copyFieldValues(el, fields, target, skip) {
  (Array.isArray(fields) ? fields : []).forEach((f) => {
    const k = fieldKeyOf(f);
    if (!k || (skip && skip.has(k))) return;
    const v = elementFieldValue(el, k);
    if (v !== undefined) target[k] = v;
  });
}

function joinSatelliteElements(parentElements, satelliteElements, parentFields, satFields) {
  const byParent = {};
  (Array.isArray(satelliteElements) ? satelliteElements : []).forEach((el) => {
    const pid = parentElementIdOf(el);
    if (pid) byParent[pid] = el;
  });
  const parentKeys = new Set(
    (Array.isArray(parentFields) ? parentFields : []).map(fieldKeyOf).filter(Boolean)
  );
  return (Array.isArray(parentElements) ? parentElements : []).map((parent) => {
    const pid = elementIdOf(parent);
    const sat = pid ? (byParent[pid] || null) : null;
    const merged = { _id: pid, parentElementId: pid };
    copyFieldValues(parent, parentFields, merged);
    if (sat) {
      copyFieldValues(sat, satFields, merged, parentKeys);
      merged.satelliteElementId = elementIdOf(sat);
    }
    return merged;
  });
}

module.exports = {
  collectionIdOf,
  normalizeDocId,
  normalizeSatelliteParentId,
  parentIdOf,
  wouldCycle,
  resolveSatelliteParentId,
  elementIdOf,
  parentElementIdOf,
  elementFieldValue,
  fieldKeyOf,
  mergeCollectionFields,
  joinSatelliteElements
};
