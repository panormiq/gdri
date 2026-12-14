/**
 * FICHIER : modules/prospect/backend/services/devisRelance.js
 * RÔLE : Depuis un devis envoyé, note un échange ou passe le devis en accepté / refusé.
 *
 * ENTRÉES : db, entrepriseId, devisId, corps { canal | statut, referenceClient, sansBonCommandeClient }
 * SORTIES : échange noté, ou devis mis à jour
 *
 * DÉPEND DE : getDevisById, changeDevisStatus, relationEnvoi, appelSync
 * NE PAS : envoi du devis, création de commande
 */

const getDevisById = require('../../../gderpi/backend/services/devis/getDevisById');
const changeDevisStatus = require('../../../gderpi/backend/services/devis/changeDevisStatus');
const { recordEnvoi } = require('./relationEnvoi');
const { matchPhone, traceOnFiche } = require('./appelSync');

const CANAL = { tel: 'Appel', sms: 'SMS', mail: 'Mail' };

function fail(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function loadDevis(db, entrepriseId, devisId) {
  const devis = await getDevisById(db, entrepriseId, devisId);
  if (!devis) throw fail('Devis introuvable', 404);
  return devis;
}

async function findContact(db, entrepriseId, devis) {
  const fiches = await db.collection('prospect_fiches')
    .find({ entrepriseId: String(entrepriseId) })
    .limit(500)
    .toArray();
  const phone = String(devis.contactTelephone || '').trim();
  if (phone) {
    const hit = matchPhone(fiches, phone)[0];
    if (hit) return hit;
  }
  const email = String(devis.contactEmail || '').trim().toLowerCase();
  if (!email) return null;
  for (let i = 0; i < fiches.length; i += 1) {
    const contact = (fiches[i].contacts || []).find(function (item) {
      return String(item.email || '').trim().toLowerCase() === email;
    });
    if (contact) return { fiche: fiches[i], contact: contact };
  }
  return null;
}

function clip(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

async function apercuMail(db, entrepriseId, devisId, user) {
  const devis = await loadDevis(db, entrepriseId, devisId);
  const email = clip(devis.contactEmail, 160);
  if (!email) throw fail('Pas d\'adresse mail sur ce devis.', 400);
  const path = require('path');
  const database = require(path.join(__dirname, '../../../../backend/config/database'));
  const { loadSenderProfile } = require('./senderProfile');
  const { greeting, signatureLines } = require('./presentationMail');
  const profile = await loadSenderProfile(await database.connect(), db, entrepriseId, user);
  const contact = { prenom: devis.contactNom || '', nom: '', email: email };
  const sujet = 'Devis ' + (devis.numero || '');
  const about = devis.objet ? ' — ' + devis.objet : '';
  const texte = [
    greeting(contact),
    '',
    'Je reviens vers vous au sujet du devis ' + (devis.numero || '') + about + '.',
    '',
    signatureLines(profile).join('\n')
  ].join('\n');
  return { to: email, sujet: sujet, texte: texte };
}

async function noterEchange(db, entrepriseId, devisId, raw, user) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const canal = String(src.canal || '').trim();
  if (!CANAL[canal]) throw fail('Choisissez un appel, un SMS ou un mail.', 400);
  const devis = await loadDevis(db, entrepriseId, devisId);
  const texte = clip(src.texte || src.resume, 4000);
  const sujet = clip(src.sujet, 200);
  let titre = CANAL[canal] + ' pour le devis ' + (devis.numero || '');
  let detail = texte || titre;
  if (canal === 'mail') {
    const email = clip(devis.contactEmail, 160);
    if (!email) throw fail('Pas d\'adresse mail sur ce devis.', 400);
    if (!texte) throw fail('Écrivez le mail.', 400);
    const { sendProspectMail } = require('./prospectMailer');
    const sent = await sendProspectMail(db, entrepriseId, user, email, {
      prenom: devis.contactNom || '',
      nom: '',
      email: email
    }, {
      sujet: sujet || ('Devis ' + (devis.numero || '')),
      corps: texte,
      telQuel: true
    });
    titre = sent.sujet || sujet || titre;
    detail = texte;
  } else if (texte) {
    titre = texte.slice(0, 240);
  }
  const liens = devis.numero ? [{ kind: 'devis', numero: devis.numero }] : [];
  const found = await findContact(db, entrepriseId, devis);
  const noted = found ? await traceOnFiche(db, entrepriseId, found.fiche, found.contact, {
    canal: canal,
    resume: titre,
    message: detail,
    liens: liens
  }) : false;
  if (noted) return { canal: canal, ficheId: found.fiche.ficheId || '', titre: titre };
  await recordEnvoi(db, entrepriseId, {
    kind: canal,
    titre: titre,
    detail: detail,
    canal: canal,
    contactNom: devis.contactNom || '',
    clientNom: devis.documentClient || devis.contactNom || '',
    source: 'relation',
    liens: liens
  });
  return { canal: canal, ficheId: '', titre: titre };
}

async function setDevisEtat(db, entrepriseId, devisId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const statut = String(src.statut || '').trim().toLowerCase();
  if (statut !== 'accepte' && statut !== 'refuse') {
    throw fail('Passez le devis en accepté ou en refusé.', 400);
  }
  await loadDevis(db, entrepriseId, devisId);
  try {
    return await changeDevisStatus(db, entrepriseId, devisId, statut, {
      referenceClient: src.referenceClient,
      documentClient: src.documentClient,
      sansBonCommandeClient: src.sansBonCommandeClient
    });
  } catch (error) {
    if (!error.status) error.status = error.message === 'Devis introuvable' ? 404 : 400;
    throw error;
  }
}

module.exports = { noterEchange, setDevisEtat, apercuMail };
