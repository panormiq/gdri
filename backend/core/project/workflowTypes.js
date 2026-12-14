/**
 * Types de workflow. Le premier est écrit, les autres sont des emplacements.
 * Fichier : backend/core/project/workflowTypes.js
 */

const WORKFLOW_TYPES = [
  { id: 'assistant', title: 'Evdakina', status: 'actif', entry: true },
  { id: 'site-web', title: 'Site web', status: 'actif' },
  { id: 'creation-programme', title: 'Création de programme', status: 'actif' },
  { id: 'construction-maison', title: 'Construction de maison', status: 'todo' },
  { id: 'creation-image', title: 'Création d\'image', status: 'todo' }
];

module.exports = { WORKFLOW_TYPES };
