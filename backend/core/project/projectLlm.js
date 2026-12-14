/**
 * LLM du projet : le modèle en cours, et ceux que l'entreprise peut choisir.
 * Fichier : backend/core/project/projectLlm.js
 */

const { listAvailableLlms } = require('../../../modules/ia/backend/services/AvailableModels');
const { specialtiesFor } = require('./llmSpecialty');
const { readProject } = require('./projectStore');
const codeAgent = require('./codeAgent');

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function decorate(item, selectedId) {
  return {
    id: item.id,
    name: item.name,
    model: item.model,
    serverName: item.serverName || '',
    isDefault: !!item.isDefault,
    specialties: specialtiesFor(item.name, item.model),
    selected: item.id === selectedId
  };
}

async function describe(root, entrepriseId, projectId, savedId) {
  readProject(root, entrepriseId, projectId);
  const available = await listAvailableLlms(entrepriseId);
  const saved = String(savedId || '');
  const known = available.some((item) => item.id === saved);
  const fallback = available.find((item) => item.isDefault) || available[0] || null;
  const selectedId = known ? saved : (fallback ? fallback.id : '');
  const llms = available
    .map((item) => decorate(item, selectedId))
    .sort((a, b) => {
      if (a.selected !== b.selected) return a.selected ? -1 : 1;
      return a.name.localeCompare(b.name, 'fr');
    });
  return {
    current: llms.find((item) => item.selected) || null,
    llms
  };
}

async function chooseConversation(root, entrepriseId, projectId, conversationId, llmId) {
  const available = await listAvailableLlms(entrepriseId);
  const id = String(llmId || '').trim();
  const found = available.find((item) => item.id === id);
  if (!found) throw fail(400, 'LLM indisponible');
  codeAgent.setConversationLlm(root, entrepriseId, projectId, conversationId, {
    id: found.id,
    name: found.name,
    specialties: specialtiesFor(found.name, found.model)
  });
  return describe(root, entrepriseId, projectId, id);
}

module.exports = { describe, chooseConversation };
