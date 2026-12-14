/**
 * FICHIER : modules/iamail/backend/services/runRelances.js
 * RÔLE : Prépare les relances dues et les envoie, ou les laisse en brouillon.
 */

const path = require('path');
const COL = require('./collections');
const { oid, pub } = require('./errors');
const { relancesDue, buildRelanceDraft } = require('./mailRules');

async function byId(db, name, userId, id) {
  try {
    return await db.collection(name).findOne({ userId, _id: oid(id) });
  } catch (error) {
    return null;
  }
}

async function sendByMail(draft, entityId) {
  try {
    const mailModule = require(path.join(__dirname, '../../../mail/backend'));
    const mail = mailModule.getMailService();
    const result = await mail.send({
      to: draft.to,
      subject: draft.subject,
      body: draft.body,
      module_name: 'iamail',
      entity_id: entityId || null
    });
    return {
      status: 'sent',
      error: null,
      emailId: result && result.email_id ? String(result.email_id) : null
    };
  } catch (error) {
    return { status: 'failed', error: error.message || 'Envoi impossible' };
  }
}

async function runRelances(db, userId, entityId, now) {
  const moment = now || new Date();
  const events = await db.collection(COL.EVENTS).find({ userId, validatedAt: { $ne: null } }).toArray();
  const created = [];

  for (let i = 0; i < events.length; i += 1) {
    const event = events[i];
    const stepDoc = await byId(db, COL.STEPS, userId, event.stepId);
    if (!stepDoc) continue;
    const pieces = await db.collection(COL.PIECES).find({ userId, eventId: String(event._id) }).toArray();
    const sent = await db.collection(COL.DRAFTS).find({ eventId: String(event._id) }).project({ delayDays: 1 }).toArray();
    const due = relancesDue({
      event,
      step: stepDoc,
      pieces,
      sentDelays: sent.map((row) => row.delayDays),
      now: moment
    });
    if (!due.length) continue;

    const dossier = await byId(db, COL.DOSSIERS, userId, event.dossierId);
    if (!dossier) continue;
    const client = await byId(db, COL.CLIENTS, userId, dossier.clientId);
    const category = await byId(db, COL.CATEGORIES, userId, dossier.categoryId);
    if (!client || !category) continue;

    for (let j = 0; j < due.length; j += 1) {
      const item = due[j];
      const content = buildRelanceDraft({
        delivery: category.deliveryMode,
        numero: dossier.numero,
        clientName: client.name,
        clientEmail: (client.emails && client.emails[0]) || '',
        notifyEmail: category.notifyEmail,
        missing: item.missing,
        signature: category.signature
      });
      const doc = {
        userId,
        dossierId: String(dossier._id),
        eventId: String(event._id),
        delayDays: item.delayDays,
        ...content,
        status: content.delivery === 'draft' ? 'stored' : 'pending',
        error: null,
        createdAt: moment
      };
      if (content.delivery === 'mail' && !content.to) {
        doc.status = 'failed';
        doc.error = 'Adresse de notification manquante sur la catégorie';
      }
      try {
        const result = await db.collection(COL.DRAFTS).insertOne(doc);
        doc._id = result.insertedId;
      } catch (error) {
        if (error.code === 11000) continue;
        throw error;
      }
      if (doc.status === 'pending') {
        const sentState = await sendByMail(doc, entityId);
        await db.collection(COL.DRAFTS).updateOne({ _id: doc._id }, { $set: sentState });
        Object.assign(doc, sentState);
      }
      created.push(pub(doc));
    }
  }

  return created;
}

module.exports = { runRelances, sendByMail };
