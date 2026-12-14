const assert = require('assert');
const {
  isPageViz,
  isContentViz,
  pageHooksOf,
  hooksCreatedByPages,
  fillHook,
  buildCardsHtml,
  composeVizHtml,
  clickNavOf,
  itemIdOf,
  pickTitle,
  hookChildNodes,
  itemsFromContext,
  collectionIdFrom,
  buildTabsHtml,
  injectNavState
} = require('./vizMount');

const pageNode = {
  id: 'page',
  brickId: 'visualization',
  name: 'Page',
  config: { visualizationId: 'page-layout', surface: '' }
};

const cardNode = {
  id: 'cards',
  brickId: 'visualization',
  name: 'Clients',
  config: {
    visualizationId: 'collection-card',
    surface: 'data',
    labelField: 'name',
    logoField: 'logo'
  }
};

const flow = {
  canvas: {
    nodes: [
      { id: 'data', brickId: 'data', nextIds: ['cards', 'page'], config: {} },
      cardNode,
      pageNode
    ]
  }
};

assert.equal(isPageViz(flow, pageNode), true);
assert.equal(isContentViz(cardNode), true);
assert.equal(isPageViz(flow, cardNode), false);
assert.deepEqual(pageHooksOf(pageNode), ['data']);

const created = hooksCreatedByPages(flow);
assert.ok(created.some((h) => h.surface === 'data'));

const items = [
  { id: 'a', name: 'Alpha', logo: 'https://example.com/a.png' },
  { values: { name: 'Beta' } }
];
assert.equal(itemIdOf(items[0], 0), 'a');
assert.equal(pickTitle(items[0], { labelField: 'name' }, 0), 'Alpha');
assert.equal(pickTitle(items[1], { labelField: 'name' }, 1), 'Beta');
assert.equal(pickTitle(items[0], { map: { title: 'name' } }, 0), 'Alpha');
assert.equal(pickTitle(items[0], { label: 'Dossier' }, 0), 'Alpha', 'le titre de collection n’écrase pas l’item');
assert.equal(pickTitle(items[0], { map: { title: 'name' }, label: 'Dossier' }, 0), 'Alpha', 'contrat de données prioritaire');
assert.equal(pickTitle({ id: 'z' }, { label: 'Unique' }, 0), 'Élément 1');

const cards = buildCardsHtml(items, { labelField: 'name', visualizationId: 'collection-card' }, 'data');
assert.ok(cards.indexOf('data-viz-nav="item"') >= 0);
assert.ok(cards.indexOf('Alpha') >= 0);
assert.ok(cards.indexOf('Beta') >= 0);

{
  const many = [
    { id: '1', name: 'Alpha' },
    { id: '2', name: 'Beta' },
    { id: '3', name: 'Gamma' }
  ];
  const tabs = buildTabsHtml(many, { label: 'Clients', labelField: 'name' }, 'data');
  assert.ok(tabs.indexOf('Alpha') >= 0);
  assert.ok(tabs.indexOf('Beta') >= 0);
  assert.ok(tabs.indexOf('Gamma') >= 0);
  assert.equal((tabs.match(/class="viz-tab(?:\s|")/g) || []).length, 3);
  assert.ok(tabs.indexOf('>Clients<') < 0, 'le titre de collection n’est pas un onglet');
  assert.ok(tabs.indexOf('data-viz-item-view="1"') >= 0);
  assert.ok(tabs.indexOf('data-viz-item-view="2"') >= 0);
  const alphaForm = tabs.split('data-viz-item-view="1"')[1] || '';
  const betaForm = tabs.split('data-viz-item-view="2"')[1] || '';
  assert.ok(alphaForm.indexOf('Alpha') >= 0, 'fiche Alpha dans le template onglet');
  assert.ok(betaForm.indexOf('Beta') >= 0, 'fiche Beta dans le template onglet');
}

{
  const emptyTabs = buildTabsHtml([], { label: 'Clients', labelField: 'name' }, 'data');
  assert.ok(emptyTabs.indexOf('data-viz-list="tabs"') >= 0, 'liste vide reste onglets');
  assert.ok(emptyTabs.indexOf('class="viz-tabs"') >= 0, 'nav onglets même vide');
  assert.ok(emptyTabs.indexOf('class="viz-cards"') < 0, 'pas de cartes sur une liste onglets vide');
}

