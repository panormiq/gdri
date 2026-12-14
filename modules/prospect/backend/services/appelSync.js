/**
 * FICHIER : modules/prospect/backend/services/appelSync.js
 * RÔLE : Importe les appels du téléphone, les relie à une fiche, et journalise tel, SMS et mail.
 */

const crypto = require('crypto');
const { phoneDigits, samePhone, fold } = require('../../frontend/assets/js/appel-commands');
const { loadOwnedFiche, patchFiche, addFicheContact, createAppelFiche, publicFiche } = require('./ficheStore');
const { recordEnvoi } = require('./relationEnvoi');

const CALLS = 'relation_appels';

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function personLabel(contact) {
  return [contact && contact.prenom, contact && contact.nom].filter(Boolean).join(' ') || 'Contact';
}

function publicCall(doc, extra) {
  return {
    id: doc.appelId,
    at: doc.at instanceof Date ? doc.at.toISOString() : String(doc.at || ''),
    telephone: doc.telephone || '',
    direction: doc.direction || '',
    durationSec: doc.durationSec || 0,
    ficheId: doc.ficheId || '',
    contactId: doc.contactId || '',
    contactNom: doc.contactNom || '',
    annuairePrenom: doc.annuairePrenom || '',
    annuaireNom: doc.annuaireNom || '',
    clientNom: doc.clientNom || '',
    projectId: doc.projectId || '',
    noted: doc.noted === true,
    note: doc.note || '',
    ordinateur: doc.ordinateur === true,
    statut: doc.statut || '',
    action: doc.action || '',
    devis: (extra && extra.devis) || [],
    dossiers: (extra && extra.dossiers) || []
  };
}

async function loadFiches(db, entrepriseId) {
  const rows = await db.collection('prospect_fiches')
    .find({ entrepriseId: String(entrepriseId) })
    .limit(500)
    .toArray();
  return rows;
}

function matchPhone(fiches, telephone) {
  const hits = [];
  fiches.forEach(function (fiche) {
    (fiche.contacts || []).forEach(function (contact) {
      if (samePhone(contact.telephone, telephone)) hits.push({ fiche: fiche, contact: contact });
    });
  });
  return hits;
}

async function openWork(db, fiche) {
  if (!fiche) return { devis: [], dossiers: [] };
  const phone = ((fiche.contacts || [])[0] && (fiche.contacts || [])[0].telephone) || '';
  const name = fold(fiche.raisonSociale || '');
  const devisRows = await db.collection('gderpi_devis')
    .find({ entrepriseId: String(fiche.entrepriseId) })
    .limit(80)
    .toArray();
  const tokens = name.split(' ').filter(function (word) { return word.length >= 4; });
  const devis = devisRows.filter(function (row) {
    const statut = String(row.statut || '');
    if (statut === 'refuse' || statut === 'expire') return false;
    if (phone && samePhone(row.contactTelephone, phone)) return true;
    const blob = fold([row.contactNom, row.documentClient, row.objet].join(' '));
    return tokens.some(function (token) { return blob.includes(token); });
  }).slice(0, 5).map(function (row) {
    return {
      id: String(row.devisId || row.id || ''),
      numero: row.numero || '',
      objet: row.objet || '',
      statut: row.statut || '',
      pmCardId: row.pmCardId || ''
    };
  });
  const projects = await db.collection('doc_hub_projects').find({}).limit(80).toArray();
  const dossiers = projects.filter(function (row) {
    const title = fold(row.title || '');
    return tokens.some(function (token) { return title.includes(token); });
  }).slice(0, 5).map(function (row) {
    return { id: String(row._id || ''), title: row.title || '', reference: row.reference || '' };
  });
  return { devis: devis, dossiers: dossiers };
}

