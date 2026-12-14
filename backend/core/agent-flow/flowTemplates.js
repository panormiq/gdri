/**
 * FICHIER : backend/core/agent-flow/flowTemplates.js
 * RÔLE : Templates agents — Action écrit des champs ; IA exécute un prompt s’il y en a un.
 *        Les listes (intentions, etc.) sont des collections, pas une détection IA dédiée.
 */

const COMPOSE_PROMPT = 'À partir du message et de la liste fournie (RAG), choisis EXACTEMENT un identifiant de la liste pour le champ "intention". Le résumé va dans "resume", pas dans "intention". Si aucune entrée ne convient, utilise "generic".\n\nSujet : {{subject}}\nTexte :\n{{text}}\n\nListe :\n{{intentions}}';

function composePromptConfig() {
  return {
    actionId: 'ia.compose',
    operation: 'ia.compose',
    writeMode: 'merge',
    preset: 'ia',
    activeZone: 'prompt',
    variables: [
      { key: 'prompt', label: 'Prompt', type: 'textarea', required: true, description: 'Instruction envoyée au modèle' },
      { key: 'context', label: 'Contexte', type: 'textarea', description: 'Cadre métier, ton, règles' },
      { key: 'rag', label: 'RAG', type: 'textarea', description: 'Collection / extraits à injecter' }
    ],
    values: {
      prompt: COMPOSE_PROMPT,
      context: '',
      rag: ''
    },
    prompt: COMPOSE_PROMPT
  };
}

function listCollectionConfig(presetId, name) {
  return {
    provider: 'json',
    presetId: presetId || 'mail',
    collectionId: '',
    collectionNamespace: '',
    modelName: name || 'Liste',
    modelFields: [],
    modelRows: [],
    payload: ''
  };
}

function iaRunConfig(mapping) {
  return {
    source: 'mapped',
    writeMode: 'merge',
    prompt: '',
    mapping: mapping || {
      prompt: 'champs.prompt',
      context: 'champs.context',
      rag: 'liste_intentions.items'
    },
    literals: {}
  };
}

function mailAgentTemplate(entrepriseId) {
  const triggerId = 'node-trigger';
  const dataId = 'node-data';
  const listId = 'node-intentions';
  const analyseId = 'node-analyse';
  const iaId = 'node-ia';
  const routeId = 'node-route';
  const outId = 'node-output';
  return {
    name: 'Agent Mail',
    description: 'Mail → données → collection → prompt → IA → routage → envoi',
    enabled: true,
    templateId: 'agent-mail',
    trigger: { brickId: 'trigger', config: { mode: 'button' } },
    steps: [
      { id: dataId, brickId: 'data', operation: 'data.read', config: { provider: 'mail', instanceId: '', accountRef: '' } },
      {
        id: listId,
        brickId: 'data',
        operation: 'data.read',
        config: listCollectionConfig('mail', 'Intention mail')
      },
      {
        id: analyseId,
        brickId: 'action',
        operation: 'action.run',
        config: composePromptConfig()
      },
      {
        id: iaId,
        brickId: 'ia',
        operation: 'ia.run',
        config: iaRunConfig()
      },
      {
        id: routeId,
        brickId: 'action',
        operation: 'action.run',
        config: { operation: 'route-intention' }
      },
      {
        id: outId,
        brickId: 'output',
        operation: 'output.emit',
        config: {
          provider: 'mail',
          connectorId: 'mail-out',
          instanceId: '',
          accountRef: '',
          to: '',
          subject: '{{subject}}',
          body: '{{body}}',
          usePreviousRoute: true
        }
      }
    ],
    canvas: {
      nodes: [
        {
          id: triggerId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Déclencher',
          slug: 'declencher',
          config: { mode: 'button' },
          x: 80,
          y: 60,
          nextId: dataId,
          nextIds: [dataId, listId]
        },
        {
          id: dataId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Entrées mail',
          slug: 'donnees_mail',
          config: { provider: 'mail', instanceId: '', kinds: ['email'], accountRef: '' },
          x: 40,
          y: 200,
          nextId: analyseId
        },
        {
          id: listId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Liste intentions',
          slug: 'liste_intentions',
          config: listCollectionConfig('mail', 'Intention mail'),
          x: 280,
          y: 200,
          nextId: analyseId
        },
        {
          id: analyseId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Champs',
          slug: 'champs',
          config: composePromptConfig(),
          x: 80,
          y: 420,
          nextId: iaId
        },
        {
          id: iaId,
          brickId: 'ia',
          kind: 'action',
          operation: 'ia.run',
          name: 'Exécuter l’IA',
          slug: 'ia',
          config: iaRunConfig(),
          x: 80,
          y: 540,
          nextId: routeId
        },
        {
          id: routeId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Routage',
          slug: 'routage',
          config: { operation: 'route-intention' },
          x: 80,
          y: 660,
          nextId: outId
        },
        {
          id: outId,
          brickId: 'output',
          kind: 'action',
          operation: 'output.emit',
          name: 'Envoi mail',
          slug: 'envoi_mail',
          config: {
            provider: 'mail',
            connectorId: 'mail-out',
            instanceId: '',
            accountRef: '',
            to: '',
            subject: '{{subject}}',
            body: '{{body}}',
            usePreviousRoute: true,
            mapping: {
              to: 'donnees_mail.from',
              subject: 'donnees_mail.subject',
              body: 'ia.response'
            },
            literals: {}
          },
          x: 80,
          y: 780,
          nextId: null
        }
      ]
    },
    entrepriseId
  };
}

