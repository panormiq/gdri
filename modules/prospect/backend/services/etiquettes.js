/**
 * FICHIER : modules/prospect/backend/services/etiquettes.js
 * RÔLE : Pastilles d'une fiche (liste) et d'un contact (client).
 */

const crypto = require('crypto');

const KINDS = { devis: true, commande: true, commandeFrs: true, projet: true, etat: true, libre: true };

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function publicEtiquette(item) {
  if (!item || !KINDS[item.kind] || !text(item.label, 40)) return null;
  return {
    id: text(item.id, 80),
    kind: item.kind,
    label: text(item.label, 40),
    tone: text(item.tone, 20),
    ref: text(item.ref, 80)
  };
}

function publicEtiquettes(list) {
  return (Array.isArray(list) ? list : []).map(publicEtiquette).filter(Boolean).slice(0, 12);
}

function toneOf(kind, label) {
  if ((kind === 'etat' || kind === 'libre') && label === 'Archivé') return 'archive';
  if (kind === 'projet') return 'projet';
  if (kind === 'commande') return 'commande';
  if (kind === 'commandeFrs') return 'commande';
  return '';
}

function internalEtiquette(item) {
  const pill = publicEtiquette(item);
  if (!pill) return null;
  if (pill.kind !== 'libre' && pill.kind !== 'etat') return null;
  return pill;
}

function normalizeEtiquette(src) {
  const raw = src && typeof src === 'object' ? src : {};
  const kind = text(raw.kind, 20);
  if (!KINDS[kind]) {
    const error = new Error('Choisissez une étiquette.');
    error.status = 400;
    throw error;
  }
  let label = text(raw.label, 40);
  if (kind === 'etat' || (kind === 'libre' && /archiv/i.test(label))) {
    label = 'Archivé';
    raw.kind = 'etat';
  }
  if (!label) {
    const error = new Error('Indiquez le numéro ou le nom.');
    error.status = 400;
    throw error;
  }
  const savedKind = raw.kind === 'etat' ? 'etat' : kind;
  return {
    id: crypto.randomUUID(),
    kind: savedKind,
    label: label,
    tone: toneOf(savedKind, label),
    ref: text(raw.ref, 80)
  };
}

function withoutId(list, id) {
  return publicEtiquettes(list).filter(function (item) { return item.id !== id; });
}

function addPill(list, pill) {
  const next = publicEtiquettes(list);
  const same = next.some(function (item) { return item.kind === pill.kind && item.label === pill.label; });
  if (same) return next;
  return next.concat(pill).slice(0, 12);
}

function applyEtiquette(doc, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const removeId = text(src.removeId, 80);
  const contactIds = (Array.isArray(src.contactIds) ? src.contactIds : [])
    .map(function (id) { return text(id, 80); })
    .filter(Boolean);
  const contacts = (Array.isArray(doc.contacts) ? doc.contacts : []).map(function (item) { return { ...item }; });
  if (removeId) {
    if (!contactIds.length) {
      return { etiquettes: withoutId(doc.etiquettes, removeId), contacts: contacts };
    }
    contacts.forEach(function (contact) {
      if (contactIds.indexOf(contact.contactId) >= 0) {
        contact.etiquettes = withoutId(contact.etiquettes, removeId);
      }
    });
    return { etiquettes: publicEtiquettes(doc.etiquettes), contacts: contacts };
  }
  const pill = normalizeEtiquette(src);
  if (!contactIds.length) {
    return { etiquettes: addPill(doc.etiquettes, pill), contacts: contacts };
  }
  let touched = 0;
  contacts.forEach(function (contact) {
    if (contactIds.indexOf(contact.contactId) < 0) return;
    touched += 1;
    contact.etiquettes = addPill(contact.etiquettes, { ...pill, id: crypto.randomUUID() });
  });
  if (!touched) {
    const error = new Error('Cochez au moins un contact.');
    error.status = 400;
    throw error;
  }
  return { etiquettes: publicEtiquettes(doc.etiquettes), contacts: contacts };
}

function newest(rows) {
  return rows.slice().sort(function (a, b) {
    const left = new Date(a.updatedAt || a.createdAt || 0).getTime();
    const right = new Date(b.updatedAt || b.createdAt || 0).getTime();
    return right - left;
  });
}

function uniqueNumeros(rows, take) {
  const seen = {};
  const out = [];
  newest(rows).forEach(function (row) {
    const numero = text(take(row), 40);
    if (!numero || seen[numero]) return;
    seen[numero] = true;
    out.push(numero);
  });
  return out.slice(0, 6);
}

async function readNamed(db, name, entrepriseId) {
  try {
    const found = db.collection(name).find({ entrepriseId: String(entrepriseId) });
    const rows = typeof found.limit === 'function'
      ? await found.limit(300).toArray()
      : await found.toArray();
    return rows || [];
  } catch (error) {
    return [];
  }
}

