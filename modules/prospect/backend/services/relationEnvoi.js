/**
 * FICHIER : modules/prospect/backend/services/relationEnvoi.js
 * RÔLE : Journal Relation — offre, note, texto, devis — lu par Relation et DocHub.
 */

const crypto = require('crypto');
const { loadOwnedFiche } = require('./ficheStore');
const { personName } = require('./suiviRules');
const { normalizeLiens } = require('./chainePieces');

const COLLECTION = 'relation_envois';
const KINDS = new Set(['offre', 'devis', 'note', 'sms', 'tel', 'mail', 'dossier']);

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function fold(value) {
  return text(value, 400).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function publicEnvoi(doc) {
  const at = doc.at instanceof Date ? doc.at.toISOString() : String(doc.at || '');
  return {
    id: doc.envoiId,
    at: at,
    kind: doc.kind,
    titre: doc.titre || '',
    detail: doc.detail || '',
    canal: doc.canal || '',
    ficheId: doc.ficheId || '',
    contactId: doc.contactId || '',
    contactNom: doc.contactNom || '',
    clientNom: doc.clientNom || '',
    projectId: doc.projectId || '',
    source: doc.source || '',
    sourceId: doc.sourceId || '',
    statut: doc.statut || '',
    pmCardId: doc.pmCardId || '',
    mailId: doc.mailId || '',
    liens: normalizeLiens(doc.liens)
  };
}

function visibleForDossier(row, projectId, dossier) {
  if (projectId && row.projectId && row.projectId === projectId) return true;
  const name = fold(dossier);
  const client = fold(row && row.clientNom);
  if (name.length < 3 || client.length < 3) return false;
  return client.includes(name) || name.includes(client);
}

async function recordEnvoi(db, entrepriseId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const kind = KINDS.has(src.kind) ? src.kind : '';
  if (!kind) {
    const error = new Error('Type d\'envoi inconnu.');
    error.status = 400;
    throw error;
  }
  const doc = {
    envoiId: crypto.randomUUID(),
    entrepriseId: String(entrepriseId),
    at: src.at instanceof Date ? src.at : new Date(),
    kind: kind,
    titre: text(src.titre, 240),
    detail: text(src.detail, 2000),
    canal: text(src.canal, 20),
    ficheId: text(src.ficheId, 80),
    contactId: text(src.contactId, 80),
    contactNom: text(src.contactNom, 160),
    clientNom: text(src.clientNom, 180),
    projectId: text(src.projectId, 80),
    source: text(src.source, 40) || 'relation',
    sourceId: text(src.sourceId, 160),
    statut: text(src.statut, 40),
    pmCardId: text(src.pmCardId, 80),
    mailId: text(src.mailId, 80),
    liens: normalizeLiens(src.liens)
  };
  const col = db.collection(COLLECTION);
  if (doc.sourceId) {
    const existing = await col.findOne({
      entrepriseId: doc.entrepriseId,
      source: doc.source,
      sourceId: doc.sourceId
    });
    if (existing) return publicEnvoi(existing);
  }
  await col.insertOne(doc);
  return publicEnvoi(doc);
}

async function listEnvois(db, entrepriseId, query) {
  const src = query && typeof query === 'object' ? query : {};
  const projectId = text(src.projectId, 80);
  const dossier = text(src.dossier, 180);
  const ficheId = text(src.ficheId, 80);
  const asked = String(src.kind || '').split(',').map(function (item) { return item.trim(); }).filter(function (item) {
    return KINDS.has(item);
  });
  const rows = await db.collection(COLLECTION)
    .find({ entrepriseId: String(entrepriseId) })
    .sort({ at: -1 })
    .limit(200)
    .toArray();
  return rows.filter(function (row) {
    if (ficheId && row.ficheId !== ficheId) return false;
    if (asked.length && asked.indexOf(row.kind) < 0) return false;
    if ((projectId || dossier) && !visibleForDossier(row, projectId, dossier)) return false;
    return true;
  }).slice(0, 80).map(publicEnvoi);
}

function contactLabel(contact) {
  return [personName(contact.prenom), personName(contact.nom)].filter(Boolean).join(' ') || 'Contact';
}

async function createRelationItem(db, entrepriseId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const kind = src.kind === 'offre' || src.kind === 'note' ? src.kind : '';
  if (!kind) {
    const error = new Error('Choisissez une offre ou une note.');
    error.status = 400;
    throw error;
  }
  const doc = await loadOwnedFiche(db, entrepriseId, src.ficheId);
  if (!doc) {
    const error = new Error('Choisissez une entreprise.');
    error.status = 400;
    throw error;
  }
  const contactId = text(src.contactId, 80);
  const contact = (doc.contacts || []).find(function (item) { return item.contactId === contactId; });
  if (kind === 'note' && !contact) {
    const error = new Error('Choisissez l\'interlocuteur.');
    error.status = 400;
    throw error;
  }
  if (contactId && !contact) {
    const error = new Error('Cet interlocuteur n\'est pas sur la fiche.');
    error.status = 400;
    throw error;
  }
  const titre = text(src.titre, 240);
  const detail = text(src.detail, 4000);
  if (kind === 'offre' && !titre) {
    const error = new Error('Donnez un titre à l\'offre.');
    error.status = 400;
    throw error;
  }
  if (kind === 'note' && !detail) {
    const error = new Error('Notez l\'échange.');
    error.status = 400;
    throw error;
  }
  const liens = normalizeLiens(src.liens || (src.lienNumero ? [{ kind: src.lienKind, numero: src.lienNumero }] : []));
  return recordEnvoi(db, entrepriseId, {
    kind: kind,
    titre: titre || 'Échange',
    detail: detail,
    canal: kind,
    ficheId: doc.ficheId,
    contactId: contact ? contact.contactId : '',
    contactNom: contact ? contactLabel(contact) : '',
    clientNom: doc.raisonSociale || '',
    source: 'relation',
    liens: liens
  });
}

module.exports = { recordEnvoi, listEnvois, createRelationItem, visibleForDossier, publicEnvoi };