function facebookAgentTemplate(entrepriseId) {
  const triggerId = 'node-trigger';
  const dataId = 'node-data';
  const listId = 'node-intentions';
  const analyseId = 'node-analyse';
  const iaId = 'node-ia';
  const routeId = 'node-route';
  return {
    name: 'Agent Facebook',
    description: 'Webhook Facebook → données → collection → prompt → IA → routage. Lancer manuel = dernier post.',
    enabled: true,
    templateId: 'agent-facebook',
    trigger: { brickId: 'trigger', config: { mode: 'webhook', webhookInstanceId: '' } },
    steps: [
      {
        id: dataId,
        brickId: 'data',
        operation: 'data.read',
        config: {
          provider: 'facebook',
          instanceId: '',
          kinds: ['posts'],
          pageId: '',
          ingestModes: ['poll'],
          resources: ['posts'],
          limit: 25,
          lookbackHours: 168
        }
      },
      {
        id: listId,
        brickId: 'data',
        operation: 'data.read',
        config: listCollectionConfig('reseaux-sociaux', 'Intention réseaux sociaux')
      },
      {
        id: analyseId,
        brickId: 'action',
        operation: 'action.run',
        config: composePromptConfig()
      },
      {
        id: iaId,
        brickId: 'ia',
        operation: 'ia.run',
        config: iaRunConfig()
      },
      {
        id: routeId,
        brickId: 'action',
        operation: 'action.run',
        config: { operation: 'route-intention' }
      }
    ],
    canvas: {
      nodes: [
        {
          id: triggerId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Déclencher',
          slug: 'declencher',
          config: { mode: 'webhook', webhookInstanceId: '' },
          x: 80,
          y: 60,
          nextId: dataId,
          nextIds: [dataId, listId]
        },
        {
          id: dataId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Entrées Facebook',
          slug: 'donnees_facebook',
          config: {
            provider: 'facebook',
            instanceId: '',
            kinds: ['posts'],
            pageId: '',
            ingestModes: ['poll'],
            resources: ['posts'],
            limit: 25,
            lookbackHours: 168
          },
          x: 40,
          y: 200,
          nextId: analyseId
        },
        {
          id: listId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Liste intentions',
          slug: 'liste_intentions',
          config: listCollectionConfig('reseaux-sociaux', 'Intention réseaux sociaux'),
          x: 280,
          y: 200,
          nextId: analyseId
        },
        {
          id: analyseId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Champs',
          slug: 'champs',
          config: composePromptConfig(),
          x: 80,
          y: 420,
          nextId: iaId
        },
        {
          id: iaId,
          brickId: 'ia',
          kind: 'action',
          operation: 'ia.run',
          name: 'Exécuter l’IA',
          slug: 'ia',
          config: iaRunConfig(),
          x: 80,
          y: 540,
          nextId: routeId
        },
        {
          id: routeId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Routage',
          slug: 'routage',
          config: { operation: 'route-intention' },
          x: 80,
          y: 660,
          nextId: null
        }
      ]
    },
    entrepriseId
  };
}

