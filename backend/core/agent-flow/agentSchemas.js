/**
 * Collection Agent : les schémas (un cas = une ligne).
 * Le prompt ne recopie pas les noms. Il lit cette collection.
 * Fichier : backend/core/agent-flow/agentSchemas.js
 */

const { ObjectId } = require('mongodb');

const SLUG = 'agent-schemas';
const NAME = 'Schémas agent';

const ROWS = [
  { id: 'chat', nom: 'chat', vues: 'chat', affiche: '' },
  { id: 'projet', nom: 'projet', vues: 'chat, projet', affiche: '' },
  { id: 'photo', nom: 'photo', vues: 'demande', affiche: 'Pas encore développé. On peut en faire la demande au dev.' }
];

function rows() {
  return ROWS.map((row) => ({ ...row }));
}

function fields() {
  return [
    { key: 'nom', label: 'Nom', type: 'text' },
    { key: 'vues', label: 'Vues', type: 'text' },
    { key: 'affiche', label: 'Affichage', type: 'text' }
  ];
}

function v3Fields() {
  const now = new Date();
  return fields().map((field, position) => ({
    id: field.key,
    name: field.key,
    label: field.label,
    position,
    typeRef: 'string',
    type: 'text',
    required: field.key === 'nom',
    defaultValue: null,
    validationOverrides: {},
    relation: null,
    ui: { uiType: 'Texte' },
    createdAt: now,
    updatedAt: now
  }));
}

async function entrepriseDb(entrepriseId) {
  const database = require('../../config/database');
  try {
    return await database.getEntrepriseDb(entrepriseId);
  } catch (error) {
    await database.connect();
    const prefix = (database.mongoConfig && database.mongoConfig.entreprisePrefix) || 'GDR-ENTREPRISE-';
    const db = database.client.db(`${prefix}${entrepriseId}`);
    await db.listCollections().toArray();
    return db;
  }
}

async function ensureAgentSchemas(entrepriseId) {
  if (!entrepriseId) return null;
  const db = await entrepriseDb(entrepriseId);
  if (!db) return null;
  const col = db.collection('collections');
  let doc = await col.findOne({ slug: SLUG });
  const now = new Date();
  if (!doc) {
    let entrepriseOid = String(entrepriseId);
    if (ObjectId.isValid(entrepriseOid) && entrepriseOid.length === 24) {
      entrepriseOid = new ObjectId(entrepriseOid);
    }
    const inserted = await col.insertOne({
      name: NAME,
      slug: SLUG,
      description: 'Cas de l’agent. Une ligne = un cas, et les vues à afficher.',
      fields: v3Fields(),
      tags: ['agent', 'schema'],
      entrepriseId: entrepriseOid,
      version: '1.0.0',
      dataRevision: 1,
      createdAt: now,
      updatedAt: now
    });
    doc = await col.findOne({ _id: inserted.insertedId });
  }
  const data = db.collection(`collection_data_${String(doc._id)}`);
  const nowRows = rows();
  let elements = await data.find({}).toArray();
  const have = {};
  elements.forEach((row) => {
    have[String((row && row.nom) || '').trim().toLowerCase()] = true;
  });
  const missing = nowRows.filter((row) => !have[String(row.nom || '').trim().toLowerCase()]);
  if (missing.length) {
    await data.insertMany(missing.map((row) => ({
      nom: row.nom,
      vues: row.vues,
      affiche: row.affiche || '',
      createdAt: now,
      updatedAt: now
    })));
    await col.updateOne({ _id: doc._id }, { $set: { dataRevision: (doc.dataRevision || 1) + 1, updatedAt: now } });
    elements = await data.find({}).toArray();
  }
  return {
    id: String(doc._id),
    slug: SLUG,
    name: NAME,
    revision: doc.dataRevision == null ? 1 : doc.dataRevision,
    updatedAt: (doc.updatedAt || now).toISOString ? (doc.updatedAt || now).toISOString() : String(doc.updatedAt || now),
    rows: elements.map((row) => ({
      id: String(row._id),
      nom: row.nom,
      vues: row.vues,
      affiche: row.affiche || ''
    }))
  };
}

function casesFromCollection(elements, previous) {
  const prev = Array.isArray(previous) ? previous : [];
  const used = {};
  return (Array.isArray(elements) ? elements : []).map((row) => {
    const value = String((row && row.nom) || '').trim();
    if (!value) return null;
    const rowId = String((row && row.id) || '');
    const prevCase = prev.find((item) => item && item.rowId && item.rowId === rowId)
      || prev.find((item) => String((item && item.value) || '').toLowerCase() === value.toLowerCase());
    let id = prevCase && prevCase.id && !used[prevCase.id] ? prevCase.id : (`r${rowId.slice(-8) || value}`);
    if (used[id]) id = `r${rowId.slice(-8)}${value}`;
    used[id] = true;
    return { id, value, label: value, rowId };
  }).filter(Boolean);
}

function stamp(flow, pack) {
  if (!flow || !pack || !pack.id || !flow.canvas) return flow;
  const nodes = flow.canvas.nodes.map((node) => {
    if (!node || !node.config) return node;
    if (node.slug === 'schemas') {
      return {
        ...node,
        config: {
          ...node.config,
          collectionId: pack.id,
          collectionNamespace: pack.slug,
          modelName: pack.name,
          modelRows: [],
          payload: ''
        }
      };
    }
    if (node.slug === 'cas') {
      const cases = casesFromCollection(pack.rows, node.config.cases);
      const nextPortIds = { ...(node.nextPortIds || {}) };
      const keep = {};
      cases.forEach((item) => {
        const key = `case:${item.id}`;
        keep[key] = true;
        if (!Array.isArray(nextPortIds[key]) || !nextPortIds[key].length) {
          nextPortIds[key] = ['node-parametres'];
        }
      });
      Object.keys(nextPortIds).forEach((key) => {
        if (key.indexOf('case:') === 0 && !keep[key]) delete nextPortIds[key];
      });
      return {
        ...node,
        nextPortIds,
        config: {
          ...node.config,
          caseSource: 'collection',
          caseCollectionId: pack.id,
          collectionNamespace: pack.slug,
          casesCollectionRevision: pack.revision,
          casesSnapshotAt: pack.updatedAt,
          cases
        }
      };
    }
    return node;
  });
  return { ...flow, canvas: { ...flow.canvas, nodes } };
}

module.exports = { SLUG, NAME, rows, fields, ensureAgentSchemas, stamp };
