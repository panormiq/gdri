/**
 * FICHIER : modules/prospect/backend/services/noteClientEvent.js
 * RÔLE : Rattache un envoi ou un devis marqué envoyé au client et à son contact.
 */

const crypto = require('crypto');
const { recordEnvoi } = require('./relationEnvoi');

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function mailOf(value) {
  return text(value, 160).toLowerCase();
}

function contactName(contact) {
  return [text(contact && contact.prenom, 80), text(contact && contact.nom, 120)].filter(Boolean).join(' ');
}

function samePerson(contact, nom) {
  const asked = text(nom, 160).toLowerCase();
  if (!asked) return false;
  const full = contactName(contact).toLowerCase();
  return full && (full === asked || full.includes(asked) || asked.includes(full));
}

async function findClientFiche(db, entrepriseId, clientId) {
  const id = text(clientId, 80);
  if (!id) return null;
  const col = db.collection('prospect_fiches');
  const eid = String(entrepriseId);
  const linked = await col.findOne({ entrepriseId: eid, gderpiClientId: id });
  if (linked) return linked;
  return col.findOne({ entrepriseId: eid, gderpiId: id, role: 'client' });
}

async function noteClientEvent(db, entrepriseId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const fiche = await findClientFiche(db, entrepriseId, src.clientId);
  const email = mailOf(src.email);
  const contacts = fiche && Array.isArray(fiche.contacts) ? fiche.contacts : [];
  const contact = contacts.find(function (item) { return email && mailOf(item.email) === email; })
    || contacts.find(function (item) { return samePerson(item, src.contactNom); })
    || null;
  const sourceId = text(src.sourceId, 160);
  const resume = text(src.resume, 500);
  if (fiche) {
    const suivis = Array.isArray(fiche.suivis) ? fiche.suivis.slice() : [];
    const known = sourceId && suivis.some(function (item) { return item.sourceId === sourceId; });
    if (!known && resume) {
      suivis.push({
        suiviId: crypto.randomUUID(),
        at: new Date(),
        canal: 'mail',
        contactId: contact ? contact.contactId : '',
        contactNom: contact ? contactName(contact) : text(src.contactNom, 160),
        resume: resume,
        statut: '',
        action: '',
        envoi: src.mailId ? 'ok' : '',
        message: '',
        mailId: text(src.mailId, 80),
        sourceId: sourceId
      });
      await db.collection('prospect_fiches').updateOne(
        { ficheId: fiche.ficheId, entrepriseId: fiche.entrepriseId },
        { $set: { suivis: suivis.slice(-50), updatedAt: new Date() } }
      );
    }
  }
  if (text(src.kind, 20)) {
    await recordEnvoi(db, entrepriseId, {
      kind: src.kind,
      titre: text(src.titre, 240) || resume,
      detail: resume,
      canal: 'mail',
      ficheId: fiche ? fiche.ficheId : '',
      contactId: contact ? contact.contactId : '',
      contactNom: contact ? contactName(contact) : text(src.contactNom, 160),
      clientNom: text(src.clientNom, 180),
      source: text(src.source, 40) || 'gderpi',
      sourceId: sourceId,
      statut: text(src.statut, 40) || 'envoye',
      mailId: text(src.mailId, 80)
    });
  }
  return {
    ficheId: fiche ? fiche.ficheId : '',
    contactId: contact ? contact.contactId : ''
  };
}

function addressesOf(value) {
  return String(value || '').toLowerCase().match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/g) || [];
}

function matchCourriers(contacts, mails) {
  const people = Array.isArray(contacts) ? contacts : [];
  const rows = [];
  (Array.isArray(mails) ? mails : []).forEach(function (mail) {
    const targets = addressesOf(mail && mail.to);
    if (!targets.length) return;
    const contact = people.find(function (item) {
      return addressesOf(item && item.email).some(function (email) { return targets.indexOf(email) >= 0; });
    });
    if (!contact || !contact.contactId) return;
    rows.push({
      at: (mail.sentAt || mail.createdAt || ''),
      contactId: contact.contactId,
      contactNom: contactName(contact),
      subject: text(mail.subject, 240),
      mailId: text(mail.id, 80),
      documentNumero: text(mail.documentNumero, 40),
      documentType: text(mail.documentType, 40)
    });
  });
  return rows.slice(0, 30);
}

module.exports = { noteClientEvent, matchCourriers };
