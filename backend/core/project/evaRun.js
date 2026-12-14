/**
 * Chemin passé. Le cas et les vues viennent de la collection Schémas.
 * Message, puis le modèle d'analyse, puis le cas et ses paramètres.
 * Fichier : backend/core/project/evaRun.js
 */

const { find } = require('./agentPool');
const { rows } = require('../agent-flow/agentSchemas');

function schemaOf(id) {
  return rows().find((row) => row.id === id) || null;
}

function picked(result) {
  if (result.project || result.exit === 'projet') return schemaOf('projet') || schemaOf('chat');
  return schemaOf(result.exit) || schemaOf('chat');
}

function taskOf(result, extra) {
  if (extra.task) return extra.task;
  if (result.exit === 'image') return 'Création d\'image';
  if (result.exit === 'code') return 'Code';
  if (result.exit === 'travail') return 'Travail';
  return '';
}

function agentName(result, extra) {
  const asked = extra.agent || (result.exit === 'code' ? 'programmeur' : '');
  if (!asked) return '';
  const found = find(asked, asked);
  return found ? found.title : asked;
}

function opened() {
  return [
    { id: 'message', title: 'Message du chat' },
    { id: 'analyse', title: 'Analyse' }
  ];
}

function projetOf(result, extra) {
  if (!result.project) return null;
  return {
    nom: result.project.name || '',
    type: String(extra.workflow || '').trim(),
    rattache: !result.created,
    emplacement: String(result.project.emplacement || extra.emplacement || '').trim()
  };
}

function workspaceOf(result, extra, pickedCase) {
  const projet = pickedCase && pickedCase.id === 'projet' ? projetOf(result, extra) : null;
  const space = {
    cas: pickedCase ? pickedCase.nom : 'chat',
    vues: pickedCase ? String(pickedCase.vues || '').split(',').map((item) => item.trim()).filter(Boolean) : ['chat'],
    title: projet && projet.nom ? projet.nom : (pickedCase ? pickedCase.nom : 'chat')
  };
  if (projet) space.projet = projet;
  if (result.exit === 'code') space.agent = agentName(result, extra);
  return space;
}

function attach(result, extra) {
  const more = extra || {};
  const chosen = picked(result);
  const workspace = workspaceOf(result, more, chosen);
  const steps = opened();
  steps.push({ id: 'cas', title: 'Cas', detail: workspace.cas });
  steps.push({
    id: 'parametres',
    title: 'Paramètres',
    detail: workspace.vues.join(', ')
  });
  return {
    ...result,
    case: chosen ? chosen.id : 'chat',
    task: taskOf(result, more),
    agent: agentName(result, more),
    workspace,
    run: {
      case: chosen ? chosen.id : 'chat',
      workspace,
      steps: steps.map((step) => ({ ...step, state: 'done' }))
    }
  };
}

module.exports = { attach, picked };
