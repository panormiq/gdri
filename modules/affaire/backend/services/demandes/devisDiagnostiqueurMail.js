/**
 * FICHIER : modules/affaire/backend/services/demandes/devisDiagnostiqueurMail.js
 * RÔLE : Modèle « Demande de devis diagnostiqueur » et courrier DPE au vendeur.
 */

const MODELE_NOM = 'Demande de devis diagnostiqueur';
const SLUG = 'demande-devis-diagnostiqueur';
const SECTION = 'relation';

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fill(html, fields) {
  const map = fields || {};
  return String(html || '').replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, function (_, key) {
    return map[key] != null ? String(map[key]) : '';
  });
}

function mailFields(profile, contact, dossier) {
  const src = profile || {};
  const who = contact || {};
  const bien = dossier || {};
  const surface = bien.superficie != null && bien.superficie !== ''
    ? 'Surface : ' + bien.superficie + ' m².'
    : '';
  return {
    'contact.prenom': who.prenom || '',
    'contact.nom': who.nom || '',
    'bien.adresse': bien.adresseLigne || '',
    'bien.titre': bien.titre || '',
    'bien.reference': bien.reference || '',
    'bien.type': bien.bienLabel || '',
    'bien.superficie': surface,
    'document.label': bien.documentLabel || 'DPE',
    'document.liste': bien.documentListe || bien.documentLabel || '',
    'rendezvous.quand': bien.rendezVousQuand || '',
    'rendezvous.date': bien.rendezVousDate || '',
    'rendezvous.heure': bien.rendezVousHeure || '',
    'rendezvous.phrase': bien.rendezVousPhrase || '',
    'user.prenom': src.prenom || '',
    'user.nom': src.nom || '',
    'user.societe': src.societe || '',
    'user.telephone': src.telephone || '',
    'user.email': src.email || ''
  };
}

function escaped(fields) {
  const out = {};
  Object.keys(fields).forEach(function (key) {
    if (key === 'document.liste') {
      out[key] = String(fields[key] || '').split('\n').map(esc).join('<br>');
      return;
    }
    out[key] = esc(fields[key]);
  });
  return out;
}

function shell(title, paragraphs) {
  const body = paragraphs.map(function (line) {
    return '<p style="margin:0 0 14px;">' + line + '</p>';
  }).join('');
  return '<!DOCTYPE html><html lang="fr"><body style="margin:0;padding:0;background:#f4f1ec;">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f1ec;padding:24px 12px;">'
    + '<tr><td align="center"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:14px;border:1px solid #e7e5e4;">'
    + '<tr><td style="padding:22px 28px;background:#1c1917;color:#fafaf9;font-family:Georgia,serif;font-size:18px;">' + esc(title) + '</td></tr>'
    + '<tr><td style="padding:28px;font-family:Georgia,serif;font-size:16px;line-height:1.55;color:#1c1917;">'
    + body
    + '<p style="margin:18px 0 0;font-family:Arial,sans-serif;font-size:14px;line-height:1.5;">'
    + '{{user.prenom}} {{user.nom}}<br>{{user.societe}}<br>{{user.telephone}}<br>{{user.email}}'
    + '</p></td></tr></table></td></tr></table></body></html>';
}

function renderDevisShell() {
  return {
    subject: 'Demande de devis {{document.label}} — {{bien.adresse}}',
    html: shell('Demande de devis diagnostiqueur', [
      'Bonjour {{contact.prenom}} {{contact.nom}},',
      'Nous vous consultons pour : <strong>{{document.label}}</strong>.',
      '<strong>{{bien.titre}}</strong><br>{{bien.type}} {{bien.reference}}<br>{{bien.adresse}}<br>{{bien.superficie}}',
      'Merci de nous adresser votre devis pour la réalisation de ce document.',
      'Bien cordialement,'
    ])
  };
}

function renderRelanceVendeurShell() {
  return {
    subject: 'Document à transmettre — {{document.label}}',
    html: shell('Relance vendeur', [
      'Bonjour {{contact.prenom}} {{contact.nom}},',
      'Pour avancer sur la vente, merci de nous transmettre : <strong>{{document.label}}</strong>.',
      '<strong>{{bien.titre}}</strong><br>{{bien.adresse}}<br>{{bien.superficie}}',
      'Bien cordialement,'
    ])
  };
}

function renderRelanceClientShell() {
  return {
    subject: 'Document à transmettre — {{document.label}}',
    html: shell('Relance client', [
      'Bonjour {{contact.prenom}} {{contact.nom}},',
      'Pour la suite du dossier, merci de nous transmettre : <strong>{{document.label}}</strong>.',
      '<strong>{{bien.titre}}</strong><br>{{bien.adresse}}',
      'Bien cordialement,'
    ])
  };
}

function renderRendezVousShell() {
  return {
    subject: 'Rendez-vous le {{rendezvous.date}} à {{rendezvous.heure}}',
    html: shell('Rendez-vous', [
      'Bonjour {{contact.prenom}} {{contact.nom}},',
      'Rendez-vous le <strong>{{rendezvous.date}}</strong> à <strong>{{rendezvous.heure}}</strong>.',
      'Documents à présenter :<br>{{document.liste}}',
      '<strong>{{bien.titre}}</strong><br>{{bien.adresse}}',
      'Bien cordialement,'
    ])
  };
}

function renderPreparatifShell() {
  return {
    subject: 'Préparation R1 — {{rendezvous.date}}',
    html: shell('Préparation R1', [
      'Bonjour {{contact.prenom}} {{contact.nom}},',
      'Rendez-vous le <strong>{{rendezvous.date}}</strong> à <strong>{{rendezvous.heure}}</strong>.',
      'Merci de présenter pour ce rendez-vous :<br>{{document.liste}}',
      '<strong>{{bien.titre}}</strong><br>{{bien.adresse}}',
      'Bien cordialement,'
    ])
  };
}

function renderVendeurShell() {
  return {
    subject: 'DPE à nous transmettre — {{bien.adresse}}',
    html: shell('Diagnostic de performance énergétique', [
      'Bonjour {{contact.prenom}} {{contact.nom}},',
      'Nous préparons la mise en vente de votre bien.',
      '<strong>{{bien.titre}}</strong><br>{{bien.adresse}}<br>{{bien.superficie}}',
      'Merci de nous transmettre le diagnostic de performance énergétique (DPE), s\'il est encore valable.',
      'Bien cordialement,'
    ])
  };
}

function htmlToText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function renderStored(shellDoc, source, profile, contact, dossier) {
  const raw = mailFields(profile, contact, dossier);
  const subject = fill((source && source.subject) || shellDoc.subject, raw);
  const html = fill((source && source.content) || shellDoc.html, escaped(raw));
  return { subject: subject, html: html, text: htmlToText(html) };
}

module.exports = {
  MODELE_NOM,
  SLUG,
  SECTION,
  fill,
  mailFields,
  renderDevisShell,
  renderRelanceVendeurShell,
  renderRelanceClientShell,
  renderRendezVousShell,
  renderPreparatifShell,
  renderVendeurShell,
  renderStored,
  htmlToText
};
