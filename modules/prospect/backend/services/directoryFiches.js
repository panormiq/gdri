/**
 * FICHIER : modules/prospect/backend/services/directoryFiches.js
 * RÔLE : Fait apparaître les clients et fournisseurs GDERPI et de l'annuaire dans la liste Relation.
 */

const crypto = require('crypto');
const { publicFiche } = require('./ficheStore');

const FICHES = 'prospect_fiches';
const CLIENTS = 'gderpi_clients';
const FOURNISSEURS = 'gderpi_fournisseurs';
const ORGS = 'annuaire_organisations';

function digits(value) {
  return String(value || '').replace(/\D/g, '');
}

function partyId(party, role) {
  const raw = role === 'fournisseur'
    ? (party && (party.fournisseurId || party.id))
    : (party && (party.clientId || party.id));
  return String(raw || '').trim();
}

function orgIdOf(party) {
  return String((party && (party.annuaireOrganisationId || party.organisationId)) || '').trim();
}

function anchorOf(party, role) {
  return partyId(party, role) || orgIdOf(party);
}

function sirenOf(party, role) {
  const siret = digits(party && party.siret);
  if (siret.length >= 9) return siret.slice(0, 9);
  const raw = anchorOf(party, role).replace(/[^a-zA-Z0-9]/g, '');
  const prefix = role === 'fournisseur' ? 'F' : 'C';
  return (prefix + (raw + '00000000').slice(0, 8)).slice(0, 9);
}

function placeOf(party) {
  const addr = (party && party.adresseFacturation)
    || (party && Array.isArray(party.adresses) ? party.adresses[0] : null)
    || {};
  return {
    adresse: String((party && party.adresse) || addr.adresse || '').trim(),
    codePostal: String((party && party.codePostal) || addr.codePostal || '').trim(),
    ville: String((party && party.ville) || addr.ville || '').trim()
  };
}

function nameOf(party, role) {
  const company = String((party && party.raisonSociale) || '').trim();
  if (company) return company;
  const person = [party && party.prenom, party && party.nom].filter(Boolean).join(' ').trim();
  if (person) return person;
  const contact = String((party && party.contactNom) || '').trim();
  if (contact) return contact;
  return role === 'fournisseur' ? 'Fournisseur' : 'Client';
}

function linked(fiche, id, role) {
  if (!fiche || !id) return false;
  if (role === 'fournisseur') {
    return fiche.gderpiFournisseurId === id
      || (fiche.gderpiId === id && (fiche.role === 'fournisseur' || fiche.gderpiRole === 'fournisseur'));
  }
  return fiche.gderpiClientId === id
    || (fiche.gderpiId === id && (fiche.role === 'client' || fiche.gderpiRole === 'client' || !fiche.gderpiRole));
}

function sameCompany(fiche, party, role) {
  if (!fiche) return false;
  if (fiche.role && fiche.role !== role) return false;
  const siret = digits(party && party.siret);
  if (siret && digits(fiche.siret) === siret) return true;
  const siren = sirenOf(party, role);
  return Boolean(siren) && fiche.siren === siren;
}

function sameOrganisation(fiche, party, role) {
  const orgId = orgIdOf(party);
  if (!fiche || !orgId) return false;
  if (fiche.role && fiche.role !== role) return false;
  return fiche.annuaireOrganisationId === orgId
    || fiche.annuaireClientId === orgId
    || fiche.annuaireFournisseurId === orgId;
}

function coverOf(fiches, party, role) {
  const id = partyId(party, role);
  const list = fiches || [];
  return list.find(function (fiche) { return linked(fiche, id, role); })
    || list.find(function (fiche) { return sameOrganisation(fiche, party, role); })
    || list.find(function (fiche) { return sameCompany(fiche, party, role); })
    || null;
}

function orgRoles(org) {
  const raw = Array.isArray(org && org.roles) ? org.roles : (org && org.role ? [org.role] : []);
  return raw.map(function (role) { return String(role || '').trim().toLowerCase(); });
}

function partiesFromOrganisation(org) {
  if (!org || org.isOwnEntity === true || org.gderpiBoutiqueId) return [];
  const roles = orgRoles(org);
  const orgId = String(org.organisationId || org.id || '').trim();
  if (!orgId) return [];
  return ['client', 'fournisseur'].filter(function (role) {
    return roles.indexOf(role) >= 0;
  }).map(function (role) {
    return {
      raisonSociale: org.raisonSociale,
      prenom: org.prenom,
      nom: org.nom,
      siret: org.siret,
      adresse: org.adresse,
      codePostal: org.codePostal,
      ville: org.ville,
      email: org.email,
      telephone: org.telephone,
      organisationId: orgId,
      annuaireOrganisationId: orgId,
      clientId: role === 'client' ? (org.gderpiClientId || '') : '',
      fournisseurId: role === 'fournisseur' ? (org.gderpiFournisseurId || '') : '',
      partyRole: role,
      fromAnnuaire: true,
      createdAt: org.createdAt
    };
  });
}

function linkPatch(found, party, role) {
  if (!found) return null;
  const id = partyId(party, role);
  const place = placeOf(party);
  const patch = {};
  if (!found.role) patch.role = role;
  if (id && role === 'client' && found.gderpiClientId !== id) patch.gderpiClientId = id;
  if (id && role === 'fournisseur' && found.gderpiFournisseurId !== id) patch.gderpiFournisseurId = id;
  if (id && !found.gderpiId) patch.gderpiId = id;
  if (id && !found.gderpiRole) patch.gderpiRole = role;
  if (!found.annuaireOrganisationId && orgIdOf(party)) {
    patch.annuaireOrganisationId = orgIdOf(party);
  }
  if (!found.raisonSociale) patch.raisonSociale = nameOf(party, role);
  if (!found.ville && place.ville) patch.ville = place.ville;
  if (!found.codePostal && place.codePostal) patch.codePostal = place.codePostal;
  if (!found.adresse && place.adresse) patch.adresse = place.adresse;
  if (!found.siret && digits(party.siret)) patch.siret = digits(party.siret);
  return Object.keys(patch).length ? patch : null;
}

