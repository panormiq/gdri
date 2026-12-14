/**
 * FICHIER : modules/prospect/backend/services/clientMail.js
 * RÔLE : Envoie un modèle Prospect au contact choisi, sans changer l'état de la fiche.
 */

const crypto = require('crypto');
const { loadOwnedFiche, patchFiche } = require('./ficheStore');
const { sendProspectMail } = require('./prospectMailer');
const { personName } = require('./suiviRules');
const { resolveCampaignTarget } = require('./campaignRecipients');

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function contactLabel(contact) {
  return [personName(contact.prenom), personName(contact.nom)].filter(Boolean).join(' ') || 'Contact';
}

async function sendClientCourrier(db, entrepriseId, ficheId, raw, user) {
  const doc = await loadOwnedFiche(db, entrepriseId, ficheId);
  if (!doc) {
    const error = new Error('Fiche introuvable.');
    error.status = 404;
    throw error;
  }
  const src = raw && typeof raw === 'object' ? raw : {};
  const templateId = text(src.templateId, 40);
  const corps = text(src.corps, 100000);
  const pieces = Array.isArray(src.pieces) ? src.pieces.slice(0, 5) : [];
  if (!templateId && !corps.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim()) {
    const error = new Error('Choisissez un modèle ou écrivez le mail.');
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
  if (!text(contact.email, 160)) {
    const error = new Error('Ajoutez un e-mail sur ce contact avant l\'envoi.');
    error.status = 400;
    throw error;
  }

  let envoi = '';
  let message = '';
  let sujet = text(src.sujet, 200);
  try {
    const sent = await sendProspectMail(db, entrepriseId, user, contact.email, contact, {
      templateId: templateId,
      sujet: sujet,
      corps: corps,
      pieces: pieces
    });
    envoi = 'ok';
    sujet = sent.sujet || sujet;
    message = 'Mail envoyé à ' + contact.email + ' : ' + sujet + '.';
  } catch (error) {
    envoi = 'echec';
    message = error.message || 'E-mail non envoyé. Le suivi est enregistré.';
  }

  const suivi = {
    suiviId: crypto.randomUUID(),
    at: new Date(),
    canal: 'mail',
    contactId: contact.contactId,
    contactNom: contactLabel(contact),
    resume: (src.commeOffre ? 'Offre : ' : '') + (sujet || 'Mail envoyé.'),
    statut: '',
    action: '',
    envoi: envoi,
    message: message
  };
  const suivis = (Array.isArray(doc.suivis) ? doc.suivis : []).concat(suivi).slice(-50);
  const fiche = await patchFiche(db, doc, { suivis: suivis });
  try {
    const { recordEnvoi } = require('./relationEnvoi');
    await recordEnvoi(db, entrepriseId, {
      kind: 'offre',
      titre: sujet || 'Offre commerciale',
      detail: message,
      canal: 'mail',
      ficheId: doc.ficheId,
      contactId: contact.contactId,
      contactNom: contactLabel(contact),
      clientNom: doc.raisonSociale || '',
      projectId: text(src.projectId, 80),
      source: 'relation',
      sourceId: suivi.suiviId,
      statut: envoi
    });
  } catch (error) {
    console.warn('Relation envoi offre:', error.message || error);
  }
  return { fiche: fiche, message: message, envoi: envoi };
}

async function sendOfferCampaign(db, entrepriseId, user, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const templateId = text(src.templateId, 40);
  const sujet = text(src.sujet, 200);
  const corps = text(src.corps, 100000);
  const pieces = Array.isArray(src.pieces) ? src.pieces.slice(0, 5) : [];
  const targets = (Array.isArray(src.contacts) ? src.contacts : []).slice(0, 100);
  if (!templateId && !corps.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim()) {
    const error = new Error('Choisissez un modèle ou écrivez le mail.');
    error.status = 400;
    throw error;
  }
  if (!targets.length) {
    const error = new Error('Sélectionnez au moins un contact.');
    error.status = 400;
    throw error;
  }
  const fiches = {};
  let envoyes = 0;
  let echecs = 0;
  for (let index = 0; index < targets.length; index += 1) {
    const item = targets[index] || {};
    try {
      const target = await resolveCampaignTarget(db, entrepriseId, item);
      const outcome = await sendClientCourrier(db, entrepriseId, target.ficheId, {
        templateId: templateId,
        sujet: sujet,
        corps: corps,
        pieces: pieces,
        contactId: target.contactId,
        commeOffre: true
      }, user);
      if (outcome.fiche) fiches[outcome.fiche.id] = outcome.fiche;
      if (outcome.envoi === 'ok') envoyes += 1;
      else echecs += 1;
    } catch (error) {
      echecs += 1;
    }
  }
  const message = envoyes + ' offre' + (envoyes > 1 ? 's envoyées' : ' envoyée')
    + (echecs ? ', ' + echecs + ' en échec' : '') + '.';
  return { envoyes: envoyes, echecs: echecs, fiches: Object.keys(fiches).map(function (id) { return fiches[id]; }), message: message };
}

module.exports = { sendClientCourrier, sendOfferCampaign };