async function traceOnFiche(db, entrepriseId, fiche, contact, trace) {
  const sourceId = text(trace.sourceId, 160);
  if (sourceId) {
    const existing = await db.collection('relation_envois').findOne({
      entrepriseId: String(entrepriseId),
      source: 'relation',
      sourceId: sourceId
    });
    if (existing) return true;
  }
  const owned = await loadOwnedFiche(db, entrepriseId, fiche.ficheId);
  if (!owned) return false;
  const suivi = {
    suiviId: crypto.randomUUID(),
    at: trace.at instanceof Date ? trace.at : new Date(),
    canal: trace.canal,
    contactId: contact.contactId,
    contactNom: personLabel(contact),
    resume: text(trace.resume, 2000),
    statut: '',
    action: '',
    envoi: '',
    message: text(trace.message, 300)
  };
  const suivis = (Array.isArray(owned.suivis) ? owned.suivis : []).concat(suivi).slice(-50);
  await patchFiche(db, owned, { suivis: suivis });
  const kind = trace.canal === 'sms' || trace.canal === 'mail' || trace.canal === 'tel' || trace.canal === 'note'
    ? trace.canal
    : 'note';
  await recordEnvoi(db, entrepriseId, {
    kind: kind,
    titre: suivi.resume,
    detail: suivi.message,
    canal: trace.canal,
    ficheId: owned.ficheId,
    contactId: contact.contactId,
    contactNom: suivi.contactNom,
    clientNom: owned.raisonSociale || '',
    projectId: text(trace.projectId, 80),
    source: 'relation',
    sourceId: sourceId,
    statut: kind,
    liens: trace.liens || []
  });
  return true;
}

function livePatch(existing, raw, prenom, nom) {
  const patch = {};
  const duration = Math.max(0, Number(raw.durationSec) || 0);
  if (duration > (existing.durationSec || 0)) patch.durationSec = duration;
  if (prenom && !existing.annuairePrenom) patch.annuairePrenom = prenom;
  if (nom && !existing.annuaireNom) patch.annuaireNom = nom;
  return patch;
}

async function liveTwin(col, entrepriseId, telephone, at) {
  const rows = await col.find({
    entrepriseId: String(entrepriseId),
    telephone: telephone
  }).sort({ at: -1 }).limit(8).toArray();
  const when = at.getTime();
  return rows.find(function (row) {
    if (row.deleted === true) return false;
    const then = row.at instanceof Date ? row.at.getTime() : new Date(row.at).getTime();
    if (Number.isNaN(then)) return false;
    return Math.abs(when - then) <= 3 * 60 * 1000;
  }) || null;
}

async function rememberCall(db, entrepriseId, userId, raw, fiches) {
  const telephone = phoneDigits(raw.telephone || raw.number || '');
  const at = raw.at ? new Date(raw.at) : new Date();
  if (!telephone || Number.isNaN(at.getTime())) return null;
  const sourceKey = telephone + '|' + at.toISOString();
  const col = db.collection(CALLS);
  const existing = await col.findOne({ entrepriseId: String(entrepriseId), sourceKey: sourceKey });
  const hit = matchPhone(fiches, telephone)[0];
  const prenom = text(raw.prenom, 80);
  const nom = text(raw.nom, 80);
  const current = (existing && existing.deleted !== true) ? existing : await liveTwin(col, entrepriseId, telephone, at);
  if (existing && existing.deleted === true) return null;
  if (current) {
    const patch = livePatch(current, raw, prenom, nom);
    if (Object.keys(patch).length) {
      await col.updateOne(
        { entrepriseId: current.entrepriseId, appelId: current.appelId },
        { $set: patch }
      );
      return Object.assign({}, current, patch);
    }
    return current;
  }
  const doc = {
    appelId: crypto.randomUUID(),
    entrepriseId: String(entrepriseId),
    userId: String(userId || ''),
    sourceKey: sourceKey,
    telephone: telephone,
    at: at,
    direction: raw.direction === 'sortant' ? 'sortant' : 'entrant',
    durationSec: Math.max(0, Number(raw.durationSec) || 0),
    ficheId: hit ? hit.fiche.ficheId : '',
    contactId: hit ? (hit.contact.contactId || '') : '',
    contactNom: hit ? personLabel(hit.contact) : '',
    annuairePrenom: prenom,
    annuaireNom: nom,
    clientNom: hit ? (hit.fiche.raisonSociale || '') : '',
    projectId: '',
    noted: false,
    createdAt: new Date()
  };
  await col.insertOne(doc);
  return doc;
}

