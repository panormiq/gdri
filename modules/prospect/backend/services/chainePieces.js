/**
 * FICHIER : modules/prospect/backend/services/chainePieces.js
 * RÔLE : Relie devis, commandes, factures, échanges et dossiers DocHub par numéro.
 */

const KIND_COTE = {
  demande: 'gdri',
  devis: 'gdri',
  commande: 'client',
  refClient: 'client',
  frs: 'frs',
  facture: 'client',
  dochub: 'gdri'
};

const COTE_LABEL = {
  gdri: 'GDRI',
  client: 'Client',
  frs: 'Fournisseur',
  visiteur: 'Visiteur',
  acheteur: 'Acheteur',
  notaire: 'Notaire',
  investisseur: 'Investisseur',
  technique: 'Dossier technique'
};

const KIND_LABEL = {
  demande: 'Demande',
  devis: 'Devis GDRI',
  commande: 'Commande',
  refClient: 'Réf. client',
  frs: 'Commande fournisseur',
  facture: 'Facture',
  dochub: 'Dossier',
  note: 'Note',
  sms: 'Texto',
  tel: 'Appel',
  mail: 'Mail',
  offre: 'Offre',
  dossier: 'Envoi de dossier'
};

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max || 80);
}

function cle(value) {
  return text(value, 80).toUpperCase().replace(/\s+/g, '');
}

function queryCle(value) {
  return cle(String(value || '').replace(/^(devis|commande|facture|dossier|ref|réf|reference|référence)\s+/i, ''));
}

function quand(value) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString();
}

function normalizeLien(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const kind = text(src.kind, 20);
  if (!KIND_COTE[kind]) return null;
  const numero = text(src.numero, 80);
  if (cle(numero).length < 2) return null;
  const asked = text(src.cote, 20);
  return {
    kind: kind,
    numero: numero,
    cote: COTE_LABEL[asked] ? asked : KIND_COTE[kind]
  };
}

function normalizeLiens(list) {
  const seen = {};
  return (Array.isArray(list) ? list : []).map(normalizeLien).filter(Boolean).filter(function (lien) {
    const id = lien.kind + ':' + cle(lien.numero);
    if (seen[id]) return false;
    seen[id] = true;
    return true;
  }).slice(0, 12);
}

function piece(fields) {
  const keys = (fields.keys || []).map(cle).filter(function (item) { return item.length >= 2; });
  const vers = (fields.vers || []).map(cle).filter(function (item) { return item.length >= 2; });
  const all = keys.concat(vers).filter(function (item, index, list) { return list.indexOf(item) === index; });
  if (!all.length) return null;
  return {
    id: fields.id || '',
    kind: fields.kind,
    cote: fields.cote,
    numero: fields.numero || '',
    refClient: fields.refClient || '',
    titre: fields.titre || '',
    detail: fields.detail || '',
    at: quand(fields.at),
    contact: fields.contact || '',
    statut: fields.statut || '',
    action: fields.action || '',
    liens: fields.liens || [],
    echange: fields.echange === true,
    projet: fields.projet === true,
    commandeId: fields.commandeId || '',
    mailId: fields.mailId || '',
    cles: all
  };
}

function devisPiece(row) {
  const numero = text(row.numero, 40);
  return piece({
    id: text(row.devisId || row.id, 80),
    kind: 'devis',
    cote: 'gdri',
    numero: numero,
    titre: text(row.objet, 240) || numero,
    detail: text(row.objet, 240),
    contact: text(row.contactNom, 160) || text(row.clientNom, 160) || text(row.contactEmail, 160),
    statut: text(row.statut, 40),
    at: row.updatedAt || row.createdAt,
    keys: [numero, row.devisId, row.id],
    vers: [row.commandeClientNumero, row.commandeClientId, row.documentClient, row.referenceClient, row.demandeNumero]
  });
}