function assistedDocAgentTemplate(entrepriseId) {
  const triggerId = 'node-trigger';
  const listId = 'node-intentions';
  const analyseId = 'node-analyse';
  const iaId = 'node-ia';
  const reviewId = 'node-validation';
  const routeId = 'node-route';
  return {
    name: 'Agent avec validation',
    description: 'Manuel → collection → prompt → IA → validation humaine → routage',
    enabled: true,
    templateId: 'agent-assisted-doc',
    trigger: { brickId: 'trigger', config: { mode: 'button' } },
    steps: [
      {
        id: listId,
        brickId: 'data',
        operation: 'data.read',
        config: listCollectionConfig('mail', 'Intention mail')
      },
      {
        id: analyseId,
        brickId: 'action',
        operation: 'action.run',
        config: composePromptConfig()
      },
      {
        id: iaId,
        brickId: 'ia',
        operation: 'ia.run',
        config: iaRunConfig()
      },
      {
        id: reviewId,
        brickId: 'validation',
        operation: 'validation.pause',
        config: {
          title: 'Revue avant routage',
          instructions: 'Vérifiez puis validez.',
          templateNamespace: ''
        }
      },
      {
        id: routeId,
        brickId: 'action',
        operation: 'action.run',
        config: { operation: 'route-intention' }
      }
    ],
    canvas: {
      nodes: [
        {
          id: triggerId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Déclencher',
          slug: 'declencher',
          config: { mode: 'button' },
          x: 80,
          y: 60,
          nextId: listId
        },
        {
          id: listId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Liste intentions',
          slug: 'liste_intentions',
          config: listCollectionConfig('mail', 'Intention mail'),
          x: 80,
          y: 180,
          nextId: analyseId
        },
        {
          id: analyseId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Champs',
          slug: 'champs',
          config: composePromptConfig(),
          x: 80,
          y: 300,
          nextId: iaId
        },
        {
          id: iaId,
          brickId: 'ia',
          kind: 'action',
          operation: 'ia.run',
          name: 'Exécuter l’IA',
          slug: 'ia',
          config: iaRunConfig(),
          x: 80,
          y: 420,
          nextId: reviewId
        },
        {
          id: reviewId,
          brickId: 'validation',
          kind: 'action',
          operation: 'validation.pause',
          name: 'Validation',
          slug: 'validation',
          config: {
            title: 'Revue avant routage',
            instructions: 'Vérifiez puis validez.',
            templateNamespace: ''
          },
          x: 80,
          y: 540,
          nextId: routeId
        },
        {
          id: routeId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Routage',
          slug: 'routage',
          config: { operation: 'route-intention' },
          x: 80,
          y: 660,
          nextId: null
        }
      ]
    },
    entrepriseId
  };
}

