/**
 * FICHIER : modules/affaire/backend/services/demandes/demandeDpe.js
 * RÔLE : Demande le DPE au vendeur, ou un devis aux diagnostiqueurs choisis.
 */

const path = require('path');
const database = require(path.join(__dirname, '../../../../../backend/config/database'));
const { getMailService, resolveSmtpProfileForSender } = require(path.join(
  __dirname,
  '../../../../gderpi/backend/services/mail/MailHelper'
));
const { loadSenderProfile } = require(path.join(
  __dirname,
  '../../../../prospect/backend/services/senderProfile'
));
const { text, fail } = require('../input');
const { toId } = require('../id');
const { dossier, rendezVousActuel } = require('../mapRow');
const { loadReglages, bienIn, pieceOf } = require('../reglages/store');
const { vendeurOf } = require('../dossiers/ficheBien');
const { ensureRelationTemplate, templateBySlug, SLUG } = require('./relationTemplate');
const {
  renderDevisShell,
  renderVendeurShell,
  renderRelanceVendeurShell,
  renderRelanceClientShell,
  renderRendezVousShell,
  renderPreparatifShell,
  renderStored
} = require('./devisDiagnostiqueurMail');
const { resolveDiagnostiqueurs, emailOf } = require('./diagnostiqueurs');

async function deliver(entrepriseId, profile, rendered, to) {
  const mail = getMailService();
  await mail.init();
  const smtp = await resolveSmtpProfileForSender(entrepriseId, profile.email || '');
  const result = await mail.send({
    to: to,
    subject: rendered.subject,
    body: rendered.text,
    body_html: rendered.html,
    profile: smtp,
    module_name: 'affaire',
    entity_id: String(entrepriseId)
  });
  if (!result || result.success === false) {
    throw new Error((result && result.error) || 'E-mail non envoyé.');
  }
  return result;
}

async function viewOf(db, row) {
  const live = await loadReglages(db);
  const bien = bienIn(live, row.bien) || { code: row.bien || 'maison', label: 'Bien' };
  const view = dossier(row);
  view.bienLabel = bien.label;
  return view;
}

async function clientOf(db, dossierId, view, rawId) {
  const id = text(rawId, 80);
  if (id.indexOf('contact:') === 0) {
    const found = (view.contacts || []).find(function (item) { return item.id === id.slice(8); });
    if (!found || !emailOf(found.email)) fail('Ce contact n\'a pas d\'e-mail.');
    return found;
  }
  const personId = toId(id);
  if (!personId) fail('Choisissez un client.');
  const person = await db.collection('affaire_personnes').findOne({ _id: personId, dossierId: dossierId });
  if (!person || !emailOf(person.email)) fail('Choisissez un client avec un e-mail.');
  return person;
}

function quand(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (!value || Number.isNaN(date.getTime())) return { quand: '', date: '', heure: '' };
  return {
    quand: date.toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short' }),
    date: date.toLocaleDateString('fr-FR', { dateStyle: 'full' }),
    heure: date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
  };
}

