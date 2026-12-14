/**
 * FICHIER : modules/iamail/backend/services/mailRules.js
 * RÔLE : Décide si un mail entre dans un dossier, et quelles relances sont dues.
 */

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function emailInText(value) {
  const match = String(value || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? normalizeEmail(match[0]) : '';
}

function parseDossierNumber(subject, body) {
  const pattern = /dossier\s*[:#n°.\-]?\s*([A-Za-z0-9][A-Za-z0-9._/-]{0,40})/i;
  const sources = [subject, body];
  for (let i = 0; i < sources.length; i += 1) {
    const match = String(sources[i] || '').match(pattern);
    if (match) return match[1].replace(/[.,;:]+$/, '');
  }
  return '';
}

function extractForwardedFrom(body, envelopeFrom) {
  const text = String(body || '');
  const block = text.match(/(?:Forwarded message|Message transféré|Debut du message transféré|Début du message transféré)([\s\S]{0,900})/i);
  const zone = block ? block[1] : '';
  if (!zone) return '';
  const line = zone.match(/^(?:De|From)\s*:\s*.*$/im);
  const found = emailInText(line ? line[0] : '');
  if (!found || found === normalizeEmail(envelopeFrom)) return '';
  return found;
}

function findByEmail(clients, email) {
  const wanted = normalizeEmail(email);
  if (!wanted) return null;
  const list = Array.isArray(clients) ? clients : [];
  for (let i = 0; i < list.length; i += 1) {
    const emails = Array.isArray(list[i].emails) ? list[i].emails : [];
    if (emails.some((item) => normalizeEmail(item) === wanted)) return list[i];
  }
  return null;
}

function matchClient(clients, from, body) {
  return findByEmail(clients, from) || findByEmail(clients, extractForwardedFrom(body, from));
}

function clientIdOf(client) {
  if (!client) return '';
  return String(client.id || client._id || '');
}

function acceptInbound({ from, subject, body, clients, dossiers }) {
  const client = matchClient(clients, from, body);
  if (!client) return { ignored: true, reason: 'expediteur_inconnu' };
  const numero = parseDossierNumber(subject, body);
  if (!numero) return { ignored: true, reason: 'dossier_absent' };
  const wantedClient = clientIdOf(client);
  const list = Array.isArray(dossiers) ? dossiers : [];
  const dossier = list.find((item) => {
    return String(item.numero || '').toLowerCase() === numero.toLowerCase()
      && String(item.clientId || '') === wantedClient;
  }) || null;
  if (!dossier) {
    return { ignored: true, reason: 'dossier_inconnu', numero, clientId: wantedClient };
  }
  return { ignored: false, numero, client, dossier };
}

function missingDocuments(step, pieces) {
  const docs = step && Array.isArray(step.documents) ? step.documents : [];
  const rows = Array.isArray(pieces) ? pieces : [];
  return docs.filter((doc) => {
    const piece = rows.find((item) => item.documentKey === doc.key);
    return !piece || piece.status !== 'conform';
  });
}

function eventStartMs(eventDate) {
  const match = String(eventDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return NaN;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function relancesDue({ event, step, pieces, sentDelays, now }) {
  if (!event || !event.validatedAt) return [];
  const start = eventStartMs(event.eventDate);
  if (!Number.isFinite(start)) return [];
  const missing = missingDocuments(step, pieces);
  if (!missing.length) return [];
  const nowMs = new Date(now).getTime();
  const sent = {};
  (Array.isArray(sentDelays) ? sentDelays : []).forEach((days) => { sent[Number(days)] = true; });
  const rules = step && Array.isArray(step.relances) ? step.relances : [];
  return rules
    .map((rule) => Number(rule && rule.delayDays))
    .filter((days) => Number.isInteger(days) && days >= 0 && !sent[days])
    .filter((days) => nowMs >= start + (days * 86400000))
    .map((days) => ({ delayDays: days, missing }));
}

function buildRelanceDraft(input) {
  const missing = Array.isArray(input.missing) ? input.missing : [];
  const pieces = missing.map((doc) => doc.label || doc.key).filter(Boolean).join(', ');
  const numero = String(input.numero || '').trim();
  const lines = [
    'Bonjour,',
    '',
    'Sauf erreur de notre part, il nous manque encore pour le dossier ' + numero + ' : ' + pieces + '.',
    '',
    'Dès réception, le dossier pourra avancer.',
    '',
    'Bien cordialement'
  ];
  const signature = String(input.signature || '').trim();
  if (signature) lines.push('', signature);
  const clientText = lines.join('\n');
  const subject = 'Dossier ' + numero + ' — pièces manquantes';
  if (input.delivery === 'draft') {
    return {
      delivery: 'draft',
      folder: 'IaMail/A valider',
      to: String(input.clientEmail || '').trim(),
      subject,
      body: clientText
    };
  }
  const who = String(input.clientName || input.clientEmail || 'le client').trim();
  const address = String(input.clientEmail || '').trim();
  return {
    delivery: 'mail',
    folder: '',
    to: String(input.notifyEmail || '').trim(),
    subject: 'À transférer — Dossier ' + numero,
    body: [
      'Brouillon à transférer à ' + who + (address ? ' <' + address + '>' : '') + '.',
      '',
      'Objet suggéré : ' + subject,
      '',
      clientText
    ].join('\n')
  };
}

module.exports = {
  normalizeEmail,
  parseDossierNumber,
  extractForwardedFrom,
  matchClient,
  acceptInbound,
  missingDocuments,
  relancesDue,
  buildRelanceDraft
};