async function importCalls(db, entrepriseId, userId, calls) {
  const list = Array.isArray(calls) ? calls.slice(0, 40) : [];
  const fiches = await loadFiches(db, entrepriseId);
  const saved = [];
  for (const call of list) {
    const doc = await rememberCall(db, entrepriseId, userId, call, fiches);
    if (doc && doc.deleted !== true) saved.push(doc);
  }
  return hydrate(db, saved);
}

async function hydrate(db, docs) {
  const out = [];
  for (const doc of docs) {
    let extra = { devis: [], dossiers: [] };
    if (doc.ficheId) {
      const fiche = await db.collection('prospect_fiches').findOne({
        entrepriseId: doc.entrepriseId,
        ficheId: doc.ficheId
      });
      if (fiche) extra = await openWork(db, fiche);
    }
    out.push(publicCall(doc, extra));
  }
  return out;
}

function keptCalls(rows) {
  return rows.filter(function (row) { return row.deleted !== true; });
}

async function listCalls(db, entrepriseId) {
  const rows = await db.collection(CALLS)
    .find({ entrepriseId: String(entrepriseId) })
    .sort({ at: -1 })
    .limit(80)
    .toArray();
  return hydrate(db, keptCalls(rows).slice(0, 40));
}

function sameInstant(left, right) {
  const a = left instanceof Date ? left.getTime() : new Date(left).getTime();
  const b = right instanceof Date ? right.getTime() : new Date(right).getTime();
  return !Number.isNaN(a) && a === b;
}

function autoResume(direction) {
  return direction === 'sortant' ? 'Appel sortant.' : 'Appel entrant.';
}

async function removeCall(db, entrepriseId, appelId) {
  const col = db.collection(CALLS);
  const doc = await col.findOne({
    entrepriseId: String(entrepriseId),
    appelId: String(appelId || '')
  });
  if (!doc || doc.deleted === true) {
    const error = new Error('Appel introuvable.');
    error.status = 404;
    throw error;
  }
  const sourceId = doc.sourceKey ? 'appel:' + doc.sourceKey : '';
  if (sourceId) {
    await db.collection('relation_envois').deleteOne({
      entrepriseId: doc.entrepriseId,
      source: 'relation',
      sourceId: sourceId
    });
  }
  let fiche = null;
  if (doc.ficheId) {
    const owned = await loadOwnedFiche(db, entrepriseId, doc.ficheId);
    if (owned) {
      const resume = autoResume(doc.direction);
      const suivis = (owned.suivis || []).filter(function (item) {
        if (item.canal !== 'tel' || item.resume !== resume) return true;
        if (doc.contactId && item.contactId && item.contactId !== doc.contactId) return true;
        return !sameInstant(item.at, doc.at);
      });
      fiche = suivis.length === (owned.suivis || []).length
        ? publicFiche(owned)
        : await patchFiche(db, owned, { suivis: suivis });
    }
  }
  await col.updateOne(
    { entrepriseId: doc.entrepriseId, appelId: doc.appelId },
    { $set: { deleted: true } }
  );
  return { id: doc.appelId, fiche: fiche && fiche.id ? fiche : null };
}

