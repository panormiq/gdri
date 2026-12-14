/**
 * Questions posées par l'agent du bloc, dans l'ordre.
 * Fichier : backend/core/project/blockQuestions.js
 */

const QUESTIONS = {};

function questionsFor(agentId) {
  return QUESTIONS[agentId] || [];
}

module.exports = { questionsFor };
