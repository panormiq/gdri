/**
 * FICHIER : modules/iamail/backend/services/dossiers.js
 * RÔLE : Dossier IaMail relié à un projet Doc Hub (fiche, sans dépôt de fichier).
 */

const createProject = require('../../../doc-hub/backend/services/projects/createProject');
const updateProject = require('../../../doc-hub/backend/services/projects/updateProject');
const removeProject = require('../../../doc-hub/backend/services/projects/removeProject');
const COL = require('./collections');
const { fail, oid, pub } = require('./errors');

function cleanNumero(value) {
  const numero = String(value || '').trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._/-]{0,40}$/.test(numero)) {
    throw fail(400, 'Numéro de dossier invalide');
  }
  return numero;
}

function cleanDate(value) {
  const date = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw fail(400, 'Date invalide');
  return date;
}

function ficheObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out = {};
  Object.keys(value).forEach((key) => {
    const safe = String(key || '').trim();
    if (!safe) return;
    out[safe] = value[key] == null ? '' : String(value[key]);
  });
  return out;
}

async function owned(db, name, userId, id) {
  const doc = await db.collection(name).findOne({ _id: oid(id), userId });
  if (!doc) throw fail(404, 'Introuvable');
  return doc;
}

async function createDossier(db, userId, payload) {
  const category = await owned(db, COL.CATEGORIES, userId, payload.categoryId);
  const client = await owned(db, COL.CLIENTS, userId, payload.clientId);
  if (client.categoryId !== String(category._id)) {
    throw fail(400, 'Ce client n\'est pas dans cette catégorie');
  }
  const numero = cleanNumero(payload.numero);
  const existing = await db.collection(COL.DOSSIERS).findOne({ userId, numero });
  if (existing) throw fail(409, 'Ce numéro de dossier existe déjà');

  const fiche = ficheObject(payload.fiche);
  let project;
  try {
    project = await createProject(db, {
      title: client.name + ' — ' + numero,
      reference: numero,
      metadata: fiche
    }, userId);
    await updateProject(db, String(project._id), { status: 'active' });
  } catch (error) {
    if (project && project._id) {
      await removeProject(db, String(project._id)).catch(() => {});
    }
    throw error;
  }

  const now = new Date();
  const doc = {
    userId,
    categoryId: String(category._id),
    clientId: String(client._id),
    projectId: String(project._id),
    numero,
    fiche,
    createdAt: now,
    updatedAt: now
  };
  try {
    const result = await db.collection(COL.DOSSIERS).insertOne(doc);
    doc._id = result.insertedId;
  } catch (error) {
    await removeProject(db, String(project._id));
    if (error.code === 11000) throw fail(409, 'Ce numéro de dossier existe déjà');
    throw error;
  }
  return pub(doc);
}

async function getDossier(db, userId, id) {
  const dossier = await owned(db, COL.DOSSIERS, userId, id);
  const dossierId = String(dossier._id);
  const [events, pieces, drafts] = await Promise.all([
    db.collection(COL.EVENTS).find({ userId, dossierId }).sort({ eventDate: 1 }).toArray(),
    db.collection(COL.PIECES).find({ userId, dossierId }).toArray(),
    db.collection(COL.DRAFTS).find({ userId, dossierId }).sort({ createdAt: -1 }).toArray()
  ]);
  return {
    dossier: pub(dossier),
    events: events.map(pub),
    pieces: pieces.map(pub),
    drafts: drafts.map(pub)
  };
}

async function updateFiche(db, userId, id, fiche) {
  const dossier = await owned(db, COL.DOSSIERS, userId, id);
  const next = ficheObject(fiche);
  await updateProject(db, dossier.projectId, { metadata: next, reference: dossier.numero });
  await db.collection(COL.DOSSIERS).updateOne(
    { _id: dossier._id },
    { $set: { fiche: next, updatedAt: new Date() } }
  );
  return pub({ ...dossier, fiche: next });
}

async function createEvent(db, userId, dossierId, payload) {
  const dossier = await owned(db, COL.DOSSIERS, userId, dossierId);
  const step = await owned(db, COL.STEPS, userId, payload.stepId);
  if (step.categoryId !== dossier.categoryId) throw fail(400, 'Cette étape n\'est pas dans la catégorie du dossier');
  const eventDate = cleanDate(payload.eventDate);
  const now = new Date();
  const doc = {
    userId,
    dossierId: String(dossier._id),
    stepId: String(step._id),
    stepName: step.name,
    eventDate,
    validatedAt: null,
    createdAt: now,
    updatedAt: now
  };
  const result = await db.collection(COL.EVENTS).insertOne(doc);
  doc._id = result.insertedId;
  const pieces = (step.documents || []).map((document) => ({
    userId,
    dossierId: String(dossier._id),
    eventId: String(doc._id),
    documentKey: document.key,
    label: document.label,
    status: 'missing',
    updatedAt: now
  }));
  if (pieces.length) await db.collection(COL.PIECES).insertMany(pieces);
  return pub(doc);
}

async function validateEvent(db, userId, id) {
  const event = await owned(db, COL.EVENTS, userId, id);
  if (event.validatedAt) return pub(event);
  const validatedAt = new Date();
  await db.collection(COL.EVENTS).updateOne(
    { _id: event._id },
    { $set: { validatedAt, updatedAt: validatedAt } }
  );
  return pub({ ...event, validatedAt });
}

async function setEventDate(db, userId, id, eventDate) {
  const event = await owned(db, COL.EVENTS, userId, id);
  if (event.validatedAt) throw fail(409, 'La date est déjà validée');
  const next = cleanDate(eventDate);
  await db.collection(COL.EVENTS).updateOne(
    { _id: event._id },
    { $set: { eventDate: next, updatedAt: new Date() } }
  );
  return pub({ ...event, eventDate: next });
}

async function setPiece(db, userId, id, status) {
  if (status !== 'missing' && status !== 'conform') throw fail(400, 'Statut de pièce invalide');
  const piece = await owned(db, COL.PIECES, userId, id);
  const updatedAt = new Date();
  await db.collection(COL.PIECES).updateOne(
    { _id: piece._id },
    { $set: { status, updatedAt } }
  );
  return pub({ ...piece, status, updatedAt });
}

module.exports = {
  createDossier,
  getDossier,
  updateFiche,
  createEvent,
  validateEvent,
  setEventDate,
  setPiece
};
