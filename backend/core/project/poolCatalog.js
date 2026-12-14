/**
 * Liste du menu Agent : Evdakina, puis le pool préprogrammé.
 * Fichier : backend/core/project/poolCatalog.js
 */

const { list } = require('./agentPool');

const EVDAKINA = {
  id: 'evdakina',
  title: 'Evdakina',
  role: 'Assistant personnel. Elle choisit la sortie. Elle ne fait pas le travail.',
  folder: 'assistant',
  does: ['Choisit chat, code, image ou projet'],
  doesNot: ['Ne fait pas le travail'],
  input: 'le message',
  output: 'la sortie choisie'
};

function catalog() {
  return [EVDAKINA, ...list()];
}

module.exports = { catalog };
