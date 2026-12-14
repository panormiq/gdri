/**
 * FICHIER : modules/prospect/backend/services/campaignRecipients.js
 * RÔLE : Destinataires d'une campagne : contacts mail des fiches et des clients GDERPI.
 */

const crypto = require('crypto');

const FICHES = 'prospect_fiches';
const CLIENTS = 'gderpi_clients';
const FOURNISSEURS = 'gderpi_fournisseurs';
const ORGS = 'annuaire_organisations';
const CONTACTS = 'annuaire_contacts';

function mailOf(value) {
  return String(value || '').trim().toLowerCase();
}

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function ficheType(fiche) {
  if (!fiche) return 'prospect';
  if (fiche.type === 'client' || fiche.role === 'client') return 'client';
  if (fiche.type === 'fournisseur' || fiche.role === 'fournisseur') return 'fournisseur';
  return 'prospect';
}

function ficheKey(fiche) {
  return fiche ? (fiche.ficheId || fiche.id || '') : '';
}

function companyName(fiche, client, org) {
  return (fiche && fiche.raisonSociale)
    || (client && (client.raisonSociale || [client.prenom, client.nom].filter(Boolean).join(' ')))
    || (org && (org.raisonSociale || org.nom))
    || 'Client';
}

function remember(index, key, fiche) {
  if (key && fiche && !index[key]) index[key] = fiche;
}

function indexFiches(fiches) {
  const byClient = {};
  const byOrg = {};
  const bySiret = {};
  (fiches || []).forEach(function (fiche) {
    remember(byClient, fiche.gderpiClientId, fiche);
    if (fiche.role === 'client' || fiche.gderpiRole === 'client' || !fiche.role) {
      remember(byClient, fiche.gderpiId, fiche);
    }
    remember(byOrg, fiche.annuaireOrganisationId, fiche);
    remember(byOrg, fiche.annuaireClientId, fiche);
    const siret = String(fiche.siret || '').replace(/\D/g, '');
    remember(bySiret, siret, fiche);
  });
  return { byClient: byClient, byOrg: byOrg, bySiret: bySiret };
}

function phoneOf(value) {
  return String(value || '').trim();
}

function phoneKey(value) {
  return phoneOf(value).replace(/\D/g, '');
}

function addRow(rows, seen, row) {
  const email = mailOf(row.email);
  const telephone = phoneOf(row.telephone);
  const digits = phoneKey(telephone);
  const hasMail = email.indexOf('@') > 0;
  if (!hasMail && digits.length < 8) return;
  const key = (mailOf(row.raisonSociale) || row.gderpiClientId || row.ficheId) + '|' + (hasMail ? email : digits);
  const existing = seen[key];
  if (existing) {
    if (!existing.contactId && row.contactId) existing.contactId = row.contactId;
    if (!existing.ficheId && row.ficheId) existing.ficheId = row.ficheId;
    if (!existing.gderpiClientId && row.gderpiClientId) existing.gderpiClientId = row.gderpiClientId;
    if (!existing.telephone && telephone) existing.telephone = telephone;
    if (!existing.email && hasMail) existing.email = email;
    if (!existing.fonction && row.fonction) existing.fonction = row.fonction;
    if (row.type === 'client') existing.type = 'client';
    return;
  }
  const saved = {
    ficheId: row.ficheId || '',
    contactId: row.contactId || '',
    gderpiClientId: row.gderpiClientId || '',
    raisonSociale: row.raisonSociale || 'Entreprise',
    prenom: row.prenom || '',
    nom: row.nom || '',
    fonction: row.fonction || '',
    email: hasMail ? email : '',
    telephone: telephone,
    type: row.type || 'prospect'
  };
  seen[key] = saved;
  rows.push(saved);
}