function invoiceMailAgentTemplate(entrepriseId) {
  const triggerId = 'node-trigger';
  const dataId = 'node-data';
  const ifFromId = 'node-if-from';
  const ifSubjectId = 'node-if-subject';
  const saveId = 'node-save';
  const reviewId = 'node-validation';
  const delId = 'node-delete';
  return {
    name: 'Agent factures mail',
    description: 'Mail → filtres → PJ → validation → suppression IMAP si validé',
    enabled: true,
    templateId: 'agent-mail-invoices',
    trigger: { brickId: 'trigger', config: { mode: 'button' } },
    agentContext: 'Traite les factures reçues par mail avec validation humaine.',
    steps: [],
    canvas: {
      nodes: [
        {
          id: triggerId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Déclencher',
          slug: 'declencher',
          config: { mode: 'button' },
          x: 80,
          y: 40,
          nextId: dataId
        },
        {
          id: dataId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Entrées mail',
          slug: 'donnees_mail',
          config: { provider: 'mail' },
          x: 80,
          y: 140,
          nextId: ifFromId
        },
        {
          id: ifFromId,
          brickId: 'condition',
          kind: 'action',
          operation: 'condition.if',
          name: 'Si expéditeur',
          slug: 'si_expediteur',
          config: { mode: 'if', field: 'from', op: 'contains', value: 'games workshop' },
          x: 80,
          y: 240,
          nextId: ifSubjectId,
          nextFalseId: null
        },
        {
          id: ifSubjectId,
          brickId: 'condition',
          kind: 'action',
          operation: 'condition.if',
          name: 'Si sujet invoice',
          slug: 'si_sujet_invoice',
          config: { mode: 'if', field: 'subject', op: 'contains', value: 'invoice' },
          x: 80,
          y: 340,
          nextId: saveId,
          nextFalseId: null
        },
        {
          id: saveId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Sauver PJ',
          slug: 'sauver_pj',
          config: { kind: 'function', actionId: 'mail.save-attachments', operation: 'mail.save-attachments', subfolder: 'factures' },
          x: 80,
          y: 440,
          nextId: reviewId
        },
        {
          id: reviewId,
          brickId: 'validation',
          kind: 'action',
          operation: 'validation.pause',
          name: 'Validation facture',
          slug: 'validation_facture',
          config: {
            title: 'Revue facture',
            instructions: 'Vérifiez la facture puis validez ou rejetez.',
            templateNamespace: 'agent:review:invoice'
          },
          x: 80,
          y: 540,
          nextId: delId
        },
        {
          id: delId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Supprimer mail',
          config: { kind: 'function', actionId: 'mail.delete', operation: 'mail.delete', onlyOnApprove: true },
          x: 80,
          y: 640,
          nextId: null
        }
      ]
    },
    entrepriseId
  };
}

const DESIGN_CHROME_PROMPT = 'Tu produis le CADRE d’une page web (header, nav, main, footer). Pas de contenu métier.\n'
  + 'Marque : {{brand}}\nLogo : {{logoUrl}}\n'
  + 'Palette : principal {{primary}}, secondaire {{secondary}}, accent {{accent}}, fond {{background}}, surface {{surface}}, texte {{text}}, secondaire {{muted}}, bordure {{border}}\n'
  + 'Typo : texte {{fontFamily}}, titres {{headingFont}}, H1 {{titleSize}}, H2 {{subtitleSize}}, corps {{bodySize}}, interligne {{lineHeight}}\n'
  + 'Boutons : coins {{buttonRadius}}, taille {{buttonPadding}}. Champs : coins {{fieldRadius}}, fond {{fieldBg}}.\n'
  + 'Mise en page : cartes {{cardRadius}}, espacement {{spacing}}, largeur {{contentWidth}}, ombre {{shadow}}.\n'
  + 'Zones : {{zones}}\nTon : {{tone}}\n'
  + 'JSON uniquement : { "html": "...", "css": "..." }. html = structure avec les zones ; css = feuilles de style. Placeholders {{zone}} dans le HTML. Utilise des variables CSS --viz-primary, --viz-font, --viz-radius-btn, etc.';