function orderBadge(row) {
  const numero = text(row.numero || row.commandeClientNumero, 40);
  const client = text(row.documentClient || row.referenceClient, 40);
  return {
    numero: numero,
    client: client && client !== numero ? client : '',
    contactEmail: text(row.contactEmail, 160).toLowerCase(),
    contactNom: text(row.contactNom, 160),
    contactId: text(row.contactClientId || row.clientContactId, 80)
  };
}

function uniqueOrders(rows) {
  const seen = {};
  const out = [];
  newest(rows).forEach(function (row) {
    const badge = orderBadge(row);
    const key = badge.numero || badge.client;
    if (!key) return;
    if (seen[key]) {
      if (badge.client && !seen[key].client) seen[key].client = badge.client;
      if (badge.contactEmail && !seen[key].contactEmail) seen[key].contactEmail = badge.contactEmail;
      if (badge.contactNom && !seen[key].contactNom) seen[key].contactNom = badge.contactNom;
      if (badge.contactId && !seen[key].contactId) seen[key].contactId = badge.contactId;
      return;
    }
    seen[key] = badge;
    out.push(badge);
  });
  return out.slice(0, 6);
}

function rowId(row, keys) {
  const list = keys || [];
  for (let i = 0; i < list.length; i += 1) {
    const value = text(row && row[list[i]], 80);
    if (value) return value;
  }
  return '';
}

function devisCards(devisRows, commandeRows, fournisseurRows) {
  return newest(devisRows).map(function (row) {
    const numero = text(row.numero, 40);
    if (!numero) return null;
    const commandeId = rowId(row, ['commandeClientId']);
    const byNumero = function (item) {
      return text(item.numero, 40) && text(item.numero, 40) === text(row.commandeClientNumero, 40);
    };
    const commande = (commandeId
      ? commandeRows.find(function (item) { return rowId(item, ['commandeClientId', 'id']) === commandeId; })
      : null)
      || commandeRows.find(byNumero)
      || null;
    const linkedId = rowId(commande, ['commandeClientId', 'id']) || commandeId;
    const fournisseurs = fournisseurRows.filter(function (item) {
      const link = rowId(item, ['commandeClientId']);
      return link && link === linkedId;
    }).slice(0, 6).map(function (item) {
      return { numero: text(item.numero, 40), statut: text(item.statut, 40) };
    }).filter(function (item) { return item.numero; });
    const statut = text(row.statut, 20).toLowerCase();
    return {
      id: rowId(row, ['devisId', 'id']),
      numero: numero,
      statut: statut,
      reference: text((commande && (commande.documentClient || commande.referenceClient)) || row.documentClient || row.referenceClient, 80),
      commandeNumero: text((commande && commande.numero) || row.commandeClientNumero, 40),
      commandeStatut: text(commande && commande.statut, 40),
      fournisseurs: fournisseurs,
      alerte: statut === 'envoye',
      contactEmail: text(row.contactEmail || (commande && commande.contactEmail), 160).toLowerCase(),
      contactNom: text(row.contactNom || (commande && commande.contactNom), 160),
      contactId: text(row.contactClientId || row.clientContactId || (commande && (commande.contactClientId || commande.clientContactId)), 80)
    };
  }).filter(Boolean).slice(0, 6);
}

function factureBadges(rows) {
  const seen = {};
  const out = [];
  newest(rows).forEach(function (row) {
    const listed = Array.isArray(row.factures) ? row.factures.slice() : [];
    if (!listed.length && row.factureNumero) {
      listed.push({ numero: row.factureNumero, id: row.factureId, date: row.factureDate });
    }
    listed.forEach(function (item) {
      const numero = text(item && item.numero, 40);
      if (!numero || seen[numero]) return;
      seen[numero] = true;
      out.push({
        id: text(item.id || item.factureId, 80),
        numero: numero,
        commandeId: rowId(row, ['commandeClientId', 'id']),
        commandeNumero: text(row.numero, 40),
        contactEmail: text(row.contactEmail, 160).toLowerCase(),
        contactNom: text(row.contactNom, 160),
        contactId: text(row.contactClientId || row.clientContactId, 80)
      });
    });
  });
  return out.slice(0, 8);
}

function dossierOf(fiche, devisRows, commandeRows, fournisseurRows) {
  const id = String(fiche.gderpiId || '').trim();
  if (!id) return { devis: [], commandes: [], commandesFrs: [], factures: [] };
  const devis = devisRows.filter(function (row) { return String(row.clientId || '') === id; });
  const commandes = commandeRows.filter(function (row) { return String(row.clientId || '') === id; });
  const fromDevis = devis.map(function (row) {
    return {
      numero: row.commandeClientNumero,
      documentClient: row.documentClient,
      referenceClient: row.referenceClient,
      updatedAt: row.updatedAt
    };
  });
  const frs = fournisseurRows.filter(function (row) { return String(row.fournisseurId || '') === id; });
  return {
    devis: devisCards(devis, commandes, fournisseurRows),
    commandes: uniqueOrders(commandes.concat(fromDevis)),
    commandesFrs: uniqueNumeros(frs, function (row) { return row.numero; }),
    factures: factureBadges(commandes)
  };
}