function mergeRecipients(fiches, clients, orgs, annuaireContacts) {
  const rows = [];
  const seen = {};
  const index = indexFiches(fiches);
  const orgById = {};
  const orgByClient = {};
  (orgs || []).forEach(function (org) {
    if (org.organisationId) orgById[org.organisationId] = org;
    if (org.gderpiClientId) orgByClient[org.gderpiClientId] = org;
  });
  const peopleByOrg = {};
  (annuaireContacts || []).forEach(function (contact) {
    const orgId = contact.organisationId;
    if (!orgId) return;
    if (!peopleByOrg[orgId]) peopleByOrg[orgId] = [];
    peopleByOrg[orgId].push(contact);
  });

  (fiches || []).forEach(function (fiche) {
    const type = ficheType(fiche);
    (fiche.contacts || []).forEach(function (contact) {
      addRow(rows, seen, {
        ficheId: ficheKey(fiche),
        contactId: contact.contactId || '',
        gderpiClientId: fiche.gderpiClientId || (type === 'client' ? (fiche.gderpiId || '') : ''),
        raisonSociale: fiche.raisonSociale,
        prenom: contact.prenom,
        nom: contact.nom,
        fonction: contact.fonction,
        email: contact.email || contact.mail || contact.courriel,
        telephone: contact.telephone,
        type: type
      });
    });
  });

  (clients || []).forEach(function (client) {
    const clientId = String(client.clientId || '');
    const org = orgByClient[clientId] || orgById[client.annuaireOrganisationId] || null;
    const siret = String(client.siret || (org && org.siret) || '').replace(/\D/g, '');
    const fiche = index.byClient[clientId]
      || (org && index.byOrg[org.organisationId])
      || (siret && index.bySiret[siret])
      || null;
    const raison = companyName(fiche, client, org);
    const people = org ? (peopleByOrg[org.organisationId] || []) : [];
    people.forEach(function (contact) {
      const email = mailOf(contact.email);
      const onFiche = fiche && (fiche.contacts || []).find(function (item) {
        return mailOf(item.email || item.mail) === email;
      });
      addRow(rows, seen, {
        ficheId: ficheKey(fiche),
        contactId: onFiche ? (onFiche.contactId || '') : '',
        gderpiClientId: clientId,
        raisonSociale: raison,
        prenom: contact.prenom,
        nom: contact.nom,
        fonction: contact.fonction,
        email: email,
        telephone: contact.telephone,
        type: 'client'
      });
    });
    [
      org && { email: org.email, telephone: org.telephone },
      { email: client.email, telephone: client.telephone }
    ].forEach(function (item) {
      if (!item) return;
      addRow(rows, seen, {
        ficheId: ficheKey(fiche),
        gderpiClientId: clientId,
        raisonSociale: raison,
        prenom: client.prenom || '',
        nom: client.nom || raison,
        email: item.email,
        telephone: item.telephone,
        type: 'client'
      });
    });
  });

  rows.sort(function (a, b) {
    return String(a.raisonSociale).localeCompare(String(b.raisonSociale), 'fr')
      || String(a.nom).localeCompare(String(b.nom), 'fr')
      || String(a.email).localeCompare(String(b.email), 'fr');
  });
  return rows;
}

async function loadDirectory(db, entrepriseId) {
  const eid = String(entrepriseId);
  const fiches = await db.collection(FICHES).find({ entrepriseId: eid }).sort({ updatedAt: -1 }).limit(1000).toArray();
  const clients = await db.collection(CLIENTS).find(
    { entrepriseId: eid },
    { projection: { clientId: 1, raisonSociale: 1, prenom: 1, nom: 1, siret: 1, email: 1, telephone: 1, annuaireOrganisationId: 1 } }
  ).limit(1000).toArray();
  const fournisseurs = await db.collection(FOURNISSEURS).find(
    { entrepriseId: eid },
    { projection: { fournisseurId: 1, annuaireOrganisationId: 1 } }
  ).limit(1000).toArray();
  const clientIds = clients.map(function (client) { return client.clientId; }).filter(Boolean);
  const linkedOrgIds = clients.map(function (client) { return client.annuaireOrganisationId; }).filter(Boolean);
  const fournisseurIds = fournisseurs.map(function (row) { return row.fournisseurId; }).filter(Boolean);
  const fournisseurOrgIds = fournisseurs.map(function (row) { return row.annuaireOrganisationId; }).filter(Boolean);
  const orgQuery = [];
  if (clientIds.length) orgQuery.push({ gderpiClientId: { $in: clientIds } });
  if (linkedOrgIds.length) orgQuery.push({ organisationId: { $in: linkedOrgIds } });
  if (fournisseurIds.length) orgQuery.push({ gderpiFournisseurId: { $in: fournisseurIds } });
  if (fournisseurOrgIds.length) orgQuery.push({ organisationId: { $in: fournisseurOrgIds } });
  const orgs = orgQuery.length
    ? await db.collection(ORGS).find({ entrepriseId: eid, $or: orgQuery }).limit(2000).toArray()
    : [];
  const orgIds = orgs.map(function (org) { return org.organisationId; }).filter(Boolean);
  const annuaireContacts = orgIds.length
    ? await db.collection(CONTACTS).find({
      entrepriseId: eid,
      organisationId: { $in: orgIds }
    }).limit(2000).toArray()
    : [];
  const orgById = {};
  const orgByClient = {};
  const orgByFournisseur = {};
  orgs.forEach(function (org) {
    if (org.organisationId) orgById[org.organisationId] = org;
    if (org.gderpiClientId) orgByClient[org.gderpiClientId] = org;
    if (org.gderpiFournisseurId) orgByFournisseur[org.gderpiFournisseurId] = org;
  });
  const peopleByOrg = {};
  annuaireContacts.forEach(function (contact) {
    if (!contact.organisationId) return;
    if (!peopleByOrg[contact.organisationId]) peopleByOrg[contact.organisationId] = [];
    peopleByOrg[contact.organisationId].push(contact);
  });
  return {
    fiches: fiches,
    clients: clients,
    orgs: orgs,
    annuaireContacts: annuaireContacts,
    orgById: orgById,
    orgByClient: orgByClient,
    orgByFournisseur: orgByFournisseur,
    peopleByOrg: peopleByOrg
  };
}