{
  const injected = injectNavState('<article></article>', {
    views: { items: { a: '<p>Alpha</p>', b: '<p>Beta</p>' } }
  });
  const json = injected.replace(/^[\s\S]*class="viz-nav-state">/, '').replace(/<\/script>[\s\S]*$/, '');
  const parsed = JSON.parse(json);
  assert.equal(parsed.views.items.a, '<p>Alpha</p>');
  assert.equal(parsed.views.items.b, '<p>Beta</p>');
}

assert.equal(clickNavOf({}, 'collection-tabs'), 'tab');
assert.equal(clickNavOf({}, 'collection-card'), 'replace');
assert.equal(clickNavOf({ clickNav: 'tab' }, 'collection-card'), 'tab');

const pageHtml = '<article><section data-hook="data">OLD</section></article>';
assert.equal(fillHook(pageHtml, 'data', 'NEW').indexOf('NEW') >= 0, true);

const composed = composeVizHtml(flow, pageNode, pageNode.config, {
  previous: {
    items,
    modelName: 'Clients',
    modelFields: [
      { key: 'name', label: 'Nom', type: 'text' },
      { key: 'logo', label: 'Logo', type: 'url' },
      { key: 'mail', label: 'mail', type: 'text', table: true }
    ]
  }
});
assert.ok(composed);
assert.equal(composed.surface, 'app');
assert.ok(composed.hooks.indexOf('data') >= 0);
assert.ok(composed.html.indexOf('Alpha') >= 0);
assert.ok(composed.html.indexOf('data-hook="data"') >= 0);
assert.ok(composed.vizNav && composed.vizNav.hooks && composed.vizNav.hooks.data);
assert.ok(composed.vizNav.hooks.data.views.items.a.indexOf('Nom') >= 0);
assert.ok(composed.vizNav.hooks.data.views.items.a.indexOf('Alpha') >= 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('viz-form-sheet') >= 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('data-viz-mode="create"') >= 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('viz-crud-bar--form') >= 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('data-viz-crud="create"') >= 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('data-viz-then-page="focus"') >= 0);
assert.ok(composed.vizNav.hooks.data.views.list.indexOf('data-viz-page="creer"') >= 0);
assert.ok(composed.vizNav.hooks.data.views.list.indexOf('data-viz-crud="create"') < 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('>Enregistrer<') >= 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('data-viz-crud="save"') < 0);
assert.ok(composed.vizNav.hooks.data.views.items.a.indexOf('data-viz-crud="save"') >= 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('Nouvel élément') >= 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('name="name"') >= 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('Ajouter un champ') >= 0);
assert.ok(composed.vizNav.hooks.data.views.create.indexOf('data-table-add="mail"') >= 0);
assert.ok(composed.vizNav.hooks.data.views.items.i1.indexOf('Beta') >= 0);
assert.ok(composed.vizNav.hooks.data.views.items.a !== composed.vizNav.hooks.data.views.items.i1);

{
  const named = composeVizHtml(flow, cardNode, cardNode.config, {
    previous: { items, modelName: 'Clients', title: 'CRM', item_name: 'client', item_name_plural: 'Clients' }
  });
  assert.ok(named.vizNav.views.create.indexOf('Nouveau client') >= 0);
  assert.ok(named.html.indexOf('CRM') >= 0 || named.label === 'CRM');
}

const child = composeVizHtml(flow, cardNode, cardNode.config, { previous: { items, modelName: 'Clients' } });
assert.equal(child.surface, 'data');
assert.equal(child.vizNav.clickNav, 'replace');
assert.ok(child.html.indexOf('viz-card-hit') >= 0);

const crudOnApp = {
  id: 'crud-app',
  brickId: 'visualization',
  name: 'CRUD app',
  config: {
    visualizationId: 'collection-card',
    surface: 'app',
    labelField: 'name',
    logoField: 'logo'
  }
};
const appCrud = composeVizHtml({ canvas: { nodes: [crudOnApp] } }, crudOnApp, crudOnApp.config, {
  previous: { items, modelName: 'Clients' }
});
assert.ok(appCrud);
assert.equal(appCrud.surface, 'app');
assert.ok(appCrud.html.indexOf('Alpha') >= 0);
assert.ok(appCrud.vizNav.nodeId === 'crud-app');