function roleSlug(value) {
  return text(value, 80)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function contactByRole(view, role) {
  const want = roleSlug(role);
  if (!want) return null;
  const matches = ((view && view.contacts) || []).filter(function (item) {
    return roleSlug(item.fonction) === want;
  });
  return matches.find(function (item) { return item.principal; }) || matches[0] || null;
}

function contactById(view, rawId) {
  const id = text(rawId, 80);
  const list = (view && view.contacts) || [];
  if (id) {
    const found = list.find(function (item) { return item.id === id; });
    if (found) return found;
  }
  return vendeurOf(list);
}

async function demandeDpe(db, entrepriseId, user, rawId, raw) {
  const id = toId(rawId);
  if (!id) fail('Dossier introuvable.', 404);
  const row = await db.collection('affaire_dossiers').findOne({ _id: id });
  if (!row) fail('Dossier introuvable.', 404);
  const src = raw && typeof raw === 'object' ? raw : {};
  const cible = text(src.cible, 20);
  const view = await viewOf(db, row);
  const live = await loadReglages(db);
  const codes = Array.isArray(src.documents) ? src.documents : [src.document];
  const labels = [];
  codes.forEach(function (entry) {
    const code = text(entry && typeof entry === 'object' ? entry.code : entry, 40);
    const given = text(entry && typeof entry === 'object' ? entry.label : '', 120);
    const piece = pieceOf(live, code);
    const label = given || (piece && piece.label) || '';
    if (label && labels.indexOf(label) < 0) labels.push(label);
  });
  view.documentLabel = labels.join(', ') || 'les éléments du dossier';
  view.documentListe = labels.length ? labels.join('\n') : 'les éléments du dossier';
  const plannedRow = rendezVousActuel(row);
  const planned = plannedRow && plannedRow.at;
  const when = quand(planned || src.at);
  view.rendezVousQuand = when.quand;
  view.rendezVousDate = when.date;
  view.rendezVousHeure = when.heure;
  view.rendezVousPhrase = when.quand ? ' le ' + when.quand : '';
  const mainDb = await database.connect();
  const profile = await loadSenderProfile(mainDb, db, entrepriseId, user);
  let people = [];
  let shell = null;
  let stored = null;
  if (cible === 'rendez-vous' || cible === 'preparatif') {
    const role = text(src.destinataire, 40);
    const person = role === 'user'
      ? {
        prenom: profile.prenom || '',
        nom: profile.nom || '',
        email: profile.email || '',
        telephone: profile.telephone || '',
        fonction: 'Utilisateur'
      }
      : (role
        ? contactByRole(view, role)
        : contactById(view, src.contactId || (plannedRow && plannedRow.contactId)));
    if (role === 'user' && !emailOf(person.email) && !person.telephone) fail('L\'utilisateur n\'a pas d\'e-mail.');
    if (role && role !== 'user' && !person) fail('Aucun contact avec ce rôle.');
    if (cible === 'rendez-vous' && !view.rendezVousQuand) fail('Planifiez le rendez-vous.');
    const canal = text(src.canal, 20) === 'sms' ? 'sms' : 'mail';
    if (canal === 'sms') {
      const texteSms = text(src.corps, 800) || ('Bonjour, nous confirmons le rendez-vous'
        + (view.rendezVousQuand ? ' le ' + view.rendezVousQuand : '')
        + (view.adresseLigne ? ' pour ' + view.adresseLigne : '') + '.');
      const nom = [person && person.prenom, person && person.nom].filter(Boolean).join(' ');
      const destinataires = [{
        nom: nom,
        email: '',
        telephone: (person && person.telephone) || '',
        statut: 'prepare'
      }];
      await db.collection('affaire_demandes').insertOne({
        dossierId: String(id),
        cible: cible,
        canal: 'sms',
        sujet: texteSms,
        destinataires: destinataires,
        createdAt: new Date()
      });
      return { cible: cible, canal: 'sms', sujet: texteSms, texte: texteSms, telephone: (person && person.telephone) || '', destinataires: destinataires };
    }
    if (!person || !emailOf(person.email)) fail('Ce contact n\'a pas d\'e-mail.');
    people = [{
      prenom: person.prenom || '',
      nom: person.nom || '',
      email: person.email,
      telephone: person.telephone || ''
    }];
    if (cible === 'preparatif') {
      stored = await templateBySlug(db, entrepriseId, src.template);
      shell = renderPreparatifShell();
    } else {
      shell = renderRendezVousShell();
    }
  } else if (cible === 'vendeur' || cible === 'relance-vendeur') {
    const seller = vendeurOf(view.contacts);
    if (!seller || !emailOf(seller.email)) fail('Le vendeur n\'a pas d\'e-mail.');
    people = [{ prenom: seller.prenom || '', nom: seller.nom || '', email: seller.email }];
    if (labels.length) {
      stored = await ensureRelationTemplate(db, entrepriseId, 'relance-vendeur');
      shell = renderRelanceVendeurShell();
    } else {
      shell = renderVendeurShell();
    }
  } else if (cible === 'relance-client') {
    const person = await clientOf(db, String(id), view, src.personneId);
    people = [{ prenom: person.prenom || '', nom: person.nom || '', email: person.email }];
    stored = await ensureRelationTemplate(db, entrepriseId, 'relance-client');
    shell = renderRelanceClientShell();
  } else if (cible === 'devis') {
    people = await resolveDiagnostiqueurs(db, view, src.diagnostiqueurIds);
    stored = await ensureRelationTemplate(db, entrepriseId, SLUG);
    shell = renderDevisShell();
  } else {
    fail('Choisissez le vendeur, le client ou un devis.');
  }

  if (src.apercu) {
    if (!people[0] || !people[0].email) fail('Ce contact n\'a pas d\'e-mail.');
    const rendered = renderStored(shell, stored, profile, people[0], view);
    return {
      apercu: true,
      sujet: rendered.subject,
      texte: rendered.text,
      email: people[0].email,
      nom: [people[0].prenom, people[0].nom].filter(Boolean).join(' ')
    };
  }

  const destinataires = [];
  let subject = '';
  const customSubject = text(src.sujet, 240);
  const customBody = text(src.corps, 8000);
  for (let i = 0; i < people.length; i += 1) {
    const person = people[i];
    const rendered = customSubject || customBody
      ? plainMail(customSubject, customBody, renderStored(shell, stored, profile, person, view))
      : renderStored(shell, stored, profile, person, view);
    subject = rendered.subject;
    try {
      await deliver(entrepriseId, profile, rendered, person.email);
      destinataires.push({
        nom: [person.prenom, person.nom].filter(Boolean).join(' '),
        email: person.email,
        statut: 'envoye'
      });
    } catch (error) {
      destinataires.push({
        nom: [person.prenom, person.nom].filter(Boolean).join(' '),
        email: person.email,
        statut: 'echec',
        erreur: error.message || 'E-mail non envoyé.'
      });
    }
  }
  const sent = destinataires.filter(function (item) { return item.statut === 'envoye'; });
  if (!sent.length) fail(destinataires.map(function (item) { return item.erreur; }).filter(Boolean).join(' ') || 'E-mail non envoyé.');
  const now = new Date();
  await db.collection('affaire_demandes').insertOne({
    dossierId: String(id),
    cible: cible,
    sujet: subject,
    destinataires: destinataires,
    createdAt: now
  });
  await db.collection('affaire_dossiers').updateOne({ _id: id }, { $set: { updatedAt: now } });
  const result = { cible: cible, sujet: subject, destinataires: destinataires };
  if (src.texto && people[0]) {
    const texteSms = customBody || subject;
    result.texto = { telephone: people[0].telephone || '', texte: texteSms };
    await db.collection('affaire_demandes').insertOne({
      dossierId: String(id),
      cible: cible,
      canal: 'sms',
      sujet: texteSms,
      destinataires: [{
        nom: [people[0].prenom, people[0].nom].filter(Boolean).join(' '),
        email: '',
        telephone: people[0].telephone || '',
        statut: 'prepare'
      }],
      createdAt: now
    });
  }
  return result;
}

function plainMail(subject, corps, fallback) {
  const base = fallback || { subject: '', text: '', html: '' };
  const title = subject || base.subject;
  const body = corps || base.text;
  const html = '<div style="font-family:Georgia,serif;font-size:16px;line-height:1.55;white-space:pre-wrap;">'
    + String(body).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    + '</div>';
  return { subject: title, html: html, text: body };
}

module.exports = demandeDpe;
