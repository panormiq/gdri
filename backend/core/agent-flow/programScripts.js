/**
 * Catalogue déclaratif du créateur de programme.
 * Un script décrit une conversation et des opérations autorisées ; ce n'est
 * jamais du JavaScript exécutable.
 */

const STEP_TYPES = Object.freeze([
  'question',
  'classification',
  'condition',
  'operation',
  'callScript',
  'approval',
  'summary'
]);

const OPERATION_TYPES = Object.freeze([
  'createNode',
  'updateNode',
  'deleteNode',
  'moveNode',
  'createChildren',
  'connectNodes',
  'setTechnology',
  'setContract',
  'recordDecision',
  'proposeFileTree',
  'prepareGenerationPrompt'
]);

const SCRIPTS = Object.freeze([
  {
    id: 'program.create',
    version: 1,
    kind: 'main',
    status: 'published',
    label: 'Créer un programme',
    description: 'Transforme une idée en blueprint validé, sans produire de code.',
    routing: {
      keywords: ['créer programme', 'créer application', 'nouveau projet', 'faire logiciel'],
      examples: [
        'Je veux créer une application de gestion',
        'Aide-moi à concevoir un nouveau programme'
      ]
    },
    requiredContext: [],
    parameters: {
      purpose: { type: 'string', required: false },
      users: { type: 'array', required: false }
    },
    steps: [
      { id: 'purpose', type: 'question', field: 'purpose', prompt: 'Que doit faire le programme ?' },
      { id: 'users', type: 'question', field: 'users', prompt: 'Qui utilisera ce programme ?' },
      { id: 'surfaces', type: 'callScript', scriptId: 'program.surfaces.define' },
      { id: 'architecture', type: 'callScript', scriptId: 'architecture.design' },
      { id: 'review', type: 'approval', prompt: 'Valider le premier blueprint ?' },
      { id: 'summary', type: 'summary' }
    ],
    outputContract: { kind: 'program-blueprint', status: 'reviewed' }
  },
  {
    id: 'program.surfaces.define',
    version: 1,
    kind: 'mini',
    status: 'published',
    label: 'Définir les surfaces',
    description: 'Identifie les surfaces nécessaires puis propose leur création.',
    routing: {
      keywords: ['surface', 'frontend', 'backend', 'backoffice', 'mobile', 'bureau', 'desktop'],
      examples: ['Il faut un frontend et un backend', 'Ajoute une application mobile']
    },
    requiredContext: ['blueprintId'],
    parameters: {
      surfaceKinds: { type: 'array', required: false }
    },
    steps: [
      { id: 'classify', type: 'classification', target: 'surfaceKinds' },
      { id: 'missing', type: 'question', field: 'surfaceKinds', prompt: 'Quelles surfaces faut-il prévoir ?' },
      { id: 'propose', type: 'operation', operation: 'createChildren', nodeType: 'surface' },
      { id: 'approve', type: 'approval' }
    ],
    outputContract: { nodeType: 'surface' }
  },
  {
    id: 'surface.add',
    version: 1,
    kind: 'mini',
    status: 'published',
    label: 'Ajouter une surface',
    description: 'Ajoute une surface précise au blueprint.',
    routing: {
      keywords: ['ajoute frontend', 'ajoute backend', 'ajoute backoffice', 'ajoute mobile', 'ajoute desktop'],
      examples: ['Ajoute un backend', 'Je veux aussi une application de bureau']
    },
    requiredContext: ['blueprintId'],
    parameters: {
      surfaceKind: { type: 'string', required: true },
      purpose: { type: 'string', required: false }
    },
    steps: [
      { id: 'purpose', type: 'question', field: 'purpose', prompt: 'Quel est le rôle de cette surface ?' },
      { id: 'create', type: 'operation', operation: 'createNode', nodeType: 'surface' },
      { id: 'approve', type: 'approval' }
    ],
    outputContract: { nodeType: 'surface' }
  },
  {
    id: 'technology.choose',
    version: 1,
    kind: 'mini',
    status: 'published',
    label: 'Choisir une technologie',
    description: 'Compare des technologies compatibles et enregistre la décision.',
    routing: {
      keywords: ['technologie', 'stack', 'framework', 'langage', 'react', 'vue', 'node', 'php'],
      examples: ['Quelle technologie choisir ?', 'Utilise React pour le frontend']
    },
    requiredContext: ['blueprintId'],
    parameters: {
      targetNodeId: { type: 'string', required: false },
      technology: { type: 'string', required: false }
    },
    steps: [
      { id: 'target', type: 'question', field: 'targetNodeId', prompt: 'Pour quelle partie du programme ?' },
      { id: 'compare', type: 'classification', target: 'technology' },
      { id: 'set', type: 'operation', operation: 'setTechnology' },
      { id: 'decision', type: 'operation', operation: 'recordDecision' },
      { id: 'approve', type: 'approval' }
    ],
    outputContract: { decisionType: 'technology' }
  },
  {
    id: 'architecture.design',
    version: 1,
    kind: 'main',
    status: 'published',
    label: 'Définir l’architecture',
    description: 'Découpe une surface ou un programme en modules responsables.',
    routing: {
      keywords: ['architecture', 'module', 'découper', 'structure projet', 'organisation projet'],
      examples: ['Propose une architecture', 'Découpe le backend en modules']
    },
    requiredContext: ['blueprintId'],
    parameters: {
      targetNodeId: { type: 'string', required: false }
    },
    steps: [
      { id: 'target', type: 'question', field: 'targetNodeId', prompt: 'Quelle partie faut-il architecturer ?' },
      { id: 'modules', type: 'operation', operation: 'createChildren', nodeType: 'module' },
      { id: 'contracts', type: 'operation', operation: 'setContract' },
      { id: 'approve', type: 'approval' }
    ],
    outputContract: { nodeType: 'module' }
  },
  {
    id: 'communication.define',
    version: 1,
    kind: 'mini',
    status: 'published',
    label: 'Définir une communication',
    description: 'Relie deux blocs avec un contrat de communication typé.',
    routing: {
      keywords: ['api', 'communique', 'communication', 'liaison', 'http', 'événement', 'ipc'],
      examples: ['Relie le frontend au backend', 'Crée le contrat de cette API']
    },
    requiredContext: ['blueprintId'],
    parameters: {
      fromNodeId: { type: 'string', required: false },
      toNodeId: { type: 'string', required: false },
      communicationKind: { type: 'string', required: false }
    },
    steps: [
      { id: 'source', type: 'question', field: 'fromNodeId', prompt: 'Quel bloc émet la communication ?' },
      { id: 'target', type: 'question', field: 'toNodeId', prompt: 'Quel bloc la reçoit ?' },
      { id: 'connect', type: 'operation', operation: 'connectNodes' },
      { id: 'contract', type: 'operation', operation: 'setContract' },
      { id: 'approve', type: 'approval' }
    ],
    outputContract: { kind: 'communication-contract' }
  },
  {
    id: 'files.design',
    version: 1,
    kind: 'main',
    status: 'published',
    label: 'Préparer les fichiers',
    description: 'Propose une arborescence et les responsabilités des fichiers.',
    routing: {
      keywords: ['fichier', 'dossier', 'arborescence', 'fonction', 'composant'],
      examples: ['Crée la liste des fichiers', 'Détaille les fonctions du module']
    },
    requiredContext: ['blueprintId'],
    parameters: {
      targetNodeId: { type: 'string', required: false }
    },
    steps: [
      { id: 'tree', type: 'operation', operation: 'proposeFileTree' },
      { id: 'approve', type: 'approval' },
      { id: 'prompts', type: 'operation', operation: 'prepareGenerationPrompt' }
    ],
    outputContract: { nodeType: 'file' }
  }
]);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function listProgramScripts() {
  return SCRIPTS.map(clone);
}