function hookListConfig() {
  return {
    provider: 'json',
    presetId: 'hook',
    hookScope: 'app',
    collectionId: '',
    collectionNamespace: 'atelier-hook',
    modelName: 'Hook app',
    modelFields: [
      { key: 'surface', label: 'Surface', type: 'text', required: true },
      { key: 'label', label: 'Libellé', type: 'text', required: true },
      { key: 'scope', label: 'Famille', type: 'enum', required: true },
      { key: 'description', label: 'Description', type: 'textarea' }
    ]
  };
}

function hookVizConfig() {
  return {
    vizRole: 'choose',
    valueField: 'liste_hooks.surface',
    labelField: 'liste_hooks.label',
    surface: '',
    collectionPreset: 'hook'
  };
}

function hookApplyConfig() {
  return {
    vizRole: 'apply',
    valueField: 'choix_hook.surface',
    labelField: 'choix_hook.label',
    surface: '',
    collectionPreset: 'hook'
  };
}

function hookOutputConfig() {
  return {
    provider: 'flow',
    connectorId: 'flow',
    exportName: 'hook',
    exportFields: ['hook.html', 'hook.css', 'hook.surface', 'hook.label'],
    mapping: {},
    literals: {}
  };
}

function designFieldsConfig() {
  return {
    actionId: 'ia.compose',
    operation: 'ia.compose',
    writeMode: 'merge',
    fieldsFrom: 'collection_design',
    activeZone: 'prompt',
    variables: [
      { key: 'prompt', label: 'Prompt chrome', type: 'textarea', required: true }
    ],
    values: {
      prompt: DESIGN_CHROME_PROMPT
    },
    prompt: DESIGN_CHROME_PROMPT
  };
}

function hookAgentTemplate(entrepriseId) {
  const runTriggerId = 'node-trigger';
  const inId = 'node-flow-in';
  const applyId = 'node-hook';
  const outId = 'node-output';
  const edTriggerId = 'ed-trigger';
  const edListId = 'ed-hook-list';
  const edChoiceId = 'ed-hook-choice';
  return {
    name: 'Hook',
    description: 'Où le flux s’affiche. Les paramètres des blocs se lisent et se surchargent via hook."nom visualisation".value.',
    enabled: true,
    templateId: 'agent-hook',
    official: true,
    importable: true,
    agentContext: 'Le canvas choisit où le flux s’affiche. Chaque visualisation est un hook : hook."nom visualisation".value lit et surcharge les paramètres des blocs.',
    trigger: { brickId: 'trigger', config: { mode: 'button' } },
    steps: [
      { id: inId, brickId: 'data', operation: 'data.read', config: { provider: 'flow', importName: 'parent' } },
      { id: applyId, brickId: 'visualization', operation: 'visualization.run', config: hookApplyConfig() },
      { id: outId, brickId: 'output', operation: 'output.emit', config: hookOutputConfig() }
    ],
    canvas: {
      nodes: [
        {
          id: edTriggerId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Sélection de bloc',
          slug: 'declencher_editeur',
          lane: 'execution',
          config: { mode: 'block', blockOnSelect: true, blockOnImport: false },
          x: 80,
          y: 60,
          nextId: edListId,
          nextIds: [edListId]
        },
        {
          id: edListId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Liste hooks app',
          slug: 'liste_hooks',
          lane: 'execution',
          config: hookListConfig(),
          x: 80,
          y: 200,
          nextId: edChoiceId,
          nextIds: [edChoiceId]
        },
        {
          id: edChoiceId,
          brickId: 'visualization',
          kind: 'action',
          operation: 'visualization.run',
          name: 'Choix du hook d’exécution',
          slug: 'choix_hook',
          lane: 'execution',
          config: hookVizConfig(),
          x: 80,
          y: 340,
          nextId: null,
          nextIds: []
        },
        {
          id: runTriggerId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Déclencher',
          slug: 'declencher',
          lane: 'execution',
          config: { mode: 'button' },
          x: 420,
          y: 60,
          nextId: inId,
          nextIds: [inId]
        },
        {
          id: inId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Entrées flux',
          slug: 'flux_parent',
          lane: 'execution',
          config: { provider: 'flow', importName: 'parent' },
          x: 420,
          y: 200,
          nextId: applyId,
          nextIds: [applyId]
        },
        {
          id: applyId,
          brickId: 'visualization',
          kind: 'action',
          operation: 'visualization.run',
          name: 'Appliquer le hook app',
          slug: 'hook',
          lane: 'execution',
          config: hookApplyConfig(),
          x: 420,
          y: 340,
          nextId: outId,
          nextIds: [outId]
        },
        {
          id: outId,
          brickId: 'output',
          kind: 'action',
          operation: 'output.emit',
          name: 'Sortie flux',
          slug: 'sortie_hook',
          lane: 'execution',
          config: hookOutputConfig(),
          x: 420,
          y: 480,
          nextId: null,
          nextIds: []
        }
      ]
    },
    entrepriseId
  };
}

