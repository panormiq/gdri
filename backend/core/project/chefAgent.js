/**
 * Chef de projet : il ouvre le travail et le confie. Il n'écrit pas les fichiers.
 * Fichier : backend/core/project/chefAgent.js
 */

const { MARK } = require('./codeReason');

const ID = 'chef-de-projet';
const TITLE = 'Chef de projet';
const NAME = 'Cindy Proford';

function speaker(message) {
  if (message.role === 'user') return (message.author && message.author.name) || 'Utilisateur';
  return NAME;
}

function promptFor(conversation, text, author) {
  const history = (conversation.messages || []).slice(-12).map((message) => (
    `${speaker(message)} : ${message.text}`
  )).join('\n');
  const who = (author && author.name) || 'Utilisateur';
  return [
    'Tu es le chef de projet. Tu ouvres le travail et tu le confies.',
    'Tu n\'écris pas le cahier, tu ne choisis pas la techno, tu n\'écris pas le code.',
    'Tu nommes l\'agent qui fait la suite, le fichier qu\'il lit, le fichier qu\'il dépose.',
    'Une conversation porte un seul sujet. Si le message ouvre un autre sujet, remplis newSubject.',
    'archive vaut true seulement quand le sujet en cours est terminé.',
    'Écris d\'abord le raisonnement en français, en quelques phrases, sans accolade.',
    `Puis une ligne seule : ${MARK}`,
    'Puis uniquement ce JSON : {"reply":"","subject":"","newSubject":"","archive":false,"next":"","input":"","output":""}',
    '',
    `Sujet en cours : ${conversation.subject || '(aucun)'}`,
    history ? `Fil :\n${history}` : '',
    `${who} : ${text}`
  ].filter(Boolean).join('\n');
}

module.exports = { ID, TITLE, NAME, promptFor };
