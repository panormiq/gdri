/**
 * FICHIER : modules/iamail/backend/services/board.js
 * RÔLE : Catégories, étapes et clients d'un utilisateur.
 */

const COL = require('./collections');
const { fail, oid, pub } = require('./errors');
const { cleanLabeled, cleanRelances, cleanBesoin, cleanEmails } = require('./fields');

function deliveryMode(value) {
  return value === 'draft' ? 'draft' : 'mail';
}

function categoryDoc(userId, payload, now) {
  const name = String(payload.name || '').trim();
  if (!name) throw fail(400, 'Le nom de la catégorie est requis');
  return {
    userId,
    name,
    deliveryMode: deliveryMode(payload.deliveryMode),
    notifyEmail: String(payload.notifyEmail || '').trim().toLowerCase(),
    conserveDocuments: payload.conserveDocuments === true,
    rag: String(payload.rag || ''),
    signature: String(payload.signature || ''),
    ficheFields: cleanLabeled(payload.ficheFields),
    updatedAt: now
  };
}

async function owned(db, name, userId, id) {
  const doc = await db.collection(name).findOne({ _id: oid(id), userId });
  if (!doc) throw fail(404, 'Introuvable');
  return doc;
}

async function listWorkspace(db, userId) {
  const categories = await db.collection(COL.CATEGORIES).find({ userId }).sort({ updatedAt: -1 }).toArray();
  const steps = await db.collection(COL.STEPS).find({ userId }).sort({ sortOrder: 1, createdAt: 1 }).toArray();
  const clients = await db.collection(COL.CLIENTS).find({ userId }).sort({ name: 1 }).toArray();
  const dossiers = await db.collection(COL.DOSSIERS).find({ userId }).sort({ updatedAt: -1 }).toArray();
  return {
    categories: categories.map((category) => ({
      ...pub(category),
      steps: steps.filter((step) => step.categoryId === String(category._id)).map(pub),
      clients: clients.filter((client) => client.categoryId === String(category._id)).map(pub)
    })),
    dossiers: dossiers.map(pub)
  };
}

async function createCategory(db, userId, payload) {
  const now = new Date();
  const doc = { ...categoryDoc(userId, payload, now), createdAt: now };
  const result = await db.collection(COL.CATEGORIES).insertOne(doc);
  doc._id = result.insertedId;
  return pub(doc);
}

async function updateCategory(db, userId, id, payload) {
  const current = await owned(db, COL.CATEGORIES, userId, id);
  const next = categoryDoc(userId, {
    name: payload.name !== undefined ? payload.name : current.name,
    deliveryMode: payload.deliveryMode !== undefined ? payload.deliveryMode : current.deliveryMode,
    notifyEmail: payload.notifyEmail !== undefined ? payload.notifyEmail : current.notifyEmail,
    conserveDocuments: payload.conserveDocuments !== undefined ? payload.conserveDocuments : current.conserveDocuments,
    rag: payload.rag !== undefined ? payload.rag : current.rag,
    signature: payload.signature !== undefined ? payload.signature : current.signature,
    ficheFields: payload.ficheFields !== undefined ? payload.ficheFields : current.ficheFields
  }, new Date());
  await db.collection(COL.CATEGORIES).updateOne({ _id: current._id }, { $set: next });
  return pub({ ...current, ...next });
}

async function removeCategory(db, userId, id) {
  const current = await owned(db, COL.CATEGORIES, userId, id);
  const categoryId = String(current._id);
  const dossiers = await db.collection(COL.DOSSIERS).countDocuments({ userId, categoryId });
  if (dossiers > 0) throw fail(409, 'Cette catégorie a encore des dossiers');
  await db.collection(COL.STEPS).deleteMany({ userId, categoryId });
  await db.collection(COL.CLIENTS).deleteMany({ userId, categoryId });
  await db.collection(COL.CATEGORIES).deleteOne({ _id: current._id });
  return { id: categoryId };
}

function stepDoc(userId, categoryId, payload, sortOrder, now) {
  const name = String(payload.name || '').trim();
  if (!name) throw fail(400, 'Le nom de l\'étape est requis');
  return {
    userId,
    categoryId,
    name,
    documents: cleanLabeled(payload.documents),
    relances: cleanRelances(payload.relances),
    besoin: cleanBesoin(payload.besoinFiche, payload.besoinTransmit),
    sortOrder,
    updatedAt: now
  };
}

