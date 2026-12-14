/**
 * FICHIER : modules/voice/backend/services/noteStore.js
 * RÔLE : Notes mémo et réunions, dans la base de l'entreprise.
 */

const { ObjectId } = require('mongodb');

const COLLECTION = 'voice_notes';

function collection(db) {
  return db.collection(COLLECTION);
}

function toId(id) {
  if (!ObjectId.isValid(String(id || ''))) return null;
  return new ObjectId(String(id));
}

function toNote(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id),
    kind: doc.kind,
    title: doc.title || '',
    text: doc.text || '',
    segments: doc.segments || [],
    speakerIds: doc.speakerIds || [],
    status: doc.status || 'saved',
    error: doc.error || '',
    language: doc.language || 'fr',
    durationSec: doc.durationSec || 0,
    model: doc.model || '',
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    hasAudio: Boolean(doc.audioPath)
  };
}

async function list(db, userId, kind) {
  const filter = { userId: String(userId) };
  if (kind === 'memo' || kind === 'meeting') filter.kind = kind;
  const docs = await collection(db).find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  return docs.map(toNote);
}

async function getById(db, userId, id) {
  const oid = toId(id);
  if (!oid) return null;
  const doc = await collection(db).findOne({ _id: oid, userId: String(userId) });
  return doc;
}

async function insert(db, doc) {
  const now = new Date();
  const result = await collection(db).insertOne({
    ...doc,
    userId: String(doc.userId),
    createdAt: now,
    updatedAt: now
  });
  return getById(db, doc.userId, result.insertedId);
}

async function update(db, userId, id, fields, token) {
  const oid = toId(id);
  if (!oid) return null;
  const filter = { _id: oid, userId: String(userId) };
  if (token) filter.jobToken = token;
  await collection(db).updateOne(filter, { $set: { ...fields, updatedAt: new Date() } });
  return getById(db, userId, id);
}

async function remove(db, userId, id) {
  const oid = toId(id);
  if (!oid) return null;
  const doc = await getById(db, userId, id);
  if (!doc) return null;
  await collection(db).deleteOne({ _id: oid, userId: String(userId) });
  return doc;
}

module.exports = { toNote, list, getById, insert, update, remove };
