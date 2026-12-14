/**
 * FICHIER : modules/prospect/backend/services/relanceScheduler.js
 * RÔLE : Envoie la relance à l'utilisateur quand l'échéance d'un prospect est atteinte.
 */

const path = require('path');
const { getMailService, resolveSmtpProfile } = require(path.join(
  __dirname,
  '../../../gderpi/backend/services/mail/MailHelper'
));
const { ACTIONS } = require('./suiviRules');

const COLLECTION = 'prospect_fiches';
const GAP_MS = 6 * 60 * 60 * 1000;
let started = false;

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function relanceHtml(doc) {
  const action = ACTIONS[doc.relanceAction] || ACTIONS[doc.action] || 'Relance';
  const link = String(doc.relanceUrl || '');
  return '<p>Bonjour,</p>'
    + '<p>Une relance est prévue pour <strong>' + esc(doc.relanceSociete || doc.raisonSociale || 'un prospect') + '</strong>.</p>'
    + '<p>' + esc(action) + '</p>'
    + (doc.relanceResume ? '<p>' + esc(doc.relanceResume) + '</p>' : '')
    + (link ? '<p><a href="' + esc(link) + '">Ouvrir la fiche prospect</a></p>' : '');
}

async function sendOne(entrepriseId, doc) {
  const to = String(doc.relanceEmail || '').trim();
  if (!to) return false;
  const mail = getMailService();
  await mail.init();
  const smtp = await resolveSmtpProfile(entrepriseId);
  const societe = doc.relanceSociete || doc.raisonSociale || 'prospect';
  const result = await mail.send({
    to,
    subject: 'Relance prospect — ' + societe,
    body: 'Relance pour ' + societe + '. ' + (doc.relanceUrl || ''),
    body_html: relanceHtml(doc),
    profile: smtp,
    module_name: 'prospect',
    entity_id: String(entrepriseId)
  });
  return Boolean(result && result.success);
}

async function sendDueRelances(database) {
  const entities = await database.getCollection('entities').find({ status: 'active' }).project({ _id: 1 }).toArray();
  const now = new Date();
  for (const entity of entities) {
    const entrepriseId = String(entity._id);
    try {
      const db = await database.getEntrepriseDb(entrepriseId);
      const col = db.collection(COLLECTION);
      const docs = await col.find({
        entrepriseId,
        action: { $in: ['attente_ref', 'attente_retour'] },
        relanceAt: { $lte: now },
        relanceSentAt: null
      }).limit(20).toArray();
      for (const doc of docs) {
        if (doc.relanceAttemptAt && now.getTime() - new Date(doc.relanceAttemptAt).getTime() < GAP_MS) continue;
        if (!String(doc.relanceEmail || '').trim()) {
          await col.updateOne(
            { ficheId: doc.ficheId, entrepriseId },
            { $set: { relanceSentAt: now } }
          );
          continue;
        }
        await col.updateOne(
          { ficheId: doc.ficheId, entrepriseId },
          { $set: { relanceAttemptAt: now } }
        );
        const sent = await sendOne(entrepriseId, doc);
        if (sent) {
          await col.updateOne(
            { ficheId: doc.ficheId, entrepriseId },
            { $set: { relanceSentAt: new Date() } }
          );
        }
      }
    } catch (error) {
      if (!/initialis|Impossible d'accéder/i.test(error.message || '')) {
        console.warn('Prospect relance ' + entrepriseId + ':', error.message);
      }
    }
  }
}

function startRelanceScheduler(database) {
  if (started || !database) return;
  started = true;
  const tick = function () {
    sendDueRelances(database).catch(function (error) {
      console.error('Prospect relance:', error.message);
    });
  };
  setTimeout(tick, 20000);
  setInterval(tick, 15 * 60 * 1000);
  console.log('  🎯 Relances prospect : contrôle toutes les 15 minutes');
}

module.exports = { startRelanceScheduler, relanceHtml };