function insertableHookConfig() {
  return {
    insertable: true,
    subTemplateId: 'agent-hook',
    subFlowId: '',
    paletteId: 'hook',
    exportName: 'hook',
    actionId: 'ia.compose',
    operation: 'ia.compose'
  };
}

function designPageWebAgentTemplate(entrepriseId) {
  const triggerId = 'node-trigger';
  const dataId = 'node-collection';
  const fieldsId = 'node-fields';
  const iaId = 'node-ia';
  const hookId = 'node-hook';
  const outId = 'node-output';
  return {
    name: 'Design page web',
    description: 'Agent GDRI : charte du site (palette, typo, boutons, champs). Importable comme sous-agent. Aucun champ métier.',
    enabled: true,
    templateId: 'agent-design-page-web',
    official: true,
    importable: true,
    agentContext: 'Tâche dirigée : cadre d’une page web (tokens + zones), jamais le métier du flux hôte.',
    trigger: { brickId: 'trigger', config: { mode: 'button' } },
    steps: [
      {
        id: dataId,
        brickId: 'data',
        operation: 'data.read',
        config: {
          provider: 'json',
          presetId: '',
          schemaSlug: 'design',
          collectionId: '',
          collectionNamespace: 'atelier-schemas',
          modelName: 'Collection design'
        }
      },
      { id: fieldsId, brickId: 'action', operation: 'action.run', config: designFieldsConfig() },
      { id: iaId, brickId: 'ia', operation: 'ia.run', config: iaRunConfig({
        prompt: 'champs.prompt',
        context: 'champs.tone',
        rag: 'collection_design.items'
      }) },
      { id: hookId, brickId: 'action', operation: 'action.run', config: insertableHookConfig() },
      {
        id: outId,
        brickId: 'output',
        operation: 'output.emit',
        config: {
          provider: 'flow',
          connectorId: 'flow',
          exportName: 'chrome',
          exportFields: ['ia.html', 'ia.css', 'hook.surface', 'hook.label'],
          mapping: {},
          literals: {}
        }
      }
    ],
    canvas: {
      nodes: [
        {
          id: triggerId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Déclencher',
          slug: 'declencher',
          config: { mode: 'button' },
          x: 80,
          y: 60,
          nextId: dataId,
          nextIds: [dataId]
        },
        {
          id: dataId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Collection design',
          slug: 'collection_design',
          config: {
            provider: 'json',
            schemaSlug: 'design',
            collectionId: '',
            collectionNamespace: 'atelier-schemas',
            modelName: 'Collection design'
          },
          x: 80,
          y: 200,
          nextId: fieldsId,
          nextIds: [fieldsId]
        },
        {
          id: fieldsId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Champs design',
          slug: 'champs',
          config: designFieldsConfig(),
          x: 80,
          y: 340,
          nextId: iaId,
          nextIds: [iaId]
        },
        {
          id: iaId,
          brickId: 'ia',
          kind: 'action',
          operation: 'ia.run',
          name: 'IA chrome',
          slug: 'ia',
          config: iaRunConfig({
            prompt: 'champs.prompt',
            context: 'champs.tone',
            rag: 'collection_design.items'
          }),
          x: 80,
          y: 480,
          nextId: hookId,
          nextIds: [hookId]
        },
        {
          id: hookId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Hook',
          slug: 'hook',
          config: insertableHookConfig(),
          x: 80,
          y: 620,
          nextId: outId,
          nextIds: [outId]
        },
        {
          id: outId,
          brickId: 'output',
          kind: 'action',
          operation: 'output.emit',
          name: 'Sauvegarde',
          slug: 'sortie_chrome',
          config: {
            provider: 'flow',
            connectorId: 'flow',
            exportName: 'chrome',
            exportFields: ['ia.html', 'ia.css', 'hook.surface', 'hook.label'],
            mapping: {},
            literals: {}
          },
          x: 80,
          y: 900,
          nextId: null,
          nextIds: []
        }
      ]
    },
    entrepriseId
  };
}

