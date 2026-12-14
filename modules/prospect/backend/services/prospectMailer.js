/**
 * FICHIER : modules/prospect/backend/services/prospectMailer.js
 * RÔLE : Envoie le modèle Prospect automatisme et sa vérification.
 */

const path = require('path');
const { ObjectId } = require('mongodb');
const database = require(path.join(__dirname, '../../../../backend/config/database'));
const { getMailService, resolveSmtpProfileForSender } = require(path.join(
  __dirname,
  '../../../gderpi/backend/services/mail/MailHelper'
));
const { loadSenderProfile, resolveLogo, productPhoto } = require('./senderProfile');
const { renderPresentationMail, fillProspectTemplate, upgradeProspectHtml, greeting, prospectFields, signatureLines, MODELE_ID, MODELE_NOM } = require('./presentationMail');
const { ensureProspectTemplate } = require('./prospectTemplate');

function escHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function mailFields(profile, contact, logoSrc, photoSrc) {
  const lines = signatureLines(profile).map(escHtml);
  const fields = prospectFields(profile, contact);
  const out = {
    greeting: escHtml(greeting(contact)),
    signature: lines.join('<br>'),
    logo: escHtml(logoSrc),
    photo: escHtml(photoSrc)
  };
  Object.keys(fields).forEach(function (key) {
    out[key] = escHtml(fields[key]);
  });
  return out;
}

