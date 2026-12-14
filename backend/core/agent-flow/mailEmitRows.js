/**
 * Tableau de couples : une adresse e-mail = un envoi (sans brique Boucle).
 * Une ligne de tableau peut porter plusieurs mails (devis → [com@, chef@]) :
 * on n’envoie pas la ligne, on envoie chaque couple.
 * Fichier : backend/core/agent-flow/mailEmitRows.js
 */

const { asEmailList } = require('./tableGroup');

const MAX_MAIL_ROWS = 50;

function listFromToValue(raw) {
  if (Array.isArray(raw) && raw.length) return raw;
  if (raw && typeof raw === 'object' && !Array.isArray(raw) && Array.isArray(raw.items) && raw.items.length) {
    return raw.items;
  }
  return null;
}

function emailKey(value) {
  return String(value || '').trim().toLowerCase();
}

function uniqueEmails(list) {
  const out = [];
  const seen = new Set();
  (Array.isArray(list) ? list : []).forEach((raw) => {
    const email = String(raw || '').trim();
    const k = emailKey(email);
    if (!email || seen.has(k)) return;
    seen.add(k);
    out.push(email);
  });
  return out;
}

function emailsFromRow(executor, row) {
  if (row == null || row === '') return [];
  let raw = row;
  if (typeof row === 'object' && !Array.isArray(row)) {
    raw = row.to
      || row.destinataire
      || row.mail
      || row.mails
      || row.emails
      || row.toList
      || row.email
      || row.address
      || '';
  }
  const extracted = asEmailList(raw).map((item) => {
    const found = executor && typeof executor.extractEmail === 'function'
      ? executor.extractEmail(item)
      : '';
    return found || String(item || '').trim();
  });
  return uniqueEmails(extracted);
}

function rowText(row, keys, fallback) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return fallback;
  for (let i = 0; i < keys.length; i += 1) {
    const v = row[keys[i]];
    if (v == null || v === '') continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return fallback;
}

function rowAttachments(row, shared) {
  if (row && typeof row === 'object' && !Array.isArray(row) && Array.isArray(row.attachments) && row.attachments.length) {
    return row.attachments;
  }
  return (shared && shared.attachments) || [];
}

function collectMailEmitRows(executor, rawTo, shared) {
  const list = listFromToValue(rawTo);
  if (!list) return [];
  const base = shared && typeof shared === 'object' ? shared : {};
  const rows = [];
  for (let i = 0; i < list.length && rows.length < MAX_MAIL_ROWS; i += 1) {
    const row = list[i];
    const emails = emailsFromRow(executor, row);
    const subject = rowText(row, ['subject', 'sujet'], base.subject || '');
    const body = rowText(row, ['body', 'text', 'message', 'html'], base.body || '');
    const attachments = rowAttachments(row, base);
    for (let e = 0; e < emails.length && rows.length < MAX_MAIL_ROWS; e += 1) {
      rows.push({
        to: emails[e],
        subject: subject || 'Sans objet',
        body: body || subject || ' ',
        attachments
      });
    }
  }
  return rows;
}

module.exports = {
  MAX_MAIL_ROWS,
  listFromToValue,
  emailsFromRow,
  collectMailEmitRows
};