const { appCrudAgentTemplate } = require('./appCrudTemplate');

const { vizConceptionFlow, FLOW_TEMPLATE_ID: VIZ_CONCEPTION_ID } = require('./vizConception');

const TEMPLATES = {
  'agent-mail': mailAgentTemplate,
  'agent-facebook': facebookAgentTemplate,
  'agent-assisted-doc': assistedDocAgentTemplate,
  'agent-mail-invoices': invoiceMailAgentTemplate,
  'agent-hook': hookAgentTemplate,
  'agent-design-page-web': designPageWebAgentTemplate,
  'agent-app-crud': appCrudAgentTemplate,
  [VIZ_CONCEPTION_ID]: vizConceptionFlow
};

const TEMPLATE_CATALOG = [
  { id: 'agent-mail', name: 'Agent Mail', description: 'Mail → collection → prompt → IA → routage → envoi' },
  { id: 'agent-facebook', name: 'Agent Facebook', description: 'Facebook → collection → prompt → IA → routage' },
  { id: 'agent-assisted-doc', name: 'Agent avec validation', description: 'Collection → prompt → IA → validation → routage' },
  {
    id: 'agent-mail-invoices',
    name: 'Agent factures mail',
    description: 'Mail → conditions → PJ → validation → suppression IMAP'
  },
  {
    id: 'agent-hook',
    name: 'Hook',
    description: 'Où le flux s’affiche. Paramètres des blocs : hook."nom visualisation".value.',
    official: true,
    importable: true
  },
  {
    id: 'agent-design-page-web',
    name: 'Design page web',
    description: 'Agent GDRI : charte du site (palette, typo, boutons, champs). Importable comme sous-agent.',
    official: true,
    importable: true
  },
  {
    id: 'agent-app-crud',
    name: 'CRUD · collection',
    description: 'Projet CRUD : accueil (onglets), fiche, création. Boutons Créer, Sauver, Supprimer.'
  }
];

function isSystemTemplateId(templateId) {
  const id = String(templateId || '').trim();
  if (!id) return false;
  return TEMPLATE_CATALOG.some((t) => t.id === id && t.official === true);
}

function isSystemAgentFlow(flow) {
  if (!flow) return false;
  if (flow.official === true) return true;
  return isSystemTemplateId(flow.templateId);
}

/** Agents du projet : ils vivent dans Projets → Agent, pas dans Agents IA. */
function isPoolAgentFlow(flow) {
  return String((flow && flow.templateId) || '').trim().indexOf('pool:') === 0;
}

