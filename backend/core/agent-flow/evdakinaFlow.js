/**
 * Comportement d'Evdakina, décrit avec les blocs déjà là.
 * Message du chat → nouvelle question ou suite → collection Schémas → analyse → cas → paramètres → visualisation.
 * La sortie Stream de l'analyse se branche sur l'entrée Réflexion.
 * Fichier : backend/core/agent-flow/evdakinaFlow.js
 */

const { fields, SLUG, NAME } = require('./agentSchemas');

const PRODUCTION_TEMPLATE_ID = 'prompt-evdakina';

const ANALYSE_PROMPT = [
  'Lis le message du chat. Détecte le contenu, sans y répondre.',
  'Choisis exactement un cas de la collection Schémas. Le nom vient de la collection.',
  '',
  'Cas :',
  '{{#schemas}}{{nom}}',
  '{{/schemas}}',
  '',
  'Réponds par le nom du cas, puis une phrase de raison.',
  'S\'il n\'y a pas d\'outil pour la question, choisis le cas dont la vue est demande.',
  '',
  'Message :',
  '{{text}}'
].join('\n');

function analyseModel() {
  return {
    id: 'evdakina',
    templateId: PRODUCTION_TEMPLATE_ID,
    title: 'Analyse Evdakina',
    prompt: ANALYSE_PROMPT
  };
}

function productionTemplate() {
  const model = analyseModel();
  return {
    id: model.templateId,
    usage: 'ia',
    kind: 'prompt',
    title: model.title,
    description: 'Lit le message du chat et choisit un cas dans la collection Schémas.',
    channels: ['chat'],
    keywords: ['evdakina', 'cas', 'chat'],
    distinctive: ['evdakina'],
    fields: ['text'],
    pairsWith: '',
    model: { profile: 'fast', temperature: 0.05, maxTokens: 400 },
    values: {
      context: '',
      prompt: model.prompt,
      rag: ''
    },
    outputFormat: 'text',
    outputHint: 'nom du cas\nraison: une phrase'
  };
}

function parametresText() {
  return [
    'Les vues à afficher sont la colonne vues du cas retenu dans la collection Schémas.',
    '{{#schemas}}{{nom}} : {{vues}} — {{affiche}}',
    '{{/schemas}}'
  ].join('\n');
}

function schemasNode() {
  return {
    id: 'node-schemas',
    brickId: 'data',
    kind: 'action',
    operation: 'data.read',
    name: 'Schémas',
    slug: 'schemas',
    config: {
      provider: 'json',
      modelName: NAME,
      collectionNamespace: SLUG,
      collectionId: '',
      modelFields: fields(),
      modelRows: [],
      payload: ''
    },
    x: 80,
    y: 180,
    nextId: 'node-analyse',
    nextIds: ['node-analyse']
  };
}

function action(id, name, slug, prompt, x, y, nextId) {
  return {
    id,
    brickId: 'action',
    kind: 'action',
    operation: 'action.run',
    name,
    slug,
    config: {
      actionId: 'ia.compose',
      operation: 'ia.compose',
      writeMode: 'merge',
      preset: 'ia',
      activeZone: 'prompt',
      variables: [
        { key: 'prompt', label: 'Prompt', type: 'textarea', required: true },
        { key: 'context', label: 'Contexte', type: 'textarea' },
        { key: 'rag', label: 'RAG', type: 'textarea' }
      ],
      values: { prompt, context: '', rag: '' },
      prompt
    },
    x,
    y,
    nextId: nextId || null,
    nextIds: nextId ? [nextId] : []
  };
}

function analyseNode() {
  const model = analyseModel();
  return {
    id: 'node-analyse',
    brickId: 'ia',
    kind: 'action',
    operation: 'ia.run',
    name: 'Analyse',
    slug: 'analyse',
    config: {
      source: 'custom',
      writeMode: 'merge',
      analyseModel: model.id,
      templateSlug: model.templateId,
      prompt: model.prompt,
      mapping: {},
      literals: {}
    },
    x: 80,
    y: 340,
    nextId: 'node-cas',
    nextIds: ['node-cas'],
    nextPortIds: { stream: ['node-vue'] }
  };
}

function questionNode() {
  return {
    id: 'node-question',
    brickId: 'condition',
    kind: 'action',
    operation: 'condition.if',
    name: 'Question',
    slug: 'question',
    config: {
      mode: 'if',
      field: 'suite',
      op: 'eq',
      value: 'oui'
    },
    x: 80,
    y: 120,
    nextId: 'node-vue',
    nextIds: ['node-vue'],
    nextFalseId: 'node-schemas',
    nextFalseIds: ['node-schemas']
  };
}

function vueNode() {
  return {
    id: 'node-vue',
    brickId: 'visualization',
    kind: 'action',
    operation: 'visualization.run',
    name: 'Visualisation',
    slug: 'visualisation',
    lane: 'execution',
    config: {
      vizMode: 'projet',
      project: 'projet',
      displayType: 'parametrique',
      vue: '',
      affichageId: '',
      affichage: '',
      reflexion: '',
      mapping: {},
      literals: {}
    },
    x: 460,
    y: 340,
    nextId: null,
    nextIds: []
  };
}

function casNode() {
  return {
    id: 'node-cas',
    brickId: 'condition',
    kind: 'action',
    operation: 'condition.if',
    name: 'Cas',
    slug: 'cas',
    config: {
      mode: 'case',
      field: 'response',
      caseOp: 'eq',
      caseSource: 'collection',
      caseValueKey: 'nom',
      caseLabelKey: 'nom',
      collectionNamespace: SLUG,
      cases: []
    },
    x: 80,
    y: 380,
    nextId: null,
    nextIds: [],
    nextPortIds: {}
  };
}

function flowOf(agent) {
  return {
    name: agent.title,
    description: agent.role || '',
    templateId: 'pool:evdakina',
    enabled: true,
    agentContext: agent.role || '',
    trigger: { brickId: 'trigger', config: { mode: 'chat' } },
    triggers: [{ brickId: 'trigger', config: { mode: 'chat' } }],
    steps: [],
    canvas: {
      nodes: [
        {
          id: 'node-trigger',
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Message du chat',
          slug: 'message_chat',
          config: { mode: 'chat' },
          x: 80,
          y: 40,
          nextId: 'node-question',
          nextIds: ['node-question']
        },
        questionNode(),
        schemasNode(),
        analyseNode(),
        casNode(),
        action(
          'node-parametres',
          'Paramètres',
          'parametres',
          parametresText(),
          80,
          560,
          'node-vue'
        ),
        vueNode()
      ]
    }
  };
}

module.exports = { flowOf, analyseModel, productionTemplate };