async function readSentMails(entrepriseId) {
  try {
    const getCollection = require('../../../gderpi/backend/services/mail/getGderpiSentEmailsCollection');
    const { serializeGderpiSentEmail } = require('../../../gderpi/backend/services/mail/gderpiMailDocumentTypes');
    const col = await getCollection(entrepriseId);
    const found = col.find({ module_name: 'gderpi' });
    const docs = typeof found.limit === 'function'
      ? await found.limit(200).toArray()
      : await found.toArray();
    return (docs || []).map(function (doc) {
      return serializeGderpiSentEmail(doc, { includeBody: false });
    });
  } catch (error) {
    return [];
  }
}

async function attachPastilles(db, entrepriseId, fiches, mails) {
  const list = Array.isArray(fiches) ? fiches : [];
  const devisRows = await readNamed(db, 'gderpi_devis', entrepriseId);
  const commandeRows = await readNamed(db, 'gderpi_commandes_client', entrepriseId);
  const fournisseurRows = await readNamed(db, 'gderpi_commandes_fournisseur', entrepriseId);
  const { matchCourriers } = require('./noteClientEvent');
  const sent = Array.isArray(mails) ? mails : [];
  return list.map(function (fiche) {
    const pastilles = (Array.isArray(fiche.etiquettes) ? fiche.etiquettes : [])
      .map(internalEtiquette)
      .filter(Boolean)
      .slice(0, 8);
    return {
      ...fiche,
      pastilles: pastilles,
      dossier: dossierOf(fiche, devisRows, commandeRows, fournisseurRows),
      courriers: matchCourriers(fiche.contacts, sent)
    };
  });
}

const DEVIS_STATUT = {
  brouillon: 'brouillon',
  envoye: 'envoyé',
  accepte: 'accepté',
  refuse: 'refusé',
  expire: 'expiré'
};

async function readDevis(db, entrepriseId) {
  try {
    const found = db.collection('gderpi_devis').find({ entrepriseId: String(entrepriseId) });
    const rows = typeof found.limit === 'function'
      ? await found.limit(300).toArray()
      : await found.toArray();
    return rows || [];
  } catch (error) {
    return [];
  }
}

function devisChoice(row) {
  const id = text(row.devisId || row.id, 80);
  const numero = text(row.numero, 40);
  if (!id || !numero) return null;
  const client = text(row.documentClient || row.contactNom, 80);
  const objet = text(row.objet, 80);
  const statut = DEVIS_STATUT[text(row.statut, 20)] || text(row.statut, 20);
  return {
    id: id,
    numero: numero,
    client: client,
    objet: objet,
    statut: statut,
    commande: text(row.commandeClientNumero, 40)
  };
}

async function listDevisChoices(db, entrepriseId) {
  const rows = await readDevis(db, entrepriseId);
  return rows.slice().sort(function (a, b) {
    const left = new Date(a.updatedAt || a.createdAt || 0).getTime();
    const right = new Date(b.updatedAt || b.createdAt || 0).getTime();
    return right - left;
  }).map(devisChoice).filter(Boolean).slice(0, 200);
}

async function setEtiquette(db, entrepriseId, ficheId, raw) {
  const { loadOwnedFiche, patchFiche } = require('./ficheStore');
  const doc = await loadOwnedFiche(db, entrepriseId, ficheId);
  if (!doc) {
    const error = new Error('Fiche introuvable.');
    error.status = 404;
    throw error;
  }
  const src = raw && typeof raw === 'object' ? { ...raw } : {};
  if (text(src.kind, 20) === 'devis' && !text(src.removeId, 80)) {
    const wanted = text(src.ref, 80);
    const rows = await readDevis(db, entrepriseId);
    const found = rows.map(devisChoice).find(function (item) { return item && item.id === wanted; });
    if (!found) {
      const error = new Error('Choisissez un devis GDERPI.');
      error.status = 400;
      throw error;
    }
    src.label = found.numero;
    src.ref = found.id;
  }
  const patch = applyEtiquette(doc, src);
  const fiche = await patchFiche(db, doc, patch);
  const [ready] = await attachPastilles(db, entrepriseId, [fiche]);
  return ready;
}

module.exports = {
  publicEtiquettes,
  applyEtiquette,
  attachPastilles,
  listDevisChoices,
  readSentMails,
  setEtiquette
};