function commandePiece(row) {
  const numero = text(row.numero, 40);
  const ref = text(row.documentClient || row.referenceClient, 80);
  const factures = Array.isArray(row.factures) ? row.factures : [];
  return piece({
    id: text(row.commandeClientId || row.id, 80),
    kind: 'commande',
    cote: 'client',
    numero: numero,
    refClient: ref && cle(ref) !== cle(numero) ? ref : '',
    titre: (ref && cle(ref) !== cle(numero) ? ref : numero),
    detail: ref && cle(ref) !== cle(numero) ? ref : '',
    contact: text(row.contactNom, 160) || text(row.clientNom, 160) || text(row.contactEmail, 160),
    statut: text(row.statut, 40),
    at: row.updatedAt || row.createdAt,
    keys: [numero, row.commandeClientId, row.id, ref],
    vers: [row.devisNumero, row.devisId].concat(factures.map(function (item) { return item && item.numero; }), [row.factureNumero])
  });
}

function facturePieces(row) {
  const commande = text(row.numero, 40);
  const listed = Array.isArray(row.factures) ? row.factures : [];
  const rows = listed.slice();
  if (!rows.length && row.factureNumero) rows.push({ numero: row.factureNumero, date: row.factureDate });
  return rows.map(function (item) {
    const numero = text(item && item.numero, 40);
    return piece({
      id: text(item && (item.id || item.factureId), 80),
      kind: 'facture',
      cote: 'client',
      numero: numero,
      commandeId: text(row.commandeClientId || row.id || row._id, 80),
      titre: numero,
      contact: text(row.contactNom, 160) || text(row.clientNom, 160),
      statut: item && item.payee ? 'payee' : '',
      at: item && (item.date || item.factureDate),
      keys: [numero],
      vers: [commande, row.commandeClientId, row.id]
    });
  }).filter(Boolean);
}

function frsPiece(row, commandeNumero) {
  const numero = text(row.numero, 40);
  return piece({
    id: text(row.commandeFournisseurId || row.id, 80),
    kind: 'frs',
    cote: 'frs',
    numero: numero,
    titre: numero,
    contact: text(row.fournisseurNom, 160),
    at: row.updatedAt || row.createdAt,
    keys: [numero],
    vers: [row.commandeClientId, commandeNumero]
  });
}

function lienMark(liens) {
  return liens.map(function (lien) {
    const label = KIND_LABEL[lien.kind] || lien.kind;
    return lien.numero ? label + ' ' + lien.numero : label;
  }).filter(Boolean).join(', ');
}

function envoiResume(row, liens) {
  const body = text(row.detail, 400) || text(row.titre, 240);
  if (row.kind !== 'mail') return body;
  const mark = lienMark(liens);
  if (!mark) return body;
  if (body && body.toUpperCase().indexOf(mark.toUpperCase()) >= 0) return body;
  return body ? mark + ' — ' + body : mark;
}

function envoiPiece(row) {
  const liens = normalizeLiens(row.liens);
  return piece({
    id: text(row.envoiId || row.id, 80),
    kind: row.kind || 'note',
    cote: (liens[0] && liens[0].cote) || 'client',
    numero: '',
    titre: text(row.titre, 240) || KIND_LABEL[row.kind] || 'Échange',
    detail: envoiResume(row, liens),
    contact: text(row.contactNom, 160),
    statut: text(row.statut, 40),
    at: row.at,
    liens: liens,
    echange: true,
    mailId: text(row.mailId, 80),
    keys: [row.projectId, row.mailId].concat(liens.map(function (lien) { return lien.numero; })),
    vers: []
  });
}

function mailCote(type) {
  if (type === 'commande_fournisseur') return 'frs';
  if (type === 'devis') return 'gdri';
  return 'client';
}

const MAIL_DOC = {
  devis: 'Devis',
  commande_client: 'Commande',
  facture: 'Facture',
  avoir: 'Avoir',
  commande_fournisseur: 'Commande fournisseur'
};

function mailMark(type, numero) {
  const label = MAIL_DOC[type] || '';
  if (label && numero) return label + ' ' + numero;
  return label || numero || '';
}