function htmlToText(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function sameMailText(corps, modeleText) {
  const norm = function (value) {
    return String(value || '').replace(/\r\n/g, '\n').trim();
  };
  const typed = norm(corps);
  if (!typed) return true;
  return typed === norm(modeleText);
}

function cidSrc(html, pattern, cid) {
  return String(html || '').replace(/(<img\b[^>]*\ssrc=["'])[^"']*(["'][^>]*>)/gi, function (tag, start, end) {
    const src = tag.slice(start.length, tag.length - end.length);
    if (!pattern.test(src) && !pattern.test(tag)) return tag;
    return start + cid + end;
  });
}

function pointImagesAtCid(html) {
  let out = cidSrc(html, /logo-gdri|\{\{\s*logo\s*\}\}|cid:logo|data-mail-src=["']logo["']/i, 'cid:logo');
  out = cidSrc(out, /atv320|\{\{\s*photo\s*\}\}|cid:atv320|data-mail-src=["']photo["']/i, 'cid:atv320');
  let index = 0;
  out = out.replace(/(<img\b[^>]*\ssrc=["'])data:image\/[^"']+(["'])/gi, function (_, start, end) {
    index += 1;
    return start + (index === 1 ? 'cid:logo' : 'cid:atv320') + end;
  });
  return out;
}

function textMailHtml(corps, fields) {
  const filled = fillProspectTemplate(escHtml(corps), fields);
  return filled.split(/\n{2,}/).map(function (part) {
    return '<p>' + part.replace(/\n/g, '<br>') + '</p>';
  }).join('');
}

function sanitizeMailHtml(value) {
  return String(value || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<\/?(?:iframe|object|embed|form|input|button|textarea|link|meta|img)[^>]*>/gi, '')
    .replace(/\s(?:on\w+|style)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s(href|src)\s*=\s*("\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '')
    .trim();
}

function htmlHasText(value) {
  return String(value || '').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim().length > 0;
}

function mailFiles(list) {
  const rows = Array.isArray(list) ? list.slice(0, 5) : [];
  const out = [];
  let total = 0;
  rows.forEach(function (row) {
    const src = row && typeof row === 'object' ? row : {};
    const filename = String(src.nom || src.filename || 'fichier').replace(/[\\/]/g, '').trim().slice(0, 120) || 'fichier';
    const raw = String(src.contenu || src.content || '').replace(/^data:[^,]*,/, '');
    if (!raw) return;
    const content = Buffer.from(raw, 'base64');
    if (!content.length) return;
    if (content.length > 8 * 1024 * 1024) {
      const error = new Error('Chaque pièce jointe doit rester sous 8 Mo.');
      error.status = 400;
      throw error;
    }
    total += content.length;
    if (total > 12 * 1024 * 1024) {
      const error = new Error('Les pièces jointes dépassent 12 Mo.');
      error.status = 400;
      throw error;
    }
    out.push({
      filename: filename,
      content: content,
      contentType: String(src.type || 'application/octet-stream').slice(0, 80)
    });
  });
  return out;
}

async function withCurrentLetter(entrepriseDb, doc) {
  const upgraded = upgradeProspectHtml(doc && doc.content);
  if (!doc || upgraded === doc.content) return doc;
  await entrepriseDb.collection('templates').updateOne(
    { _id: doc._id },
    { $set: { content: upgraded, updatedAt: new Date() } }
  );
  return Object.assign({}, doc, { content: upgraded });
}

async function storedTemplate(entrepriseDb, entrepriseId, templateId) {
  const id = String(templateId || '').trim();
  if (id && ObjectId.isValid(id) && id.length === 24) {
    const found = await entrepriseDb.collection('templates').findOne({ _id: new ObjectId(id) });
    if (found) return withCurrentLetter(entrepriseDb, found);
  }
  return ensureProspectTemplate(entrepriseDb, entrepriseId);
}

async function listMailTemplates(entrepriseDb, entrepriseId) {
  await ensureProspectTemplate(entrepriseDb, entrepriseId);
  const rows = await entrepriseDb.collection('templates').find({
    $or: [{ section: 'prospect' }, { slug: 'prospect-automatisme' }]
  }).sort({ name: 1 }).toArray();
  return rows.map(function (doc) {
    return {
      id: String(doc._id),
      nom: doc.name || MODELE_NOM,
      sujet: doc.subject || '',
      texte: htmlToText(doc.content)
    };
  });
}

async function compose(entrepriseDb, entrepriseId, user, contact, templateId) {
  const mainDb = await database.connect();
  const profile = await loadSenderProfile(mainDb, entrepriseDb, entrepriseId, user);
  const logo = resolveLogo(profile.logoRaw);
  const photo = productPhoto();
  const stored = await storedTemplate(entrepriseDb, entrepriseId, templateId);
  const shell = renderPresentationMail({ profile, contact: contact || {}, tokens: true });
  const source = String((stored && stored.content) || shell.html);
  const subjectSource = String((stored && stored.subject) || shell.subject);
  const html = pointImagesAtCid(fillProspectTemplate(source, mailFields(profile, contact, logo.emailSrc, photo ? 'cid:atv320' : '')));
  const rendered = {
    subject: fillProspectTemplate(subjectSource, {
      societe: String(profile.societe || ''),
      'user.societe': String(profile.societe || '')
    }),
    html: html,
    text: htmlToText(html)
  };
  const preview = {
    subject: rendered.subject,
    html: fillProspectTemplate(source, mailFields(profile, contact, logo.previewSrc, photo ? photo.dataUrl : ''))
  };
  const files = [];
  if (logo.attachment) files.push(logo.attachment);
  if (photo) files.push(photo.attachment);
  const attachments = files.filter(function (file) {
    return file && file.cid && rendered.html.indexOf('cid:' + file.cid) >= 0;
  });
  return { profile, rendered, preview, attachments };
}

async function deliver(entrepriseId, profile, rendered, to, attachments) {
  const mail = getMailService();
  await mail.init();
  const smtp = await resolveSmtpProfileForSender(entrepriseId, profile.email || '');
  const result = await mail.send({
    to,
    subject: rendered.subject,
    body: rendered.text,
    body_html: rendered.html,
    attachments,
    profile: smtp,
    module_name: 'prospect',
    entity_id: String(entrepriseId)
  });
  if (!result || result.success === false) {
    throw new Error((result && result.error) || 'E-mail non envoyé.');
  }
  return result;
}

async function previewProspectMail(db, entrepriseId, user) {
  const packed = await compose(db, entrepriseId, user, {});
  return {
    id: MODELE_ID,
    nom: MODELE_NOM,
    sujet: packed.rendered.subject,
    html: packed.preview.html,
    signature: [packed.profile.prenom, packed.profile.nom, packed.profile.societe, packed.profile.telephone, packed.profile.email]
      .map(function (item) { return String(item || '').trim(); })
      .filter(Boolean)
  };
}

async function sendProspectMail(db, entrepriseId, user, to, contact, options) {
  const target = String(to || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
    throw new Error('E-mail du destinataire invalide.');
  }
  const opts = options || {};
  const packed = await compose(db, entrepriseId, user, contact, opts.templateId);
  const fields = mailFields(packed.profile, contact, '', '');
  const rawFields = {};
  Object.keys(fields).forEach(function (key) {
    rawFields[key] = String(fields[key] || '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"');
  });
  let rendered = packed.rendered;
  let attachments = packed.attachments.concat(mailFiles(opts.pieces));
  const sujet = fillProspectTemplate(String(opts.sujet || '').trim(), rawFields);
  if (opts.telQuel) {
    const raw = String(opts.corps || '').trim();
    if (!raw.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim()) {
      throw new Error('Écrivez le mail.');
    }
    const html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1f2937;">'
      + raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')
      + '</div>';
    rendered = { subject: sujet || 'Message', html: html, text: htmlToText(html) };
    const sentAsWritten = await deliver(entrepriseId, packed.profile, rendered, target, []);
    return { sujet: rendered.subject, to: target, emailId: (sentAsWritten && sentAsWritten.email_id) || '' };
  }
  const keepTemplate = Boolean(String(opts.templateId || '').trim());
  if (keepTemplate) {
    if (sujet) rendered = Object.assign({}, rendered, { subject: sujet });
  } else {
    const corps = sanitizeMailHtml(fillProspectTemplate(String(opts.corps || ''), fields));
    if (!htmlHasText(corps)) throw new Error('Écrivez le mail ou choisissez un modèle.');
    const sign = signatureLines(packed.profile).map(escHtml).join('<br>');
    const html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1f2937;">'
      + corps
      + (sign ? '<p style="margin-top:1.2rem;">' + sign + '</p>' : '')
      + '</div>';
    rendered = {
      subject: sujet || 'Message',
      html: html,
      text: htmlToText(html)
    };
  }
  const sent = await deliver(entrepriseId, packed.profile, rendered, target, attachments);
  return { sujet: rendered.subject, to: target, emailId: (sent && sent.email_id) || '' };
}

module.exports = {
  previewProspectMail,
  sendProspectMail,
  listMailTemplates,
  sameMailText,
  pointImagesAtCid,
  sanitizeMailHtml,
  htmlHasText,
  mailFiles
};