const saveTrig = {
  id: 't-save',
  brickId: 'trigger',
  config: { mode: 'button', buttonTarget: 'crud-app:save' },
  nextIds: ['out']
};
const boundSave = composeVizHtml(
  { canvas: { nodes: [crudOnApp, saveTrig] } },
  crudOnApp,
  crudOnApp.config,
  { previous: { items, modelName: 'Clients' } }
);
assert.equal(boundSave.vizNav.ops.save, true, 'Sauver atteint par le déclencheur bouton');
assert.equal(boundSave.vizNav.ops.create, false);

const createTrig = {
  id: 't-create',
  brickId: 'trigger',
  config: { mode: 'button', buttonTarget: 'crud-app:create' },
  nextIds: ['fiche']
};
const boundCreate = composeVizHtml(
  { canvas: { nodes: [crudOnApp, createTrig] } },
  crudOnApp,
  crudOnApp.config,
  { previous: { items, modelName: 'Clients' } }
);
assert.equal(boundCreate.vizNav.ops.create, false, 'sans port Créer, le formulaire reste local');
assert.equal(boundCreate.vizNav.ops.save, false, 'Sauver existant exige le déclencheur Modifier');

const { mapSlotsOf } = require('./productionTemplates');
const cardMap = mapSlotsOf('collection-card');
assert.ok(cardMap.some((s) => s.key === 'title'));
assert.ok(cardMap.some((s) => s.key === 'logo'));
assert.ok(cardMap.some((s) => s.key === 'collection'));
assert.ok(mapSlotsOf('collection-tabs').some((s) => s.key === 'collection'));
assert.ok(mapSlotsOf('collection-form').some((s) => s.key === 'collection'));
assert.ok(mapSlotsOf('collection-form').some((s) => s.key === 'title'));
assert.ok(mapSlotsOf('collection-tabs').some((s) => s.key === 'title'));
assert.equal(mapSlotsOf('page-layout').length, 2);

const boundCtx = {
  previous: {
    items: [{ name: 'Wrong' }],
    collectionId: 'col-a',
    __ns: {
      clients: {
        items: [{ id: 'a', name: 'Alpha' }],
        collectionId: 'col-b',
        modelFields: [{ key: 'name', label: 'Nom' }]
      }
    }
  }
};
assert.equal(itemsFromContext(boundCtx, { map: { collection: 'clients' } })[0].name, 'Alpha');
assert.equal(collectionIdFrom(boundCtx, { map: { collection: 'clients' } }), 'col-b');
assert.equal(
  itemsFromContext(boundCtx, { collectionId: 'col-b' })[0].name,
  'Alpha',
  'collection saisie = même bag si l’id match'
);
assert.equal(
  itemsFromContext({ previous: { items: [] } }, { modelRows: [{ name: 'Local' }] })[0].name,
  'Local'
);

assert.equal(
  collectionIdFrom({
    previous: {
      __nsOrder: ['logos', 'collection'],
      __ns: {
        logos: { modelRows: [{ name: 'Bleu' }] },
        collection: { collectionId: 'col-z', items: [{ name: 'Alpha' }], modelFields: [{ key: 'name' }] }
      }
    }
  }, { map: { title: 'name' } }),
  'col-z',
  'sans map.collection, prendre le bag ns qui a un collectionId'
);
assert.equal(
  collectionIdFrom({
    previous: {
      __ns: {
        collection: { collectionId: 'col-mapped', items: [{ name: 'Alpha' }] }
      }
    }
  }, { map: { collection: 'collection' } }),
  'col-mapped'
);

const formNode = {
  id: 'form',
  brickId: 'visualization',
  name: 'Formulaire',
  config: {
    visualizationId: 'collection-form',
    surface: 'form',
    map: { collection: 'clients', title: 'name' }
  }
};
const formHtml = composeVizHtml({ canvas: { nodes: [formNode] } }, formNode, formNode.config, boundCtx);
assert.ok(formHtml);
assert.equal(formHtml.surface, 'form');
assert.ok(formHtml.html.indexOf('Nouvel élément') >= 0);
assert.ok(formHtml.html.indexOf('data-viz-form="item"') >= 0);
assert.ok(formHtml.html.indexOf('Nom') >= 0);

