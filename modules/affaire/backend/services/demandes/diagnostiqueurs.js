/**
 * FICHIER : modules/affaire/backend/services/demandes/diagnostiqueurs.js
 * RÔLE : Registre des diagnostiqueurs, complété par les contacts du bien.
 */

const { text, fail } = require('../input');

function idOf(row) {
  return row && row._id != null ? String(row._id) : '';
}

function fold(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function splitName(value) {
  const parts = text(value, 120).split(/\s+/).filter(Boolean);
  if (parts.length < 2) return { prenom: '', nom: parts[0] || '' };
  return { prenom: parts[0], nom: parts.slice(1).join(' ') };
}

function emailOf(value) {
  const email = text(value, 180);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '';
  return email;
}

function rowOf(row, source) {
  return {
    id: source === 'contact' ? 'contact:' + (row.id || '') : idOf(row),
    prenom: row.prenom || '',
    nom: row.nom || '',
    email: row.email || '',
    telephone: row.telephone || '',
    source: source
  };
}

async function listDiagnostiqueurs(db, dossier) {
  const saved = await db.collection('affaire_diagnostiqueurs').find({}).sort({ nom: 1 }).limit(200).toArray();
  const rows = saved.map(function (item) { return rowOf(item, 'registre'); });
  const contacts = (dossier && dossier.contacts) || [];
  contacts.forEach(function (item) {
    if (fold(item.fonction) !== 'diagnostiqueur') return;
    const id = 'contact:' + (item.id || '');
    if (rows.some(function (row) { return row.id === id; })) return;
    rows.push(rowOf(item, 'contact'));
  });
  return rows;
}

function named(src) {
  const prenom = text(src.prenom, 80);
  const nom = text(src.nom, 120);
  if (prenom && nom) return { prenom: prenom, nom: nom };
  return splitName(nom || prenom);
}

async function createDiagnostiqueur(db, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const email = emailOf(src.email).toLowerCase();
  if (!email) fail('Indiquez un e-mail valide.');
  const name = named(src);
  if (!name.nom && !name.prenom) fail('Indiquez le nom du diagnostiqueur.');
  const existing = await db.collection('affaire_diagnostiqueurs').findOne({ email: email });
  if (existing) fail('Ce diagnostiqueur est déjà dans la liste.');
  const now = new Date();
  const doc = {
    prenom: name.prenom,
    nom: name.nom,
    email: email,
    telephone: text(src.telephone, 40),
    createdAt: now
  };
  const result = await db.collection('affaire_diagnostiqueurs').insertOne(doc);
  return rowOf(Object.assign({ _id: result.insertedId }, doc), 'registre');
}

async function resolveDiagnostiqueurs(db, dossier, ids) {
  const wanted = (Array.isArray(ids) ? ids : []).map(function (item) { return text(item, 80); }).filter(Boolean);
  if (!wanted.length) fail('Sélectionnez au moins un diagnostiqueur.');
  const known = await listDiagnostiqueurs(db, dossier);
  const chosen = [];
  wanted.forEach(function (id) {
    const found = known.find(function (item) { return item.id === id; });
    if (!found) fail('Diagnostiqueur introuvable.');
    if (!emailOf(found.email)) fail('Indiquez l\'e-mail de ' + ([found.prenom, found.nom].filter(Boolean).join(' ') || 'ce diagnostiqueur') + '.');
    if (chosen.some(function (item) { return item.email.toLowerCase() === found.email.toLowerCase(); })) return;
    chosen.push(found);
  });
  if (!chosen.length) fail('Sélectionnez au moins un diagnostiqueur.');
  return chosen;
}

module.exports = {
  listDiagnostiqueurs,
  createDiagnostiqueur,
  resolveDiagnostiqueurs,
  emailOf
};