const HOOK_LEGACY_CONFIG_SLUGS = {
  declencher_config: 1,
  quoi_afficher: 1,
  param_onglet: 1,
  param_menu: 1,
  viz_onglet: 1,
  viz_menu: 1,
  declencher_import: 1,
  liste_hooks_param: 1,
  choix_parametre: 1,
  sortie_parametre: 1
};

function pruneDroppedHookTargets(nodes, drop) {
  (nodes || []).forEach((n) => {
    if (!n) return;
    n.nextIds = (n.nextIds || []).filter((id) => !drop[id]);
    if (Array.isArray(n.nextFalseIds)) {
      n.nextFalseIds = n.nextFalseIds.filter((id) => !drop[id]);
    }
    if (n.nextId && drop[n.nextId]) n.nextId = (n.nextIds && n.nextIds[0]) || null;
  });
}

function ensureHookParametreCanvas(flow) {
  if (!flow || String(flow.templateId || '') !== 'agent-hook') return false;
  if (!flow.canvas || !Array.isArray(flow.canvas.nodes)) return false;
  const drop = {};
  flow.canvas.nodes.forEach((n) => {
    const slug = String((n && n.slug) || '').toLowerCase();
    const lane = String((n && n.lane) || '').toLowerCase();
    if (HOOK_LEGACY_CONFIG_SLUGS[slug] || lane === 'parametre' || lane === 'configurator') {
      drop[n.id] = true;
    }
  });
  if (!Object.keys(drop).length) return false;
  flow.canvas.nodes = flow.canvas.nodes.filter((n) => n && !drop[n.id]);
  pruneDroppedHookTargets(flow.canvas.nodes, drop);
  return true;
}

function hookOfHookSurfaceFromFlow(flow) {
  const bag = flow && flow.exports && flow.exports.hook && flow.exports.hook.parametre;
  const s = bag && typeof bag === 'object' ? String(bag.surface || '').trim() : '';
  return s && s !== 'palette' ? s : '';
}

function hookEditorMetaFromFlow(flow) {
  const self = hookOfHookSurfaceFromFlow(flow);
  if (self) {
    return {
      surface: self,
      surfaces: [self],
      name: (flow && flow.name) || 'Hook',
      vizRole: 'choose',
      schemaSlug: '',
      collectionPreset: ''
    };
  }
  const editor = { panel: 1, config: 1, tab: 1, menu: 1, modal: 1 };
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const configs = nodes.filter((n) => {
    if (!n || n.brickId !== 'visualization') return false;
    const lane = String(n.lane || '').toLowerCase();
    if (lane === 'parametre') return false;
    const surface = String((n.config && n.config.surface) || '').trim();
    if (!surface || surface === 'palette' || !editor[surface]) return false;
    const role = String((n.config && n.config.vizRole) || '').toLowerCase();
    return role === 'choose' || lane === 'configurator';
  });
  if (!configs.length) return null;
  const first = configs[0];
  const surfaces = [];
  configs.forEach((n) => {
    const s = String((n.config && n.config.surface) || '').trim();
    if (s && surfaces.indexOf(s) < 0) surfaces.push(s);
  });
  return {
    surface: surfaces[0] || '',
    surfaces,
    name: first.name || 'Paramétrage',
    vizRole: 'choose',
    schemaSlug: String((first.config && (first.config.schemaSlug || first.config.collectionPreset)) || '').trim(),
    collectionPreset: String((first.config && first.config.collectionPreset) || '').trim()
  };
}

module.exports = {
  mailAgentTemplate,
  facebookAgentTemplate,
  assistedDocAgentTemplate,
  invoiceMailAgentTemplate,
  hookAgentTemplate,
  designPageWebAgentTemplate,
  appCrudAgentTemplate,
  vizConceptionFlow,
  TEMPLATES,
  TEMPLATE_CATALOG,
  isSystemTemplateId,
  isSystemAgentFlow,
  isPoolAgentFlow,
  hookEditorMetaFromFlow,
  hookOfHookSurfaceFromFlow,
  ensureHookParametreCanvas
};