function mailResume(type, numero, subject) {
  const mark = mailMark(type, numero);
  const body = text(subject, 240);
  if (!mark) return body || 'Mail';
  if (!body) return mark;
  if (body.toUpperCase().indexOf(mark.toUpperCase()) === 0) return body;
  return mark + ' — ' + body;
}

function mailContact(value) {
  const raw = text(value, 240);
  const named = raw.match(/^([^<]+)</);
  const name = named ? named[1].trim() : '';
  return name || raw;
}

function mailPiece(row) {
  const ctx = row.context && typeof row.context === 'object' ? row.context : {};
  const numero = text(row.documentNumero, 40);
  const subject = text(row.subject, 240);
  return piece({
    id: text(row.id, 80),
    kind: 'mail',
    cote: mailCote(row.documentType),
    numero: numero,
    titre: subject || mailMark(row.documentType, numero) || 'Mail',
    detail: mailResume(row.documentType, numero, subject),
    contact: mailContact(row.to),
    at: row.sentAt || row.createdAt,
    echange: true,
    mailId: text(row.id, 80),
    keys: [numero, row.documentId, ctx.devisId, ctx.commandeClientId, ctx.factureId, ctx.commandeFournisseurId],
    vers: []
  });
}

function projetPiece(row) {
  const id = text(row._id || row.id, 80);
  const reference = text(row.reference, 80);
  const title = text(row.title, 180) || 'Dossier';
  return piece({
    id: id,
    kind: 'dochub',
    cote: 'gdri',
    numero: reference || title,
    titre: 'Dossier ' + title,
    at: row.updatedAt || row.createdAt,
    projet: true,
    keys: [id, reference],
    vers: []
  });
}

function intersects(left, right) {
  return left.some(function (item) { return right.indexOf(item) >= 0; });
}

function audiencesOf(doc, slotAudiences) {
  const listed = Array.isArray(doc.audiences)
    ? doc.audiences
    : (doc.metadata && Array.isArray(doc.metadata.audiences) ? doc.metadata.audiences : []);
  const clean = listed.map(function (item) { return text(item, 20); }).filter(function (item) { return COTE_LABEL[item]; });
  if (clean.length) return clean;
  const slot = text(doc.slotCode, 40);
  const fallback = slotAudiences && slotAudiences[slot];
  if (Array.isArray(fallback) && fallback.length) return fallback;
  return ['technique'];
}

function resumeOf(rows) {
  const bits = [];
  const demandes = [];
  rows.forEach(function (row) {
    (row.liens || []).forEach(function (lien) {
      if (lien.kind === 'demande' && demandes.indexOf(lien.numero) < 0) demandes.push(lien.numero);
    });
  });
  demandes.forEach(function (numero) { bits.push('la demande ' + numero); });
  rows.filter(function (row) { return row.kind === 'devis'; }).forEach(function (row) {
    bits.push('le devis GDRI ' + row.numero);
  });
  rows.filter(function (row) { return row.kind === 'commande'; }).forEach(function (row) {
    bits.push('la commande ' + row.numero + (row.refClient ? ' (réf. client ' + row.refClient + ')' : ''));
  });
  rows.filter(function (row) { return row.kind === 'frs'; }).forEach(function (row) {
    bits.push('la commande fournisseur ' + row.numero);
  });
  rows.filter(function (row) { return row.kind === 'facture'; }).forEach(function (row) {
    bits.push('la facture ' + row.numero);
  });
  if (!bits.length) return '';
  return bits.join(', ') + '.';
}

function byTime(left, right) {
  if (left.at === right.at) return left.titre < right.titre ? -1 : 1;
  if (!left.at) return 1;
  if (!right.at) return -1;
  return left.at < right.at ? -1 : 1;
}

