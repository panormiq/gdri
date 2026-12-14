/**
 * FICHIER : modules/prospect/backend/services/ficheStore.js
 * RÔLE : Enregistre les fiches prospect. Le transfert GDERPI est un geste séparé.
 */

const crypto = require('crypto');
const path = require('path');
const { ficheFromEntreprise, extraContact } = require('./ficheFromEntreprise');
const { contactSearches } = require('./contactSearch');
const { publicEtiquettes } = require('./etiquettes');
const { pushFicheToGderpi } = require('./pushFicheToGderpi');

const COLLECTION = 'prospect_fiches';

let indexesReady = null;

async function collectionOf(db) {
  const col = db.collection(COLLECTION);
  if (!indexesReady && typeof col.createIndex === 'function') {
    indexesReady = col.createIndex(
      { entrepriseId: 1, siren: 1, role: 1 },
      { unique: true }
    ).catch(() => {});
  }
  if (indexesReady) await indexesReady;
  return col;
}

function linkedId(doc) {
  if (!doc || (doc.role !== 'client' && doc.role !== 'fournisseur')) return '';
  const typed = doc.role === 'fournisseur' ? doc.gderpiFournisseurId : doc.gderpiClientId;
  if (typed) return typed;
  if (doc.gderpiRole === doc.role) return doc.gderpiId || '';
  if (!doc.gderpiRole && doc.gderpiId) return doc.gderpiId;
  return '';
}

function organisationId(doc) {
  if (!linkedId(doc)) return '';
  if (doc.role === 'fournisseur') return doc.annuaireFournisseurId || doc.annuaireOrganisationId || '';
  return doc.annuaireClientId || doc.annuaireOrganisationId || '';
}