async function listCampaignRecipients(db, entrepriseId) {
  const directory = await loadDirectory(db, entrepriseId);
  return mergeRecipients(directory.fiches, directory.clients, directory.orgs, directory.annuaireContacts);
}

function directoryPeople(raw, directory) {
  const clientId = String(
    raw.gderpiClientId
    || ((raw.role === 'client' || raw.gderpiRole === 'client') ? raw.gderpiId : '')
    || ''
  );
  const fournisseurId = String(
    raw.gderpiFournisseurId
    || ((raw.role === 'fournisseur' || raw.gderpiRole === 'fournisseur') ? raw.gderpiId : '')
    || ''
  );
  const org = directory.orgByClient[clientId]
    || (directory.orgByFournisseur && directory.orgByFournisseur[fournisseurId])
    || directory.orgById[raw.annuaireOrganisationId]
    || directory.orgById[raw.annuaireClientId]
    || directory.orgById[raw.annuaireFournisseurId]
    || null;
  const people = org && directory.peopleByOrg[org.organisationId]
    ? directory.peopleByOrg[org.organisationId].slice()
    : [];
  if (org && phoneKey(org.telephone).length >= 8) {
    people.push({
      prenom: '',
      nom: 'Standard',
      email: org.email || '',
      telephone: org.telephone,
      contactId: ''
    });
  }
  return people;
}

function mergePeopleIntoFiche(fiche, people) {
  const contacts = (fiche.contacts || []).map(function (contact) { return { ...contact }; });
  people.forEach(function (person) {
    const email = mailOf(person.email);
    const telephone = phoneOf(person.telephone);
    const found = contacts.find(function (contact) {
      const sameMail = email && mailOf(contact.email) === email;
      const left = phoneKey(contact.telephone);
      const right = phoneKey(telephone);
      const samePhone = left.length >= 8 && right.length >= 8 && left.slice(-9) === right.slice(-9);
      return sameMail || samePhone;
    });
    if (found) {
      if (phoneKey(found.telephone).length < 8 && telephone) found.telephone = telephone;
      if (!mailOf(found.email) && email) found.email = email;
      return;
    }
    if (!email && phoneKey(telephone).length < 8) return;
    contacts.push({
      contactId: person.contactId || '',
      prenom: person.prenom || '',
      nom: person.nom || '',
      fonction: person.fonction || '',
      service: person.serviceLibelle || person.service || '',
      email: email,
      telephone: telephone,
      principal: person.principal === true,
      annuaireOnly: true
    });
  });
  return { ...fiche, contacts: contacts };
}

async function enrichListedFiches(db, entrepriseId, publicFiches) {
  const directory = await loadDirectory(db, entrepriseId);
  const rawById = {};
  directory.fiches.forEach(function (fiche) { rawById[fiche.ficheId] = fiche; });
  return (publicFiches || []).map(function (fiche) {
    const raw = rawById[fiche.id] || {};
    return mergePeopleIntoFiche(fiche, directoryPeople(raw, directory));
  });
}

function sirenOf(client) {
  const siret = String(client.siret || '').replace(/\D/g, '');
  if (siret.length >= 9) return siret.slice(0, 9);
  const raw = String(client.clientId || '').replace(/[^a-zA-Z0-9]/g, '');
  return ('C' + (raw + '00000000').slice(0, 8)).slice(0, 9);
}