async function attachCall(db, entrepriseId, appelId, raw) {
  const col = db.collection(CALLS);
  const doc = await col.findOne({
    entrepriseId: String(entrepriseId),
    appelId: String(appelId || '')
  });
  if (!doc || doc.deleted === true) {
    const error = new Error('Appel introuvable.');
    error.status = 404;
    throw error;
  }
  const src = raw && typeof raw === 'object' ? raw : {};
  let fiche = null;
  if (text(src.ficheId, 80)) {
    fiche = await loadOwnedFiche(db, entrepriseId, src.ficheId);
    if (!fiche) {
      const error = new Error('Entreprise introuvable.');
      error.status = 404;
      throw error;
    }
    const known = (fiche.contacts || []).find(function (contact) {
      return samePhone(contact.telephone, doc.telephone);
    });
    if (!known) {
      fiche = await addFicheContact(db, entrepriseId, fiche.ficheId, {
        prenom: src.prenom,
        nom: src.nom,
        telephone: doc.telephone,
        email: src.email
      });
      const owned = await loadOwnedFiche(db, entrepriseId, fiche.id || fiche.ficheId);
      fiche = owned || fiche;
    }
  } else {
    const created = await createAppelFiche(db, entrepriseId, {
      raisonSociale: src.entreprise || src.raisonSociale,
      telephone: doc.telephone,
      prenom: src.prenom,
      nom: src.nom,
      email: src.email
    });
    fiche = await loadOwnedFiche(db, entrepriseId, created.id);
  }
  if (fiche && !fiche.ficheId && fiche.id) fiche.ficheId = fiche.id;
  const contact = (fiche.contacts || []).find(function (item) {
    return samePhone(item.telephone, doc.telephone);
  }) || (fiche.contacts || [])[0];
  if (!contact) {
    const error = new Error('Contact non créé.');
    error.status = 400;
    throw error;
  }
  const patch = {
    ficheId: fiche.ficheId,
    contactId: contact.contactId,
    contactNom: personLabel(contact),
    clientNom: fiche.raisonSociale || '',
    projectId: text(src.projectId, 80)
  };
  await col.updateOne(
    { entrepriseId: doc.entrepriseId, appelId: doc.appelId },
    { $set: patch }
  );
  const next = { ...doc, ...patch };
  const [hydrated] = await hydrate(db, [next]);
  return hydrated;
}

async function shareMessage(db, entrepriseId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const canal = src.canal === 'mail' ? 'mail' : 'sms';
  const body = text(src.texte || src.text, 4000);
  if (!body) {
    const error = new Error('Le message est vide.');
    error.status = 400;
    throw error;
  }
  const fiches = await loadFiches(db, entrepriseId);
  const phone = phoneDigits(src.telephone || '');
  const email = text(src.email, 160).toLowerCase();
  let hit = phone ? matchPhone(fiches, phone)[0] : null;
  if (!hit && email) {
    fiches.some(function (fiche) {
      const contact = (fiche.contacts || []).find(function (item) {
        return String(item.email || '').toLowerCase() === email;
      });
      if (contact) {
        hit = { fiche: fiche, contact: contact };
        return true;
      }
      return false;
    });
  }
  if (!hit && text(src.ficheId, 80)) {
    const fiche = fiches.find(function (item) { return item.ficheId === text(src.ficheId, 80); });
    if (fiche) hit = { fiche: fiche, contact: (fiche.contacts || [])[0] };
  }
  if (!hit || !hit.contact) {
    return { matched: false, telephone: phone, email: email, texte: body, canal: canal };
  }
  const sourceId = canal + ':' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 16);
  await traceOnFiche(db, entrepriseId, hit.fiche, hit.contact, {
    canal: canal,
    resume: body,
    message: canal === 'mail' ? 'Mail partagé.' : 'Texto partagé.',
    sourceId: sourceId,
    projectId: text(src.projectId, 80)
  });
  return {
    matched: true,
    ficheId: hit.fiche.ficheId,
    clientNom: hit.fiche.raisonSociale || '',
    contactNom: personLabel(hit.contact),
    canal: canal
  };
}

async function markComputer(db, entrepriseId, appelId) {
  const col = db.collection(CALLS);
  const doc = await col.findOne({ entrepriseId: String(entrepriseId), appelId: String(appelId || '') });
  if (!doc || doc.deleted === true) {
    const error = new Error('Appel introuvable.');
    error.status = 404;
    throw error;
  }
  await col.updateOne(
    { entrepriseId: doc.entrepriseId, appelId: doc.appelId },
    { $set: { ordinateur: true } }
  );
  const [hydrated] = await hydrate(db, [Object.assign({}, doc, { ordinateur: true })]);
  return hydrated;
}