function isoDate(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function publicSuivi(item) {
  return {
    id: item.suiviId,
    at: isoDate(item.at),
    canal: item.canal || '',
    contactId: item.contactId || '',
    contactNom: item.contactNom || '',
    resume: item.resume || '',
    statut: item.statut || '',
    action: item.action || '',
    envoi: item.envoi || '',
    message: item.message || '',
    mailId: item.mailId || ''
  };
}

function publicFiche(doc) {
  const legacyId = doc.gderpiId && doc.gderpiRole === doc.role ? doc.gderpiId : '';
  const currentId = linkedId(doc) || legacyId;
  const suivis = Array.isArray(doc.suivis) ? doc.suivis.slice(-30).reverse() : [];
  return {
    id: doc.ficheId,
    role: doc.role,
    profil: doc.profil || '',
    type: doc.role === 'client' || doc.role === 'fournisseur' ? doc.role : 'prospect',
    siren: doc.siren,
    siret: doc.siret,
    raisonSociale: doc.raisonSociale,
    enseigne: doc.enseigne || '',
    adresse: doc.adresse || '',
    codePostal: doc.codePostal || '',
    ville: doc.ville || '',
    activite: doc.activite || '',
    effectif: doc.effectif || '',
    etat: doc.etat || 'actif',
    ficheUrl: doc.ficheUrl || '',
    prospectionCommerciale: doc.prospectionCommerciale !== false,
    contacts: (Array.isArray(doc.contacts) ? doc.contacts : []).map(function (item) {
      return { ...item, etiquettes: publicEtiquettes(item && item.etiquettes) };
    }),
    etiquettes: publicEtiquettes(doc.etiquettes),
    recherches: contactSearches(doc),
    statut: doc.statut || '',
    action: doc.action || '',
    relanceAt: isoDate(doc.relanceAt),
    suivis: suivis.map(publicSuivi),
    gderpiId: currentId,
    gderpiMessage: doc.gderpiMessage || '',
    createdAt: isoDate(doc.createdAt)
  };
}

async function ensureContactIds(col, doc) {
  const contacts = Array.isArray(doc.contacts) ? doc.contacts : [];
  if (contacts.every(function (item) { return item && item.contactId; })) return doc;
  const next = contacts.map(function (item) {
    return { ...item, contactId: item.contactId || crypto.randomUUID() };
  });
  await col.updateOne(
    { ficheId: doc.ficheId, entrepriseId: doc.entrepriseId },
    { $set: { contacts: next } }
  );
  return { ...doc, contacts: next };
}

async function loadOwnedFiche(db, entrepriseId, ficheId) {
  const col = await collectionOf(db);
  const doc = await col.findOne({
    ficheId: String(ficheId || '').trim(),
    entrepriseId: String(entrepriseId)
  });
  if (!doc) return null;
  return ensureContactIds(col, doc);
}

async function patchFiche(db, doc, patch) {
  const col = await collectionOf(db);
  const next = { ...patch, updatedAt: new Date() };
  await col.updateOne(
    { ficheId: doc.ficheId, entrepriseId: doc.entrepriseId },
    { $set: next }
  );
  return publicFiche({ ...doc, ...next });
}

async function rememberPublication(col, doc, published) {
  const idKey = doc.role === 'fournisseur' ? 'gderpiFournisseurId' : 'gderpiClientId';
  const orgKey = doc.role === 'fournisseur' ? 'annuaireFournisseurId' : 'annuaireClientId';
  const patch = published.ok
    ? {
      [idKey]: published.gderpiId || '',
      [orgKey]: published.annuaireOrganisationId || '',
      gderpiId: published.gderpiId || '',
      gderpiRole: doc.role,
      annuaireOrganisationId: published.annuaireOrganisationId || '',
      gderpiMessage: ''
    }
    : { gderpiMessage: published.message || 'GDERPI indisponible.' };
  await col.updateOne(
    { ficheId: doc.ficheId, entrepriseId: doc.entrepriseId },
    { $set: { ...patch, updatedAt: new Date() } }
  );
  return publicFiche({ ...doc, ...patch });
}

async function saveOne(db, entrepriseId, value) {
  const col = await collectionOf(db);
  const now = new Date();
  let doc = await col.findOne({
    entrepriseId: String(entrepriseId),
    siren: value.siren
  });
  if (!doc) {
    doc = {
      ficheId: crypto.randomUUID(),
      entrepriseId: String(entrepriseId),
      ...value,
      role: value.role || '',
      gderpiId: '',
      gderpiRole: '',
      gderpiClientId: '',
      gderpiFournisseurId: '',
      annuaireOrganisationId: '',
      gderpiMessage: '',
      createdAt: now,
      updatedAt: now
    };
    await col.insertOne(doc);
    return publicFiche(doc);
  }
  const patch = {
    siret: value.siret,
    raisonSociale: value.raisonSociale,
    enseigne: value.enseigne,
    adresse: value.adresse,
    codePostal: value.codePostal,
    ville: value.ville,
    activite: value.activite,
    activiteCode: value.activiteCode,
    effectif: value.effectif,
    etat: value.etat,
    ficheUrl: value.ficheUrl,
    prospectionCommerciale: value.prospectionCommerciale,
    updatedAt: now
  };
  if (!Array.isArray(doc.contacts) || !doc.contacts.length) patch.contacts = value.contacts;
  await col.updateOne(
    { ficheId: doc.ficheId, entrepriseId: doc.entrepriseId },
    { $set: patch }
  );
  return publicFiche({ ...doc, ...patch });
}

async function createFiches(db, entrepriseId, rows) {
  const list = Array.isArray(rows) ? rows.slice(0, 30) : [];
  if (!list.length) return { error: 'Aucune entreprise cochée.' };
  const values = [];
  const warnings = [];
  list.forEach((row) => {
    const built = ficheFromEntreprise(row);
    if (built.error) warnings.push(built.error);
    else values.push(built.value);
  });
  if (!values.length) return { error: warnings[0] || 'Aucune fiche créée.' };

  const fiches = [];
  for (const value of values) {
    const fiche = await saveOne(db, entrepriseId, value);
    fiches.push(fiche);
  }
  return { value: { fiches, warnings } };
}

async function listFiches(db, entrepriseId, limit) {
  const asked = Number(limit);
  const cap = Number.isFinite(asked) ? Math.min(200, Math.max(1, Math.round(asked))) : 200;
  const col = await collectionOf(db);
  const rows = await col.find({ entrepriseId: String(entrepriseId) })
    .sort({ createdAt: -1 })
    .limit(cap)
    .toArray();
  const ready = [];
  for (const row of rows) ready.push(await ensureContactIds(col, row));
  return ready.map(publicFiche);
}

async function publishFiche(db, entrepriseId, ficheId) {
  const col = await collectionOf(db);
  const doc = await col.findOne({
    ficheId: String(ficheId || '').trim(),
    entrepriseId: String(entrepriseId)
  });
  if (!doc) {
    const error = new Error('Fiche introuvable.');
    error.status = 404;
    throw error;
  }
  if (doc.role !== 'client' && doc.role !== 'fournisseur') {
    const error = new Error('Choisissez client ou fournisseur avant de transférer vers GDERPI.');
    error.status = 400;
    throw error;
  }
  if (doc.origine === 'appel' || !/^\d{9}$/.test(String(doc.siren || ''))) {
    const error = new Error('Cette fiche vient d\'un appel. Complétez un SIREN avant de la transférer.');
    error.status = 400;
    throw error;
  }
  if (linkedId(doc) || (doc.gderpiId && doc.gderpiRole === doc.role)) return publicFiche(doc);
  const published = await pushFicheToGderpi(db, entrepriseId, doc);
  return rememberPublication(col, doc, published);
}

async function setFicheRole(db, entrepriseId, ficheId, role) {
  const kind = role === 'fournisseur' || role === 'client' ? role : '';
  if (role && !kind) {
    const error = new Error('Choisissez client ou fournisseur.');
    error.status = 400;
    throw error;
  }
  const col = await collectionOf(db);
  const doc = await col.findOne({
    ficheId: String(ficheId || '').trim(),
    entrepriseId: String(entrepriseId)
  });
  if (!doc) {
    const error = new Error('Fiche introuvable.');
    error.status = 404;
    throw error;
  }
  const patch = { role: kind, updatedAt: new Date() };
  if (doc.gderpiId && !doc.gderpiRole && (doc.role === 'client' || doc.role === 'fournisseur')) {
    patch.gderpiRole = doc.role;
    if (doc.role === 'client') patch.gderpiClientId = doc.gderpiId;
    if (doc.role === 'fournisseur') patch.gderpiFournisseurId = doc.gderpiId;
  }
  await col.updateOne(
    { ficheId: doc.ficheId, entrepriseId: doc.entrepriseId },
    { $set: patch }
  );
  return publicFiche({ ...doc, ...patch });
}

async function addFicheContact(db, entrepriseId, ficheId, raw, actorUserId) {
  const built = extraContact(raw);
  if (built.error) {
    const error = new Error(built.error);
    error.status = 400;
    throw error;
  }
  const col = await collectionOf(db);
  const doc = await col.findOne({
    ficheId: String(ficheId || '').trim(),
    entrepriseId: String(entrepriseId)
  });
  if (!doc) {
    const error = new Error('Fiche introuvable.');
    error.status = 404;
    throw error;
  }
  const owned = await ensureContactIds(col, doc);
  const contacts = Array.isArray(owned.contacts) ? owned.contacts.slice() : [];
  const contactId = String((raw && raw.contactId) || '').trim();
  let saved = built.value;
  let isNew = true;
  if (contactId) {
    const index = contacts.findIndex(function (item) { return item.contactId === contactId; });
    if (index < 0) {
      const error = new Error('Contact introuvable.');
      error.status = 404;
      throw error;
    }
    const previous = contacts[index];
    saved = {
      ...previous,
      ...built.value,
      fonction: built.value.fonction || previous.fonction || '',
      contactId,
      principal: previous.principal === true
    };
    contacts[index] = saved;
    isNew = false;
  } else {
    saved = { ...built.value, contactId: crypto.randomUUID(), principal: false };
    contacts.push(saved);
  }
  await col.updateOne(
    { ficheId: doc.ficheId, entrepriseId: doc.entrepriseId },
    { $set: { contacts, updatedAt: new Date() } }
  );

  let gderpiMessage = doc.gderpiMessage || '';
  const orgId = organisationId(doc);
  const canSync = isNew && orgId && (saved.nom || saved.prenom || saved.email);
  if (canSync) {
    try {
      const createContact = require(path.join(
        __dirname,
        '../../../annuaire/backend/services/contacts/createContact'
      ));
      await createContact(db, entrepriseId, {
        organisationId: orgId,
        prenom: saved.prenom,
        nom: saved.nom,
        fonction: saved.fonction,
        email: saved.email,
        telephone: saved.telephone,
        serviceLibelle: saved.service,
        principal: false,
        scope: 'externe'
      }, { actorUserId });
      gderpiMessage = '';
    } catch (error) {
      gderpiMessage = error.message || 'Le contact est sur la fiche, pas encore dans l\'annuaire.';
    }
  } else if (isNew && orgId && saved.telephone && !saved.nom && !saved.prenom) {
    gderpiMessage = 'Le numéro est sur la fiche. Ajoutez un nom pour le recopier dans GDERPI.';
  }
  if (gderpiMessage !== (doc.gderpiMessage || '')) {
    await col.updateOne(
      { ficheId: doc.ficheId, entrepriseId: doc.entrepriseId },
      { $set: { gderpiMessage } }
    );
  }
  return publicFiche({ ...doc, contacts, gderpiMessage });
}

function sameTail(left, right) {
  const a = String(left || '').replace(/\D/g, '');
  const b = String(right || '').replace(/\D/g, '');
  return a.length >= 9 && b.length >= 9 && a.slice(-9) === b.slice(-9);
}

async function createAppelFiche(db, entrepriseId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const phone = String(src.telephone || '').replace(/\D/g, '');
  const profil = src.profil === 'visiteur' || src.profil === 'investisseur' || src.profil === 'client'
    ? src.profil
    : 'client';
  const person = [src.prenom, src.nom].map(function (item) { return String(item || '').trim(); }).filter(Boolean).join(' ');
  const raisonSociale = String(src.raisonSociale || '').trim().slice(0, 180)
    || person.slice(0, 180)
    || (profil === 'visiteur' ? 'Visiteur ' + phone.slice(-4) : '');
  if (!raisonSociale) {
    const error = new Error('Indiquez l\'entreprise.');
    error.status = 400;
    throw error;
  }
  if (phone.length < 9) {
    const error = new Error('Numéro trop court.');
    error.status = 400;
    throw error;
  }
  const siren = ('T' + phone.slice(-8)).slice(0, 9);
  const col = await collectionOf(db);
  const owned = await col.find({ entrepriseId: String(entrepriseId) }).limit(400).toArray();
  const existing = (owned || []).find(function (row) {
    return (row.contacts || []).some(function (contact) { return sameTail(contact.telephone, phone); });
  });
  if (existing) {
    const knownCompany = /^\d{9}$/.test(String(existing.siren || ''));
    if (profil !== 'client' && !existing.profil && !knownCompany) {
      await col.updateOne(
        { ficheId: existing.ficheId, entrepriseId: existing.entrepriseId },
        { $set: { profil: profil, updatedAt: new Date() } }
      );
      existing.profil = profil;
    }
    return publicFiche(await ensureContactIds(col, existing));
  }
  const found = await col.findOne({
    entrepriseId: String(entrepriseId),
    siren: siren,
    role: 'client'
  });
  if (found) return publicFiche(await ensureContactIds(col, found));
  const now = new Date();
  const doc = {
    ficheId: crypto.randomUUID(),
    entrepriseId: String(entrepriseId),
    origine: 'appel',
    role: 'client',
    profil: profil,
    siren: siren,
    siret: '',
    raisonSociale: raisonSociale,
    enseigne: '',
    adresse: '',
    codePostal: '',
    ville: '',
    activite: '',
    effectif: '',
    etat: 'actif',
    ficheUrl: '',
    prospectionCommerciale: true,
    contacts: [{
      contactId: crypto.randomUUID(),
      prenom: String(src.prenom || '').trim().slice(0, 80),
      nom: String(src.nom || '').trim().slice(0, 120),
      fonction: '',
      service: '',
      email: String(src.email || '').trim().slice(0, 160),
      telephone: phone,
      principal: true
    }],
    suivis: [],
    gderpiId: '',
    gderpiRole: '',
    gderpiClientId: '',
    gderpiFournisseurId: '',
    annuaireOrganisationId: '',
    gderpiMessage: '',
    createdAt: now,
    updatedAt: now
  };
  await col.insertOne(doc);
  return publicFiche(doc);
}

module.exports = {
  createFiches,
  listFiches,
  publishFiche,
  setFicheRole,
  addFicheContact,
  createAppelFiche,
  loadOwnedFiche,
  publicFiche,
  patchFiche
};
