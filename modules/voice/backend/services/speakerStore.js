/**
 * FICHIER : modules/voice/backend/services/speakerStore.js
 * RÔLE : Personnes dont la voix a été enregistrée.
 */

const { ObjectId } = require('mongodb');

const COLLECTION = 'voice_speakers';

function collection(db) {
  return db.collection(COLLECTION);
}

function toId(id) {
  if (!ObjectId.isValid(String(id || ''))) return null;
  return new ObjectId(String(id));
}

function toSpeaker(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id),
    name: doc.name || '',
    status: doc.status || 'pending',
    error: doc.error || '',
    seconds: doc.seconds || 0,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    hasAudio: Boolean(doc.audioPath)
  };
}

async function list(db, userId) {
  const docs = await collection(db).find({ userId: String(userId) }).sort({ name: 1 }).toArray();
  return docs.map(toSpeaker);
}

async function getById(db, userId, id) {
  const oid = toId(id);
  if (!oid) return null;
  return collection(db).findOne({ _id: oid, userId: String(userId) });
}

async function byIds(db, userId, ids) {
  const oids = (ids || []).map(toId).filter(Boolean);
  if (!oids.length) return [];
  return collection(db).find({ userId: String(userId), _id: { $in: oids } }).toArray();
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

async function update(db, userId, id, fields) {
  const oid = toId(id);
  if (!oid) return null;
  await collection(db).updateOne(
    { _id: oid, userId: String(userId) },
    { $set: { ...fields, updatedAt: new Date() } }
  );
  return getById(db, userId, id);
}

async function remove(db, userId, id) {
  const doc = await getById(db, userId, id);
  if (!doc) return null;
  await collection(db).deleteOne({ _id: doc._id, userId: String(userId) });
  return doc;
}

module.exports = { toSpeaker, list, getById, byIds, insert, update, remove };
