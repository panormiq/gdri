/**
 * FICHIER : modules/prospect/backend/services/suiviProjet.js
 * RÔLE : Retrouve dossiers, devis et contacts. Met devant ce qui attend une réponse.
 */

const CONTACT_KINDS = new Set(['note', 'tel', 'sms', 'mail']);
const OPEN_QUOTE = new Set(['brouillon', 'envoye']);
const WAITING_MAIL = new Set(['inbox', 'qualification']);

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function fold(value) {
  return text(value, 400).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function tokens(value) {
  return fold(value).split(/[^a-z0-9]+/).filter(function (word) { return word.length >= 4; });
}

function hits(blob, query) {
  const q = fold(query);
  if (!q) return true;
  return fold(blob).includes(q);
}

function stamp(row) {
  const value = row.updatedAt || row.at || row.createdAt || 0;
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function projectId(row) {
  return String(row._id || row.id || '');
}

function iso(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function publicProject(row) {
  if (!row) return null;
  const closed = row.status === 'closed';
  return {
    id: projectId(row),
    title: row.title || 'Dossier',
    reference: row.reference || '',
    status: closed ? 'closed' : (row.status || 'draft'),
    at: iso(closed ? (row.closedAt || row.updatedAt) : (row.updatedAt || row.createdAt))
  };
}

function quoteOpen(row) {
  return OPEN_QUOTE.has(String(row.statut || '').toLowerCase());
}

function waitingMail(row) {
  if (!row || !row.sourceEmail) return false;
  if (row.status === 'done') return false;
  return WAITING_MAIL.has(String(row.columnId || ''));
}

function inProject(blob, project) {
  if (!project) return true;
  const ref = fold(project.reference || '');
  const hay = fold(blob);
  if (ref.length >= 2 && hay.includes(ref)) return true;
  const words = tokens(project.title);
  if (!words.length) return false;
  return words.some(function (word) { return hay.includes(word); });
}

function linkedCommande(row, commandeRows) {
  const commandeId = text(row.commandeClientId, 80);
  const rows = commandeRows || [];
  if (!commandeId) {
    return rows.find(function (item) {
      return text(item.numero, 40) && text(item.numero, 40) === text(row.commandeClientNumero, 40);
    }) || null;
  }
  return rows.find(function (item) { return text(item.commandeClientId || item.id, 80) === commandeId; })
    || rows.find(function (item) {
      return text(item.numero, 40) && text(item.numero, 40) === text(row.commandeClientNumero, 40);
    })
    || null;
}

function linkedFournisseurs(commande, row, fournisseurRows) {
  const linkedId = text((commande && (commande.commandeClientId || commande.id)) || row.commandeClientId, 80);
  if (!linkedId) return [];
  return (fournisseurRows || []).filter(function (item) {
    return text(item.commandeClientId, 80) === linkedId;
  }).slice(0, 6).map(function (item) {
    return { numero: text(item.numero, 40), statut: text(item.statut, 40) };
  }).filter(function (item) { return item.numero; });
}

function sentAt(row) {
  const history = Array.isArray(row.historique) ? row.historique : [];
  let best = 0;
  history.forEach(function (item) {
    if (!item || String(item.statut || '').toLowerCase() !== 'envoye') return;
    const time = stamp({ updatedAt: item.date || item.at });
    if (time > best) best = time;
  });
  if (best) return new Date(best).toISOString();
  if (String(row.statut || '').toLowerCase() === 'envoye') return iso(row.updatedAt || row.createdAt);
  return '';
}

function publicDevis(row, commandeRows, fournisseurRows) {
  const commande = linkedCommande(row, commandeRows);
  return {
    id: String(row.devisId || row.id || ''),
    numero: row.numero || '',
    objet: row.objet || '',
    statut: row.statut || '',
    enCours: quoteOpen(row),
    relance: String(row.statut || '').toLowerCase() === 'envoye',
    envoyeAt: sentAt(row),
    telephone: text(row.contactTelephone, 40),
    email: text(row.contactEmail, 160),
    client: row.clientNom || row.contactNom || row.documentClient || '',
    reference: text((commande && (commande.documentClient || commande.referenceClient)) || row.documentClient || row.referenceClient, 80),
    commandeNumero: text((commande && commande.numero) || row.commandeClientNumero, 40),
    commandeStatut: text(commande && commande.statut, 40),
    fournisseurs: linkedFournisseurs(commande, row, fournisseurRows),
    pmCardId: row.pmCardId || '',
    at: iso(row.updatedAt || row.createdAt)
  };
}

function publicContact(row) {
  const at = row.at instanceof Date ? row.at.toISOString() : String(row.at || '');
  return {
    id: row.envoiId || '',
    at: at,
    kind: row.kind || '',
    titre: row.titre || '',
    detail: row.detail || '',
    clientNom: row.clientNom || '',
    contactNom: row.contactNom || '',
    projectId: row.projectId || '',
    mailId: row.mailId || ''
  };
}

function callContact(row) {
  const at = row.at instanceof Date ? row.at.toISOString() : String(row.at || '');
  return {
    id: row.appelId || '',
    at: at,
    kind: 'appel',
    titre: row.note || '',
    detail: '',
    clientNom: row.clientNom || '',
    contactNom: row.contactNom || '',
    projectId: row.projectId || '',
    mailId: ''
  };
}

async function load(db, name, query) {
  const rows = await db.collection(name).find(query).limit(200).toArray();
  return rows.slice().sort(function (a, b) { return stamp(b) - stamp(a); });
}

async function searchSuivi(db, entrepriseId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const q = text(src.q, 80);
  const askedId = text(src.projectId, 80);
  const eid = String(entrepriseId);
  const projects = await load(db, 'doc_hub_projects', {});
  const devisRows = await load(db, 'gderpi_devis', { entrepriseId: eid });
  const clientNames = {};
  (await load(db, 'gderpi_clients', { entrepriseId: eid })).forEach(function (row) {
    const id = text(row.clientId || row.id, 80);
    const name = text(row.raisonSociale || row.nom || row.displayName, 180);
    if (id && name) clientNames[id] = name;
  });
  const commandeRows = await load(db, 'gderpi_commandes_client', { entrepriseId: eid });
  const fournisseurRows = await load(db, 'gderpi_commandes_fournisseur', { entrepriseId: eid });
  const envois = await load(db, 'relation_envois', { entrepriseId: eid });
  const cards = await load(db, 'pm_cards', { entrepriseId: eid });
  const appels = await load(db, 'relation_appels', { entrepriseId: eid });
  const opened = askedId ? projects.find(function (row) { return projectId(row) === askedId; }) : null;

  const dossiers = projects.filter(function (row) {
    return hits([row.title, row.reference].join(' '), q);
  }).sort(function (a, b) {
    const closedA = a.status === 'closed' ? 1 : 0;
    const closedB = b.status === 'closed' ? 1 : 0;
    if (closedA !== closedB) return closedA - closedB;
    const dateA = closedA ? (a.closedAt || a.updatedAt) : (a.updatedAt || a.createdAt);
    const dateB = closedB ? (b.closedAt || b.updatedAt) : (b.updatedAt || b.createdAt);
    return stamp({ updatedAt: dateB }) - stamp({ updatedAt: dateA });
  }).slice(0, 15).map(publicProject);

  const devis = devisRows.filter(function (row) {
    const blob = [row.numero, row.objet, row.documentClient, row.contactNom, row.referenceClient, clientNames[text(row.clientId, 80)]].join(' ');
    if (!hits(blob, q)) return false;
    if (opened && !inProject(blob, opened)) return false;
    return true;
  }).sort(function (a, b) {
    const openA = quoteOpen(a) ? 0 : 1;
    const openB = quoteOpen(b) ? 0 : 1;
    if (openA !== openB) return openA - openB;
    return stamp(b) - stamp(a);
  }).slice(0, 20).map(function (row) {
    const published = publicDevis(row, commandeRows, fournisseurRows);
    const named = clientNames[text(row.clientId, 80)];
    if (named) published.client = named;
    return published;
  });

  const mails = cards.filter(function (row) {
    if (!waitingMail(row)) return false;
    const mail = row.sourceEmail || {};
    const blob = [row.title, row.contactName, row.contactEmail, mail.subject, mail.from, mail.snippet].join(' ');
    if (!hits(blob, q)) return false;
    if (opened && !inProject(blob, opened)) return false;
    return true;
  });

  const contacts = envois.filter(function (row) {
    if (!CONTACT_KINDS.has(row.kind)) return false;
    if (row.kind === 'tel' && (row.titre === 'Appel entrant.' || row.titre === 'Appel sortant.')) return false;
    const blob = [row.titre, row.detail, row.clientNom, row.contactNom].join(' ');
    if (!hits(blob, q)) return false;
    if (!opened) return true;
    if (row.projectId && row.projectId === projectId(opened)) return true;
    return inProject([blob, row.clientNom].join(' '), opened);
  }).map(publicContact).concat(appels.filter(function (row) {
    if (row.deleted === true) return false;
    const blob = [row.note, row.clientNom, row.contactNom, row.telephone].join(' ');
    if (!hits(blob, q)) return false;
    if (!opened) return true;
    if (row.projectId && row.projectId === projectId(opened)) return true;
    return inProject([blob, row.clientNom].join(' '), opened);
  }).map(callContact)).sort(function (a, b) {
    return stamp(b) - stamp(a);
  }).slice(0, 20);

  const priorites = devis.filter(function (row) { return row.enCours; }).map(function (row) {
    return {
      kind: 'devis',
      id: row.id,
      relance: row.relance === true,
      titre: [row.numero, row.objet].filter(Boolean).join(' — ') || 'Devis en cours',
      client: row.client,
      at: row.at,
      pmCardId: row.pmCardId,
      devisId: row.id
    };
  }).concat(mails.map(function (row) {
    const mail = row.sourceEmail || {};
    return {
      kind: 'mail',
      id: row.cardId || '',
      titre: row.title || mail.subject || 'Mail sans réponse',
      client: row.contactName || mail.from || '',
      at: iso(mail.receivedAt || row.updatedAt || row.createdAt),
      pmCardId: row.cardId || '',
      devisId: ''
    };
  })).sort(function (a, b) { return stamp(b) - stamp(a); }).slice(0, 12);

  return {
    q: q,
    dossier: publicProject(opened),
    priorites: priorites,
    dossiers: dossiers,
    devis: devis,
    contacts: contacts
  };
}

module.exports = { searchSuivi, inProject };
