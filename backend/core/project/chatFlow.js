/**
 * Flux chat : une entrée, une sortie.
 * Hors de sa liste, il renvoie à l'assistant personnel.
 * Fichier : backend/core/project/chatFlow.js
 */

const { MARK } = require('./codeReason');

const RETURNS = ['image', 'code', 'projet'];

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function promptFor(text) {
  const list = RETURNS.map((item) => {
    if (item === 'image') return 'créer une image';
    if (item === 'code') return 'créer du code';
    return 'faire un nouveau projet';
  }).join(', ');
  return [
    'Tu réponds à la question posée.',
    `Sauf si on te demande : ${list}.`,
    'Créer un programme, une application, un jeu ou un site est un renvoi vers projet.',
    'Dans ce cas tu ne le fais pas, tu n\'écris pas les étapes, et tu n\'expliques pas le renvoi.',
    'Écris d\'abord une phrase en français, sans accolade.',
    `Puis une ligne seule : ${MARK}`,
    'Puis uniquement ce JSON : {"handoff":false,"exit":"","reply":""}',
    'Si tu renvoies, handoff vaut true, exit vaut image, code ou projet, et reply est vide.',
    '',
    `Message : ${text}`
  ].join('\n');
}

function spoken(text, mark) {
  const head = (mark >= 0 ? text.slice(0, mark) : text).trim();
  const brace = head.indexOf('{');
  return (brace >= 0 ? head.slice(0, brace) : head).trim();
}

function parse(raw) {
  const text = String(raw || '').trim();
  const mark = text.indexOf(MARK);
  const source = mark >= 0 ? text.slice(mark + MARK.length) : text;
  const prose = spoken(text, mark);
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) {
    if (prose) return { handoff: false, exit: '', reply: prose };
    throw fail(502, 'Réponse du chat illisible');
  }
  let body;
  try {
    body = JSON.parse(source.slice(start, end + 1));
  } catch (error) {
    if (prose) return { handoff: false, exit: '', reply: prose };
    throw fail(502, 'Réponse du chat illisible');
  }
  const exit = RETURNS.includes(body.exit) ? body.exit : '';
  const handoff = Boolean(body.handoff) && !!exit;
  const reply = String(body.reply || '').trim() || (handoff ? '' : prose);
  if (!handoff && !reply) throw fail(502, 'Réponse du chat illisible');
  return { handoff, exit: handoff ? exit : '', reply: handoff ? '' : reply };
}

module.exports = { RETURNS, promptFor, parse };