function buildPartyDoc(entrepriseId, party, role) {
  const id = partyId(party, role);
  const place = placeOf(party);
  const now = new Date();
  return {
    ficheId: crypto.randomUUID(),
    entrepriseId: String(entrepriseId),
    role: role,
    siren: sirenOf(party, role),
    siret: digits(party.siret),
    raisonSociale: nameOf(party, role),
    enseigne: '',
    adresse: place.adresse,
    codePostal: place.codePostal,
    ville: place.ville,
    activite: '',
    effectif: '',
    etat: party.actif === false ? 'inactif' : 'actif',
    ficheUrl: '',
    prospectionCommerciale: true,
    contacts: [],
    recherches: [],
    statut: '',
    action: '',
    suivis: [],
    gderpiId: id,
    gderpiRole: id ? role : '',
    gderpiClientId: role === 'client' ? id : '',
    gderpiFournisseurId: role === 'fournisseur' ? id : '',
    annuaireOrganisationId: orgIdOf(party),
    gderpiMessage: '',
    origine: party.fromAnnuaire ? 'annuaire' : role,
    createdAt: party.createdAt instanceof Date ? party.createdAt : now,
    updatedAt: now
  };
}

function mergeRelationList(listed, parties) {
  const seen = {};
  const merged = [];
  (parties || []).forEach(function (fiche) {
    if (!fiche || !fiche.id || seen[fiche.id]) return;
    seen[fiche.id] = true;
    merged.push(fiche);
  });
  (listed || []).forEach(function (fiche) {
    if (!fiche || !fiche.id) return;
    if (!seen[fiche.id]) {
      seen[fiche.id] = true;
      merged.push(fiche);
      return;
    }
    const index = merged.findIndex(function (item) { return item.id === fiche.id; });
    const party = merged[index];
    merged[index] = {
      ...party,
      contacts: (fiche.contacts && fiche.contacts.length) ? fiche.contacts : party.contacts,
      suivis: (fiche.suivis && fiche.suivis.length) ? fiche.suivis : party.suivis,
      statut: fiche.statut || party.statut,
      action: fiche.action || party.action,
      ville: fiche.ville || party.ville,
      codePostal: fiche.codePostal || party.codePostal,
      adresse: fiche.adresse || party.adresse,
      activite: fiche.activite || party.activite
    };
  });
  return merged;
}

async function remember(col, fiches, doc) {
  const index = fiches.findIndex(function (item) { return item.ficheId === doc.ficheId; });
  if (index >= 0) fiches[index] = doc;
  else fiches.push(doc);
  return doc;
}

async function ensureParty(col, entrepriseId, fiches, party, role) {
  if (!anchorOf(party, role)) return null;
  let found = coverOf(fiches, party, role);
  if (found && !found.role) {
    const siren = found.siren || sirenOf(party, role);
    const clash = fiches.find(function (fiche) {
      return fiche.ficheId !== found.ficheId && fiche.siren === siren && fiche.role === role;
    });
    if (clash) found = clash;
  }
  if (found) {
    const patch = linkPatch(found, party, role);
    if (!patch) return found;
    patch.updatedAt = new Date();
    await col.updateOne(
      { ficheId: found.ficheId, entrepriseId: String(entrepriseId) },
      { $set: patch }
    );
    return remember(col, fiches, { ...found, ...patch });
  }
  const doc = buildPartyDoc(entrepriseId, party, role);
  try {
    await col.insertOne(doc);
  } catch (error) {
    if (!error || error.code !== 11000) throw error;
    const again = await col.findOne({
      entrepriseId: String(entrepriseId),
      siren: doc.siren,
      role: role
    });
    return again ? remember(col, fiches, again) : null;
  }
  return remember(col, fiches, doc);
}

async function relationParties(db, entrepriseId) {
  const eid = String(entrepriseId);
  const col = db.collection(FICHES);
  const [clients, fournisseurs, organisations, fiches] = await Promise.all([
    db.collection(CLIENTS).find({ entrepriseId: eid }).limit(1000).toArray(),
    db.collection(FOURNISSEURS).find({ entrepriseId: eid }).limit(1000).toArray(),
    db.collection(ORGS).find({
      entrepriseId: eid,
      roles: { $in: ['client', 'fournisseur'] }
    }).limit(2000).toArray(),
    col.find({ entrepriseId: eid }).limit(2000).toArray()
  ]);
  const ready = fiches.slice();
  const out = [];
  const seen = {};
  async function take(party, role) {
    const doc = await ensureParty(col, eid, ready, party, role);
    if (!doc || seen[doc.ficheId]) return;
    seen[doc.ficheId] = true;
    out.push(publicFiche(doc));
  }
  for (const client of clients) await take(client, 'client');
  for (const fournisseur of fournisseurs) await take(fournisseur, 'fournisseur');
  for (const org of organisations) {
    for (const party of partiesFromOrganisation(org)) {
      await take(party, party.partyRole);
    }
  }
  ready.forEach(function (doc) {
    if (doc.role !== 'client' && doc.role !== 'fournisseur') return;
    if (seen[doc.ficheId]) return;
    seen[doc.ficheId] = true;
    out.push(publicFiche(doc));
  });
  return out;
}

module.exports = {
  partyId,
  sirenOf,
  coverOf,
  partiesFromOrganisation,
  linkPatch,
  buildPartyDoc,
  mergeRelationList,
  relationParties
};