function present(row) {
  return {
    id: row.id,
    kind: row.kind,
    libelle: KIND_LABEL[row.kind] || row.kind,
    cote: row.cote,
    coteLibelle: COTE_LABEL[row.cote] || row.cote,
    numero: row.numero,
    refClient: row.refClient,
    titre: row.titre,
    detail: row.detail,
    at: row.at,
    contact: row.contact || '',
    statut: row.statut || '',
    action: row.action || '',
    liens: row.liens,
    echange: row.echange,
    projet: row.projet,
    commandeId: row.commandeId || '',
    mailId: row.mailId || ''
  };
}

function assembleChaine(query, bags) {
  const src = bags && typeof bags === 'object' ? bags : {};
  const needle = queryCle(query);
  if (needle.length < 2) {
    const error = new Error('Indiquez un numéro.');
    error.status = 400;
    throw error;
  }
  const commandes = Array.isArray(src.commandes) ? src.commandes : [];
  const numeroParId = {};
  commandes.forEach(function (row) {
    const numero = text(row.numero, 40);
    [row.commandeClientId, row.id].forEach(function (id) {
      const key = cle(id);
      if (key && numero) numeroParId[key] = numero;
    });
  });
  const knownMails = {};
  (src.envois || []).forEach(function (row) {
    const id = text(row && row.mailId, 80);
    if (id) knownMails[id] = true;
  });
  const built = []
    .concat((src.devis || []).map(devisPiece))
    .concat(commandes.map(commandePiece))
    .concat(commandes.reduce(function (list, row) { return list.concat(facturePieces(row)); }, []))
    .concat((src.fournisseurs || []).map(function (row) {
      return frsPiece(row, numeroParId[cle(row.commandeClientId)] || '');
    }))
    .concat((src.envois || []).map(envoiPiece))
    .concat((src.mails || []).map(mailPiece).filter(function (row) { return row && !knownMails[row.mailId]; }))
    .concat((src.projects || []).map(projetPiece))
    .filter(Boolean);

  const keep = {};
  const queue = [];
  built.forEach(function (row, index) {
    if (row.cles.indexOf(needle) >= 0) queue.push(index);
  });
  while (queue.length) {
    const index = queue.pop();
    if (keep[index]) continue;
    keep[index] = true;
    built.forEach(function (other, otherIndex) {
      if (keep[otherIndex]) return;
      if (intersects(built[index].cles, other.cles)) queue.push(otherIndex);
    });
  }
  const rows = built.filter(function (_, index) { return keep[index]; }).sort(byTime);
  const shown = rows.map(present);
  const cotes = { gdri: [], client: [], frs: [] };
  shown.forEach(function (row) {
    if (row.echange || row.projet) return;
    if (cotes[row.cote]) cotes[row.cote].push(row);
  });
  const projets = shown.filter(function (row) { return row.projet; });
  const ids = {};
  projets.forEach(function (row) { if (row.id) ids[row.id] = true; });
  const labels = {};
  (src.audiences || []).forEach(function (item) {
    if (item && item.code) labels[item.code] = item.label || COTE_LABEL[item.code] || item.code;
  });
  const groups = {};
  (src.documents || []).forEach(function (doc) {
    const projectId = text(doc.projectId, 80);
    if (!ids[projectId]) return;
    audiencesOf(doc, src.slotAudiences).forEach(function (code) {
      if (!groups[code]) groups[code] = [];
      groups[code].push({
        slot: text(doc.slotCode, 40),
        fichier: text(doc.filename, 180),
        audience: code,
        audienceLibelle: labels[code] || COTE_LABEL[code] || code
      });
    });
  });
  const audiences = Object.keys(groups).map(function (code) {
    return {
      code: code,
      label: labels[code] || COTE_LABEL[code] || code,
      pieces: groups[code]
    };
  });
  return {
    query: needle,
    resume: resumeOf(shown),
    chaine: shown,
    cotes: cotes,
    echanges: shown.filter(function (row) { return row.echange; }),
    dochub: { projets: projets, audiences: audiences }
  };
}

module.exports = {
  KIND_COTE,
  COTE_LABEL,
  normalizeLiens,
  queryCle,
  assembleChaine
};