async function createStep(db, userId, categoryId, payload) {
  await owned(db, COL.CATEGORIES, userId, categoryId);
  const count = await db.collection(COL.STEPS).countDocuments({ userId, categoryId: String(categoryId) });
  const now = new Date();
  const doc = {
    ...stepDoc(userId, String(categoryId), payload, count + 1, now),
    createdAt: now
  };
  const result = await db.collection(COL.STEPS).insertOne(doc);
  doc._id = result.insertedId;
  return pub(doc);
}

async function updateStep(db, userId, id, payload) {
  const current = await owned(db, COL.STEPS, userId, id);
  const next = stepDoc(userId, current.categoryId, {
    name: payload.name !== undefined ? payload.name : current.name,
    documents: payload.documents !== undefined ? payload.documents : current.documents,
    relances: payload.relances !== undefined ? payload.relances : current.relances,
    besoinFiche: payload.besoinFiche !== undefined
      ? payload.besoinFiche
      : (current.besoin || []).filter((item) => item.source === 'fiche'),
    besoinTransmit: payload.besoinTransmit !== undefined
      ? payload.besoinTransmit
      : (current.besoin || []).filter((item) => item.source === 'transmit')
  }, current.sortOrder, new Date());
  await db.collection(COL.STEPS).updateOne({ _id: current._id }, { $set: next });
  return pub({ ...current, ...next });
}

async function removeStep(db, userId, id) {
  const current = await owned(db, COL.STEPS, userId, id);
  const events = await db.collection(COL.EVENTS).countDocuments({ userId, stepId: String(current._id) });
  if (events > 0) throw fail(409, 'Cette étape est déjà posée sur un dossier');
  await db.collection(COL.STEPS).deleteOne({ _id: current._id });
  return { id: String(current._id) };
}

async function assertEmailsFree(db, userId, emails, exceptId) {
  if (!emails.length) return;
  const query = { userId, emails: { $in: emails } };
  if (exceptId) query._id = { $ne: exceptId };
  const taken = await db.collection(COL.CLIENTS).findOne(query);
  if (taken) throw fail(409, 'Cette adresse est déjà liée à un client');
}

async function createClient(db, userId, categoryId, payload) {
  await owned(db, COL.CATEGORIES, userId, categoryId);
  const name = String(payload.name || '').trim();
  const emails = cleanEmails(payload.emails);
  if (!name) throw fail(400, 'Le nom du client est requis');
  if (!emails.length) throw fail(400, 'Au moins une adresse est requise');
  await assertEmailsFree(db, userId, emails);
  const now = new Date();
  const doc = {
    userId,
    categoryId: String(categoryId),
    name,
    emails,
    createdAt: now,
    updatedAt: now
  };
  const result = await db.collection(COL.CLIENTS).insertOne(doc);
  doc._id = result.insertedId;
  return pub(doc);
}

async function updateClient(db, userId, id, payload) {
  const current = await owned(db, COL.CLIENTS, userId, id);
  const name = payload.name !== undefined ? String(payload.name || '').trim() : current.name;
  const emails = payload.emails !== undefined ? cleanEmails(payload.emails) : current.emails;
  if (!name) throw fail(400, 'Le nom du client est requis');
  if (!emails.length) throw fail(400, 'Au moins une adresse est requise');
  await assertEmailsFree(db, userId, emails, current._id);
  const next = { name, emails, updatedAt: new Date() };
  await db.collection(COL.CLIENTS).updateOne({ _id: current._id }, { $set: next });
  return pub({ ...current, ...next });
}

async function removeClient(db, userId, id) {
  const current = await owned(db, COL.CLIENTS, userId, id);
  const dossiers = await db.collection(COL.DOSSIERS).countDocuments({ userId, clientId: String(current._id) });
  if (dossiers > 0) throw fail(409, 'Ce client a encore des dossiers');
  await db.collection(COL.CLIENTS).deleteOne({ _id: current._id });
  return { id: String(current._id) };
}

module.exports = {
  listWorkspace,
  createCategory,
  updateCategory,
  removeCategory,
  createStep,
  updateStep,
  removeStep,
  createClient,
  updateClient,
  removeClient
};
