/**
 * Projet CRUD : 3 pages app (accueil onglets, fiche, création)
 * + boutons Créer / Sauver / Supprimer.
 */

const {
  collectionFieldsOf,
  proposeCreateActionConfig,
  proposeUpdateActionConfig,
  proposeCreateOutputConfig,
  proposeUpdateOutputConfig,
  proposeDeleteActionConfig,
  proposeDeleteOutputConfig
} = require('./collectionCreateChain');

function logoMarkDataUri(color, letter) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${color}"/><text x="32" y="42" text-anchor="middle" font-size="26" font-family="system-ui,sans-serif" fill="#fff">${letter}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function appChromeActionConfig() {
  return {
    actionId: 'ia.compose',
    operation: 'ia.compose',
    writeMode: 'merge',
    variables: [
      { key: 'title', label: 'Titre de la page', type: 'text', required: true },
      { key: 'item_name', label: 'Nom d’un élément', type: 'text' },
      { key: 'item_name_plural', label: 'Nom des éléments', type: 'text' },
      {
        key: 'logo',
        label: 'Logo',
        type: 'url',
        display: 'image',
        fill: 'choice',
        choice: {
          sourceSlug: 'logos',
          valueKey: 'url',
          labelKey: 'name',
          place: 'panel',
          expose: true
        }
      },
      { key: 'logoImport', label: 'Importer un logo (URL)', type: 'url' }
    ],
    values: {
      title: 'Mon app',
      item_name: 'élément',
      item_name_plural: 'Éléments',
      logo: '',
      logoImport: ''
    }
  };
}

function logosDataConfig() {
  return {
    provider: 'json',
    modelName: 'Logos',
    modelFields: [
      { key: 'name', label: 'Nom', type: 'text' },
      { key: 'url', label: 'URL', type: 'url', display: 'image' }
    ],
    modelRows: [
      { name: 'Bleu', url: logoMarkDataUri('#2563eb', 'A') },
      { name: 'Violet', url: logoMarkDataUri('#7c3aed', 'B') },
      { name: 'Vert', url: logoMarkDataUri('#0f766e', 'C') }
    ]
  };
}

function crudCollectionConfig() {
  return {
    provider: 'json',
    modelName: 'Éléments',
    modelFields: [
      { key: 'name', label: 'Titre', type: 'text', display: 'text' },
      { key: 'logo', label: 'Logo', type: 'url', display: 'image' },
      { key: 'note', label: 'Note', type: 'textarea', display: 'textarea' }
    ],
    modelRows: []
  };
}

function crudFormVizConfig() {
  return {
    visualizationId: 'collection-form',
    surface: 'form',
    map: {
      title: 'name',
      logo: 'logo',
      collection: 'collection',
      item_name: 'champs.item_name',
      item_name_plural: 'champs.item_name_plural'
    },
    labelField: 'name',
    logoField: 'logo',
    collectionSourceSlug: 'collection'
  };
}

function crudListVizConfig() {
  return {
    visualizationId: 'collection-tabs',
    surface: 'data',
    clickNav: 'tab',
    map: {
      title: 'name',
      logo: 'logo',
      collection: 'collection',
      item_name: 'champs.item_name',
      item_name_plural: 'champs.item_name_plural'
    },
    labelField: 'name',
    logoField: 'logo',
    collectionSourceSlug: 'collection'
  };
}

function crudPages(crudId, formId) {
  return [
    {
      id: 'accueil',
      title: 'Accueil',
      slots: [{ id: 'slot-accueil', nodeId: crudId, view: 'block', label: 'Liste d’onglets' }]
    },
    {
      id: 'focus',
      title: 'Fiche',
      slots: [{ id: 'slot-focus', nodeId: crudId, view: 'block', label: 'Fiche élément' }]
    },
    {
      id: 'creer',
      title: 'Créer',
      slots: [{ id: 'slot-creer', nodeId: formId, view: 'block', label: 'Formulaire de création' }]
    }
  ];
}

