/**
 * Un projet commence par A0. La découpe vient après.
 * Fichier : backend/core/project/projectWeb.js
 */

const CHEF = 'chef-de-projet';
const CONTEXTE = 'resumeur-contexte';

/**
 * @param {string} name
 */
function webProjectTree(name) {
  const title = String(name || '').trim() || 'Projet';
  const contract = {
    level: 'A0',
    title,
    agent: 'redacteur-cahier',
    chef: CHEF,
    contexte: CONTEXTE,
    inputs: [],
    output: ''
  };
  return {
    id: 'A0',
    contract,
    md: `# ${title}\n`,
    children: []
  };
}

module.exports = { webProjectTree };