{
  const page = {
    id: 'page',
    brickId: 'visualization',
    name: 'Page',
    config: { visualizationId: 'page-layout', surface: '', map: { title: 'champs.title' } }
  };
  const cards = {
    id: 'cards',
    brickId: 'visualization',
    name: 'Liste',
    config: {
      visualizationId: 'collection-card',
      surface: 'data',
      map: { title: 'name', collection: 'collection' },
      labelField: 'name'
    }
  };
  const pageFlow = { canvas: { nodes: [page, cards] } };
  assert.deepEqual(hookChildNodes(pageFlow, page).map((n) => n.id), ['cards']);
  const { neededPathsForNodes } = require('./flowConsume');
  const { descendantBranchNodes } = require('./flowGraph');
  const branch = descendantBranchNodes(page.id, pageFlow.canvas.nodes)
    .concat(hookChildNodes(pageFlow, page));
  const needed = neededPathsForNodes(branch);
  assert.ok(needed.indexOf('collection') >= 0, 'le scope page conserve le bag collection du hook');
  const pageHtml = composeVizHtml(pageFlow, page, page.config, {
    previous: {
      title: 'Clients',
      __nsOrder: ['collection', 'champs'],
      __ns: {
        collection: { items: [{ id: 'a', name: 'Alpha' }], collectionId: 'col-1' },
        champs: { title: 'Clients' }
      }
    }
  });
  assert.ok(pageHtml.html.indexOf('Alpha') >= 0, 'la page compose le hook avec les items collection');
  assert.ok(pageHtml.html.indexOf('viz-app-nav') >= 0, 'barre pages du projet');
  assert.ok(pageHtml.html.indexOf('data-viz-page="accueil"') >= 0);
  assert.ok(pageHtml.html.indexOf('data-viz-crud="save"') >= 0, 'Sauver dans la barre');
  assert.ok(pageHtml.html.indexOf('data-viz-crud="delete"') >= 0, 'Supprimer dans la barre');
}

{
  const page = {
    id: 'page',
    brickId: 'visualization',
    name: 'Page',
    config: { visualizationId: 'page-layout', surface: '' }
  };
  const cards = {
    id: 'cards',
    brickId: 'visualization',
    name: 'Liste',
    config: {
      visualizationId: 'collection-card',
      surface: 'data',
      map: { title: 'name', collection: 'collection' }
    }
  };
  const emptySchema = composeVizHtml({ canvas: { nodes: [page, cards] } }, page, page.config, {
    previous: {
      title: 'Clients',
      __nsOrder: ['collection'],
      __ns: {
        collection: {
          items: [],
          collectionId: 'col-1',
          modelFields: [
            { key: 'name', label: 'Nom', type: 'text' },
            { key: 'note', label: 'Note', type: 'textarea' }
          ]
        }
      }
    }
  });
  const createHtml = emptySchema.vizNav.hooks.data.views.create;
  assert.ok(createHtml.indexOf('name="name"') >= 0, 'création vide : champ Nom');
  assert.ok(createHtml.indexOf('name="note"') >= 0, 'création vide : champ Note');
}

{
  const page = {
    id: 'page',
    brickId: 'visualization',
    name: 'Page',
    config: { visualizationId: 'page-layout', surface: '' }
  };
  const cards = {
    id: 'cards',
    brickId: 'visualization',
    name: 'Liste',
    config: {
      visualizationId: 'collection-card',
      surface: 'data',
      labelField: 'name'
    },
    nextPortIds: { create: ['form'] }
  };
  const form = {
    id: 'form',
    brickId: 'visualization',
    name: 'Formulaire créer',
    config: {
      visualizationId: 'collection-form',
      surface: 'form',
      map: { collection: 'collection', title: 'name' }
    }
  };
  const data = {
    id: 'data',
    brickId: 'data',
    slug: 'collection',
    config: {
      modelFields: [
        { key: 'name', label: 'Titre', type: 'text' },
        { key: 'mail', label: 'Mail', type: 'text' }
      ]
    }
  };
  const wired = composeVizHtml(
    { canvas: { nodes: [data, page, cards, form] } },
    page,
    page.config,
    {
      previous: {
        title: 'App',
        items: [{ title: 'App' }],
        __nsOrder: ['champs', 'collection'],
        __ns: {
          champs: { title: 'App' },
          collection: { collectionId: 'col-1', items: [] }
        }
      }
    }
  );
  const createHtml = wired.vizNav.hooks.data.views.create;
  assert.ok(createHtml.indexOf('name="name"') >= 0, 'port Créer : champs du formulaire');
  assert.ok(createHtml.indexOf('name="mail"') >= 0, 'port Créer : schéma collection');
}

console.log('vizMount.test.js ok');