function appCrudAgentTemplate(entrepriseId) {
  const triggerId = 'node-trigger';
  const logosId = 'node-logos';
  const dataId = 'node-data';
  const actionId = 'node-action';
  const pageId = 'node-page';
  const crudId = 'node-crud';
  const formId = 'node-form';
  const createTrigId = 'node-create';
  const createActionId = 'node-create-action';
  const createOutId = 'node-create-out';
  const saveTrigId = 'node-save';
  const saveActionId = 'node-save-action';
  const saveOutId = 'node-save-out';
  const deleteTrigId = 'node-delete';
  const deleteActionId = 'node-delete-action';
  const deleteOutId = 'node-delete-out';
  const collectionFields = collectionFieldsOf({ config: crudCollectionConfig() });
  const colCfg = { config: crudCollectionConfig() };
  const createActionCfg = proposeCreateActionConfig(collectionFields, 'collection');
  const createOutCfg = proposeCreateOutputConfig(collectionFields, 'fiche', colCfg);
  const saveActionCfg = proposeUpdateActionConfig(collectionFields, 'collection');
  const saveOutCfg = proposeUpdateOutputConfig(collectionFields, 'fiche_modif', colCfg);
  const deleteActionCfg = proposeDeleteActionConfig('collection');
  const deleteOutCfg = proposeDeleteOutputConfig('fiche_suppr', colCfg);
  return {
    name: 'CRUD · collection',
    description: 'Projet CRUD : accueil (onglets), fiche, formulaire de création. Boutons Créer, Sauver, Supprimer.',
    enabled: true,
    templateId: 'agent-app-crud',
    agentContext: 'Hydrater l’app à l’ouverture. Accueil = onglets ; la fiche s’affiche dans l’onglet ; Créer ouvre le formulaire.',
    trigger: { brickId: 'trigger', config: { mode: 'open', openScope: 'app', openTarget: '' } },
    app: {
      publish: 'auto',
      buttonLabel: 'Ouvrir',
      pages: crudPages(crudId, formId)
    },
    steps: [
      { id: logosId, brickId: 'data', operation: 'data.read', config: logosDataConfig() },
      { id: dataId, brickId: 'data', operation: 'data.read', config: crudCollectionConfig() },
      { id: actionId, brickId: 'action', operation: 'action.run', config: appChromeActionConfig() },
      {
        id: pageId,
        brickId: 'visualization',
        operation: 'visualization.run',
        config: {
          visualizationId: 'page-layout',
          surface: '',
          map: {
            title: 'champs.title',
            logo: 'champs.logo',
            item_name: 'champs.item_name',
            item_name_plural: 'champs.item_name_plural'
          },
          labelField: 'champs.title',
          logoField: 'champs.logo'
        }
      },
      {
        id: crudId,
        brickId: 'visualization',
        operation: 'visualization.run',
        config: crudListVizConfig()
      },
      {
        id: formId,
        brickId: 'visualization',
        operation: 'visualization.run',
        config: crudFormVizConfig()
      },
      { id: createActionId, brickId: 'action', operation: 'action.run', config: createActionCfg },
      { id: createOutId, brickId: 'output', operation: 'output.emit', config: createOutCfg },
      { id: saveActionId, brickId: 'action', operation: 'action.run', config: saveActionCfg },
      { id: saveOutId, brickId: 'output', operation: 'output.emit', config: saveOutCfg },
      { id: deleteActionId, brickId: 'action', operation: 'action.run', config: deleteActionCfg },
      { id: deleteOutId, brickId: 'output', operation: 'output.emit', config: deleteOutCfg }
    ],
    canvas: {
      nodes: [
        {
          id: triggerId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Ouverture app',
          slug: 'declencher',
          config: { mode: 'open', openScope: 'app', openTarget: '' },
          x: 80,
          y: 40,
          nextId: logosId,
          nextIds: [logosId, dataId]
        },
        {
          id: logosId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Logos disponibles',
          slug: 'logos',
          config: logosDataConfig(),
          x: 280,
          y: 180,
          nextId: actionId,
          nextIds: [actionId]
        },
        {
          id: dataId,
          brickId: 'data',
          kind: 'action',
          operation: 'data.read',
          name: 'Collection',
          slug: 'collection',
          config: crudCollectionConfig(),
          x: 80,
          y: 180,
          nextId: actionId,
          nextIds: [actionId]
        },
        {
          id: actionId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Titre et logo',
          slug: 'champs',
          config: appChromeActionConfig(),
          x: 80,
          y: 340,
          nextId: pageId,
          nextIds: [pageId, crudId]
        },
        {
          id: pageId,
          brickId: 'visualization',
          kind: 'action',
          operation: 'visualization.run',
          name: 'Page app',
          slug: 'page',
          config: {
            visualizationId: 'page-layout',
            surface: '',
            map: {
              title: 'champs.title',
              logo: 'champs.logo',
              item_name: 'champs.item_name',
              item_name_plural: 'champs.item_name_plural'
            },
            labelField: 'champs.title',
            logoField: 'champs.logo'
          },
          x: 40,
          y: 520,
          nextId: null,
          nextIds: []
        },
        {
          id: crudId,
          brickId: 'visualization',
          kind: 'action',
          operation: 'visualization.run',
          name: 'Accueil onglets',
          slug: 'liste',
          config: crudListVizConfig(),
          x: 280,
          y: 520,
          nextId: null,
          nextIds: [],
          nextPortIds: { create: [formId] }
        },
        {
          id: formId,
          brickId: 'visualization',
          kind: 'action',
          operation: 'visualization.run',
          name: 'Formulaire créer',
          slug: 'formulaire',
          config: crudFormVizConfig(),
          x: 500,
          y: 520,
          nextId: null,
          nextIds: [],
          nextPortIds: {}
        },
        {
          id: createTrigId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Créer',
          slug: 'creer',
          config: { mode: 'button', buttonTarget: crudId + ':create' },
          x: 720,
          y: 40,
          nextId: createActionId,
          nextIds: [createActionId]
        },
        {
          id: createActionId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Fiche à créer',
          slug: 'fiche',
          config: createActionCfg,
          x: 720,
          y: 220,
          nextId: createOutId,
          nextIds: [createOutId]
        },
        {
          id: createOutId,
          brickId: 'output',
          kind: 'action',
          operation: 'output.emit',
          name: 'Enregistrer',
          slug: 'enregistrer',
          config: createOutCfg,
          x: 720,
          y: 400,
          nextId: null,
          nextIds: []
        },
        {
          id: saveTrigId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Modifier',
          slug: 'modifier',
          config: { mode: 'button', buttonTarget: crudId + ':save' },
          x: 960,
          y: 40,
          nextId: saveActionId,
          nextIds: [saveActionId]
        },
        {
          id: saveActionId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Fiche à modifier',
          slug: 'fiche_modif',
          config: saveActionCfg,
          x: 960,
          y: 220,
          nextId: saveOutId,
          nextIds: [saveOutId]
        },
        {
          id: saveOutId,
          brickId: 'output',
          kind: 'action',
          operation: 'output.emit',
          name: 'Mettre à jour',
          slug: 'mettre_a_jour',
          config: saveOutCfg,
          x: 960,
          y: 400,
          nextId: null,
          nextIds: []
        },
        {
          id: deleteTrigId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Supprimer',
          slug: 'supprimer',
          config: { mode: 'button', buttonTarget: crudId + ':delete' },
          x: 1200,
          y: 40,
          nextId: deleteActionId,
          nextIds: [deleteActionId]
        },
        {
          id: deleteActionId,
          brickId: 'action',
          kind: 'action',
          operation: 'action.run',
          name: 'Fiche à supprimer',
          slug: 'fiche_suppr',
          config: deleteActionCfg,
          x: 1200,
          y: 220,
          nextId: deleteOutId,
          nextIds: [deleteOutId]
        },
        {
          id: deleteOutId,
          brickId: 'output',
          kind: 'action',
          operation: 'output.emit',
          name: 'Supprimer',
          slug: 'effacer',
          config: deleteOutCfg,
          x: 1200,
          y: 400,
          nextId: null,
          nextIds: []
        }
      ]
    },
    entrepriseId
  };
}

module.exports = {
  appCrudAgentTemplate,
  crudCollectionConfig,
  crudPages
};