async function noteCall(db, entrepriseId, appelId, resume) {
  const col = db.collection(CALLS);
  const doc = await col.findOne({ entrepriseId: String(entrepriseId), appelId: String(appelId || '') });
  if (!doc || doc.deleted === true) {
    const error = new Error('Appel introuvable.');
    error.status = 404;
    throw error;
  }
  const textNote = text(resume, 2000);
  if (!textNote) {
    const error = new Error('La note est vide.');
    error.status = 400;
    throw error;
  }
  await col.updateOne(
    { entrepriseId: doc.entrepriseId, appelId: doc.appelId },
    { $set: { noted: true, note: textNote } }
  );
  const [hydrated] = await hydrate(db, [{ ...doc, noted: true, note: textNote }]);
  return hydrated;
}

async function setCallState(db, entrepriseId, appelId, raw) {
  const { keysOf, applyCurrentState } = require('./contactEtat');
  const col = db.collection(CALLS);
  const doc = await col.findOne({ entrepriseId: String(entrepriseId), appelId: String(appelId || '') });
  if (!doc || doc.deleted === true) {
    const error = new Error('Appel introuvable.');
    error.status = 404;
    throw error;
  }
  const next = keysOf(raw);
  await col.updateOne(
    { entrepriseId: doc.entrepriseId, appelId: doc.appelId },
    { $set: { statut: next.statut, action: next.action } }
  );
  const updated = { ...doc, statut: next.statut, action: next.action };
  let fiche = null;
  if (doc.ficheId) {
    const stored = await loadOwnedFiche(db, entrepriseId, doc.ficheId);
    const last = stored && Array.isArray(stored.suivis) ? stored.suivis[stored.suivis.length - 1] : null;
    const callAt = new Date(doc.at || 0).getTime();
    const lastAt = last ? new Date(last.at || 0).getTime() : 0;
    if (stored && callAt >= lastAt) fiche = await applyCurrentState(db, stored, next.statut, next.action);
  }
  return { appel: publicCall(updated), fiche: fiche };
}

const PROPOSALS = 'relation_appels_proposes';

function actorOf(user) {
  const src = user || {};
  return {
    userId: String(src.user_id || src.id || ''),
    email: String(src.email || '').trim().toLowerCase()
  };
}

async function proposeCall(db, entrepriseId, user, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const telephone = phoneDigits(src.telephone || '');
  if (telephone.length < 8) {
    const error = new Error('Indiquez un numéro à appeler.');
    error.status = 400;
    throw error;
  }
  const actor = actorOf(user);
  const doc = {
    proposalId: crypto.randomUUID(),
    entrepriseId: String(entrepriseId),
    userId: actor.userId,
    email: actor.email,
    telephone: telephone,
    nom: text(src.nom, 160),
    ficheId: text(src.ficheId, 80),
    contactId: text(src.contactId, 80),
    at: new Date(),
    consumed: false
  };
  await db.collection(PROPOSALS).insertOne(doc);
  return { id: doc.proposalId, telephone: doc.telephone, nom: doc.nom };
}

async function nextProposal(db, entrepriseId, user) {
  const actor = actorOf(user);
  const query = { entrepriseId: String(entrepriseId), consumed: false };
  if (actor.userId || actor.email) {
    query.$or = [];
    if (actor.userId) query.$or.push({ userId: actor.userId });
    if (actor.email) query.$or.push({ email: actor.email });
  }
  const rows = await db.collection(PROPOSALS).find(query).sort({ at: -1 }).limit(1).toArray();
  const doc = rows[0];
  if (!doc) return null;
  return { id: doc.proposalId, telephone: doc.telephone || '', nom: doc.nom || '' };
}

async function consumeProposal(db, entrepriseId, proposalId) {
  await db.collection(PROPOSALS).updateOne(
    { entrepriseId: String(entrepriseId), proposalId: String(proposalId || '') },
    { $set: { consumed: true } }
  );
  return { id: String(proposalId || '') };
}

module.exports = {
  importCalls,
  listCalls,
  removeCall,
  attachCall,
  shareMessage,
  noteCall,
  markComputer,
  setCallState,
  matchPhone,
  traceOnFiche,
  publicCall,
  proposeCall,
  nextProposal,
  consumeProposal
};