async function ensureClientFiche(db, entrepriseId, clientId) {
  const eid = String(entrepriseId);
  const cid = String(clientId || '').trim();
  if (!cid) return '';
  const col = db.collection(FICHES);
  const linked = await col.findOne({
    entrepriseId: eid,
    $or: [
      { gderpiClientId: cid },
      { gderpiId: cid, role: 'client' },
      { gderpiId: cid, gderpiRole: 'client' }
    ]
  });
  if (linked) return linked.ficheId;
  const client = await db.collection(CLIENTS).findOne({ entrepriseId: eid, clientId: cid });
  if (!client) return '';
  const siren = sirenOf(client);
  const siret = String(client.siret || '').replace(/\D/g, '');
  const same = await col.findOne({
    entrepriseId: eid,
    $or: [
      { siren: siren, role: 'client' },
      ...(siret ? [{ siret: siret }] : [])
    ]
  });
  const orgId = text(client.annuaireOrganisationId, 80);
  if (same) {
    await col.updateOne(
      { ficheId: same.ficheId, entrepriseId: eid },
      { $set: {
        gderpiClientId: cid,
        gderpiId: same.gderpiId || cid,
        gderpiRole: same.gderpiRole || 'client',
        role: same.role || 'client',
        annuaireOrganisationId: same.annuaireOrganisationId || orgId,
        updatedAt: new Date()
      } }
    );
    return same.ficheId;
  }
  const now = new Date();
  const doc = {
    ficheId: crypto.randomUUID(),
    entrepriseId: eid,
    role: 'client',
    siren: siren,
    siret: siret,
    raisonSociale: companyName(null, client, null),
    enseigne: '',
    adresse: '',
    codePostal: '',
    ville: '',
    activite: '',
    effectif: '',
    etat: 'actif',
    ficheUrl: '',
    prospectionCommerciale: true,
    contacts: [],
    recherches: [],
    statut: '',
    action: '',
    suivis: [],
    gderpiId: cid,
    gderpiRole: 'client',
    gderpiClientId: cid,
    gderpiFournisseurId: '',
    annuaireOrganisationId: orgId,
    gderpiMessage: '',
    origine: 'client',
    createdAt: now,
    updatedAt: now
  };
  try {
    await col.insertOne(doc);
  } catch (error) {
    if (error && error.code !== 11000) throw error;
    const again = await col.findOne({ entrepriseId: eid, siren: siren, role: 'client' });
    return again ? again.ficheId : '';
  }
  return doc.ficheId;
}

async function attachEmailContact(db, entrepriseId, ficheId, person) {
  const eid = String(entrepriseId);
  const col = db.collection(FICHES);
  const doc = await col.findOne({ ficheId: String(ficheId), entrepriseId: eid });
  if (!doc) return '';
  const email = mailOf(person.email);
  const contacts = Array.isArray(doc.contacts) ? doc.contacts.slice() : [];
  const found = contacts.find(function (item) { return mailOf(item.email) === email; });
  if (found) return found.contactId || '';
  const contactId = crypto.randomUUID();
  contacts.push({
    prenom: text(person.prenom, 80),
    nom: text(person.nom, 120),
    fonction: '',
    service: '',
    email: email,
    telephone: '',
    contactId: contactId,
    principal: false
  });
  await col.updateOne(
    { ficheId: doc.ficheId, entrepriseId: eid },
    { $set: { contacts: contacts, updatedAt: new Date() } }
  );
  return contactId;
}

async function resolveCampaignTarget(db, entrepriseId, item) {
  const src = item && typeof item === 'object' ? item : {};
  let ficheId = text(src.ficheId, 80);
  let contactId = text(src.contactId, 80);
  const email = mailOf(src.email);
  if (!ficheId && src.gderpiClientId) {
    ficheId = await ensureClientFiche(db, entrepriseId, src.gderpiClientId);
  }
  if (!ficheId) {
    const error = new Error('Entreprise introuvable pour ' + (email || 'ce contact') + '.');
    error.status = 400;
    throw error;
  }
  if (contactId) return { ficheId: ficheId, contactId: contactId };
  if (!email) {
    const error = new Error('E-mail manquant.');
    error.status = 400;
    throw error;
  }
  const doc = await db.collection(FICHES).findOne({ ficheId: ficheId, entrepriseId: String(entrepriseId) });
  const existing = doc && (doc.contacts || []).find(function (contact) {
    return mailOf(contact.email) === email;
  });
  if (existing && existing.contactId) return { ficheId: ficheId, contactId: existing.contactId };
  contactId = await attachEmailContact(db, entrepriseId, ficheId, {
    prenom: src.prenom,
    nom: src.nom,
    email: email
  });
  if (!contactId) {
    const error = new Error('Contact introuvable.');
    error.status = 400;
    throw error;
  }
  return { ficheId: ficheId, contactId: contactId };
}

module.exports = {
  mergeRecipients,
  listCampaignRecipients,
  enrichListedFiches,
  resolveCampaignTarget
};
