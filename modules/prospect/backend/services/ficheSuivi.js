/**
 * FICHIER : modules/prospect/backend/services/ficheSuivi.js
 * RÔLE : Enregistre un contact (mail ou téléphone) et programme la relance.
 */

const crypto = require('crypto');
const { loadOwnedFiche, patchFiche } = require('./ficheStore');
const { sendProspectMail } = require('./prospectMailer');
const { STATUTS, ACTIONS, knownKey, needsRelance, relanceDate, personName } = require('./suiviRules');

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function contactLabel(contact) {
  return [personName(contact.prenom), personName(contact.nom)].filter(Boolean).join(' ') || 'Contact';
}

function fichePageUrl(req, ficheId, pageUrl) {
  const id = encodeURIComponent(ficheId);
  const raw = text(pageUrl, 300).split('?')[0];
  if (/^https?:\/\/[^\s]+prospect\.php$/i.test(raw)) return raw + '?fiche=' + id;
  const proto = (req && (req.headers['x-forwarded-proto'] || req.protocol)) || 'https';
  const host = (req && req.get && req.get('host')) || 'www.gdr-innovation.fr';
  return proto + '://' + host + '/frontend/pages/modules/prospect.php?fiche=' + id;
}

async function recordFicheSuivi(db, entrepriseId, ficheId, raw, user, req) {
  const doc = await loadOwnedFiche(db, entrepriseId, ficheId);
  if (!doc) {
    const error = new Error('Fiche introuvable.');
    error.status = 404;
    throw error;
  }
  const src = raw && typeof raw === 'object' ? raw : {};
  const canal = src.canal === 'mail' || src.canal === 'tel' || src.canal === 'note' || src.canal === 'sms'
    ? src.canal
    : '';
  if (!canal) {
    const error = new Error('Choisissez le mail, le téléphone, la note ou le texto.');
    error.status = 400;
    throw error;
  }
  const contact = (doc.contacts || []).find(function (item) {
    return item.contactId === text(src.contactId, 80);
  });
  if (!contact) {
    const error = new Error('Choisissez un contact de la fiche.');
    error.status = 400;
    throw error;
  }
  if (canal === 'mail' && !text(contact.email, 160)) {
    const error = new Error('Ajoutez un e-mail sur ce contact avant l\'envoi.');
    error.status = 400;
    throw error;
  }
  if (canal === 'tel' && !text(contact.telephone, 40)) {
    const error = new Error('Ajoutez un téléphone sur ce contact avant l\'appel.');
    error.status = 400;
    throw error;
  }
  if ((canal === 'note' || canal === 'sms') && !text(src.resume, 2000)) {
    const error = new Error(canal === 'sms' ? 'Écrivez le texto.' : 'Écrivez la note.');
    error.status = 400;
    throw error;
  }

  const statut = knownKey(STATUTS, src.statut);
  const action = knownKey(ACTIONS, src.action);
  const sujet = text(src.sujet, 200);
  const corps = text(src.corps, 100000);
  const pieces = Array.isArray(src.pieces) ? src.pieces.slice(0, 5) : [];
  const resume = text(src.resume, 2000)
    || (canal === 'mail' ? (sujet || corps.slice(0, 240) || 'Mail envoyé.') : 'Échange téléphonique.');
  let envoi = '';
  let message = '';
  let suiviMailId = '';
  if (canal === 'mail') {
    try {
      const sent = await sendProspectMail(db, entrepriseId, user, contact.email, contact, {
        templateId: text(src.templateId, 40),
        sujet,
        corps,
        texteModele: text(src.texteModele, 20000),
        pieces: pieces
      });
      envoi = 'ok';
      message = 'Mail envoyé à ' + contact.email + ' : ' + sent.sujet + '.';
      suiviMailId = sent.emailId || '';
    } catch (error) {
      envoi = 'echec';
      message = error.message || 'E-mail non envoyé. Le suivi est enregistré.';
    }
  } else if (canal === 'note') {
    message = 'Note enregistrée.';
  } else if (canal === 'sms') {
    message = text(src.sens, 20) === 'recu' ? 'Texto reçu.' : 'Texto préparé.';
  } else {
    message = 'Appel enregistré.';
  }

  const suivi = {
    suiviId: crypto.randomUUID(),
    at: new Date(),
    canal,
    contactId: contact.contactId,
    contactNom: contactLabel(contact),
    resume,
    statut,
    action,
    envoi,
    message,
    mailId: suiviMailId
  };
  const suivis = (Array.isArray(doc.suivis) ? doc.suivis : []).concat(suivi).slice(-50);
  const patch = { suivis, statut, action };
  if (needsRelance(action)) {
    patch.relanceAt = relanceDate(src.relanceJours);
    patch.relanceSentAt = null;
    patch.relanceAttemptAt = null;
    patch.relanceEmail = text(user && user.email, 160);
    patch.relanceUrl = fichePageUrl(req, doc.ficheId, src.pageUrl);
    patch.relanceResume = resume;
    patch.relanceAction = action;
    patch.relanceSociete = doc.raisonSociale || '';
    const when = patch.relanceAt.toLocaleDateString('fr-FR');
    message += ' Relance prévue le ' + when + '.';
  } else {
    patch.relanceAt = null;
    patch.relanceSentAt = null;
    patch.relanceAttemptAt = null;
  }

  const fiche = await patchFiche(db, doc, patch);
  try {
    const { recordEnvoi } = require('./relationEnvoi');
    const kind = canal === 'sms' ? 'sms' : (canal === 'mail' ? 'offre' : 'note');
    await recordEnvoi(db, entrepriseId, {
      kind: kind,
      titre: resume,
      detail: message,
      canal: canal,
      ficheId: doc.ficheId,
      contactId: contact.contactId,
      contactNom: contactLabel(contact),
      clientNom: doc.raisonSociale || '',
      projectId: text(src.projectId, 80),
      source: 'relation',
      sourceId: suivi.suiviId,
      statut: envoi || kind,
      mailId: suiviMailId
    });
  } catch (error) {
    console.warn('Relation envoi:', error.message || error);
  }
  return { fiche, message };
}

module.exports = { recordFicheSuivi, fichePageUrl };