function getProgramScript(scriptId) {
  const id = String(scriptId || '').trim();
  const found = SCRIPTS.find((script) => script.id === id);
  return found ? clone(found) : null;
}

function validateProgramScript(candidate, options = {}) {
  const script = candidate && typeof candidate === 'object' ? candidate : {};
  const errors = [];
  const id = String(script.id || '').trim();
  if (!/^[a-z][a-z0-9.-]{2,80}$/.test(id)) errors.push('id invalide');
  if (!['main', 'mini'].includes(script.kind)) errors.push('kind invalide');
  const steps = Array.isArray(script.steps) ? script.steps : [];
  if (!steps.length || steps.length > 20) errors.push('steps doit contenir entre 1 et 20 étapes');
  const knownScripts = new Set((options.knownScripts || SCRIPTS).map((item) => item.id));
  steps.forEach((step, index) => {
    if (!step || typeof step !== 'object') {
      errors.push(`steps[${index}] invalide`);
      return;
    }
    if (!STEP_TYPES.includes(step.type)) errors.push(`steps[${index}].type interdit`);
    if (step.type === 'operation' && !OPERATION_TYPES.includes(step.operation)) {
      errors.push(`steps[${index}].operation interdite`);
    }
    if (step.type === 'callScript' && !knownScripts.has(String(step.scriptId || ''))) {
      errors.push(`steps[${index}].scriptId inconnu`);
    }
  });
  return { valid: errors.length === 0, errors };
}

module.exports = {
  STEP_TYPES,
  OPERATION_TYPES,
  listProgramScripts,
  getProgramScript,
  validateProgramScript
};
