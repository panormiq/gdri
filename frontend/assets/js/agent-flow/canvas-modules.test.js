/**
 * Tests des modules extraits du canvas (purs, sans DOM).
 * node frontend/assets/js/agent-flow/canvas-modules.test.js
 */
var assert = require('assert');
var html = require('./canvas-html.js');
var labels = require('./canvas-field-labels.js');
var graph = require('./canvas-graph-next.js');
var cases = require('./canvas-condition-cases.js');
var path = require('./canvas-link-path.js');

assert.equal(html.escapeHtml('<a "b">'), '&lt;a &quot;b&quot;&gt;');
assert.equal(html.sameNodeId('n1', 'n1'), true);
assert.deepEqual(html.asIdList(['a', 'a'], 'b'), ['a', 'b']);
assert.equal(html.slugifyNodeName('Entrées Mail'), 'entrees_mail');

assert.equal(labels.humanizeFieldKey('from'), 'Expéditeur');
assert.ok(labels.describeContextField('items').indexOf('Tableau') >= 0);
assert.equal(labels.normalizeContextField('from').key, 'from');
assert.equal(labels.extractBrickContextFields({
  operations: { run: { outputMessage: { fields: ['response'] } } }
}).length, 1);

var node = { nextIds: ['b'], nextId: 'b', nextFalseIds: [], nextPortIds: { 'case:x': ['c'] } };
assert.deepEqual(graph.nodeNextIds(node), ['b']);
assert.deepEqual(graph.allOutgoingIds(node), ['b', 'c']);
assert.equal(graph.nodeTargetsId(node, 'c'), true);
graph.syncNextAliases(node);
assert.equal(node.nextId, 'b');

assert.equal(cases.isConditionNode({ brickId: 'condition' }), true);
assert.equal(cases.isLoopNode({ brickId: 'loop' }), true);
assert.equal(cases.isCaseCondition({ config: { mode: 'switch' } }), true);
var cond = { brickId: 'condition', config: { mode: 'if' } };
assert.equal(cases.ensureConditionCases(cond).length, 2);
assert.equal(cases.conditionPortLabel(cond, 'true'), 'Vrai');
assert.equal(cases.pickCaseValueKey({}, [{ key: 'intention' }, { key: 'name' }]), 'name');
assert.deepEqual(
  cases.casesFromCollectionRows([{ id: '1', name: 'Devis' }], 'name', 'name', []),
  [{ id: 'r1', value: 'Devis', label: 'Devis', rowId: '1' }]
);
assert.equal(cases.namedInputPorts({ brickId: 'loop' })[0].id, 'return');

var vizProjet = require('./canvas-viz-projet.js');
var projetPanel = vizProjet.panelHtml({
  incoming: [{ name: 'Analyse', port: 'Réflexion' }],
  outgoing: [{ name: 'Suite', port: 'Suite' }],
  inputs: [{ label: 'Contenu', key: 'affichage', value: 'ia.reponse' }],
  outputs: [{ label: 'Vue', key: 'vue' }],
  contract: [{ key: 'titre', label: 'Titre', from: 'Entrées' }]
});
assert.ok(projetPanel.indexOf('Analyse') >= 0);
assert.ok(projetPanel.indexOf('Réflexion') >= 0);
assert.ok(projetPanel.indexOf('ia.reponse') >= 0);
assert.ok(projetPanel.indexOf('titre') >= 0);
assert.ok(vizProjet.panelHtml({}).indexOf('Aucun lien entrant') >= 0);
assert.ok(vizProjet.panelHtml({}).indexOf('Aucun champ du contrat') >= 0);

var vizPorts = require('./canvas-viz-ports.js');
assert.deepEqual(vizPorts.outputPorts({ brickId: 'ia' }).map(function (p) { return p.id; }), ['stream', 'main']);
assert.deepEqual(vizPorts.inputPorts({ brickId: 'visualization' }).map(function (p) { return p.id; }), ['reflexion', 'affichage']);
assert.equal(vizPorts.outputPorts({ brickId: 'action' }), null);

var curve = path.buildCurvePath({ x: 0, y: 0, side: 'right' }, { x: 100, y: 40, side: 'left' });
assert.ok(curve.indexOf('M0 0 C') === 0);
var loop = path.buildLoopBodyPath({ x: 10, y: 10 }, { x: 80, y: 50 });
assert.equal(loop.routed, true);
assert.ok(loop.d);

var channel = require('./canvas-channel-kind.js');
var connectors = require('./canvas-connectors-ids.js');
var mail = require('./canvas-mail-query.js');
var fb = require('./canvas-facebook-labels.js');

assert.equal(channel.isMailDataNode({ brickId: 'data', config: { provider: 'mail' } }), true);
assert.equal(channel.isFacebookListenNode({ brickId: 'data', config: { provider: 'facebook' } }), true);
assert.equal(channel.channelTabId({ id: 'n1' }), 'channel:n1');
assert.equal(channel.nodeFromChannelTab([{ id: 'n1' }], 'channel:n1').id, 'n1');

assert.equal(connectors.providerFromConnectorId('mail-out'), 'mail');
assert.equal(connectors.connectorIdFromProvider('http'), 'http-generic');
assert.equal(connectors.instanceIdOf({ _id: 'abc' }), 'abc');
assert.equal(connectors.isLocalDataProvider('json'), true);
assert.equal(connectors.outputConnectorIdForProvider('facebook', true), 'facebook-out');
assert.equal(connectors.connectorEmitsOutbound({ direction: 'output' }), true);

assert.equal(mail.formatLookbackLabel(168), '7 j');
assert.equal(mail.lookbackUiToHours(2, 'days'), 48);
assert.equal(mail.hoursToLookbackUi(48).unit, 'days');
var mailNode = { brickId: 'data', config: {} };
mail.ensureMailQueryConfig(mailNode);
assert.equal(mailNode.config.provider, 'mail');
assert.equal(mailNode.config.pollLimit, 20);
assert.equal(mail.listMailAccountsFromConfig({
  comptes: [{ id: 'a1', email: 'a@b.c', from_name: 'A', enabled: true }]
}).length, 1);

var mailRead = require('./canvas-mail-read.js');
assert.equal(mailRead.isMail(mailNode), true);
assert.equal(mailRead.isMail({ brickId: 'data', config: { provider: 'json' } }), false);
var reading = mailRead.readingHtml(mailNode);
assert.ok(reading.indexOf('Voir les mails') >= 0);
assert.equal(reading.indexOf('Introspection'), -1);
assert.equal(reading.indexOf('De · Sujet'), -1);

assert.equal(fb.facebookPageLabel({ pageName: 'Shop', pageId: '99' }), 'Shop (99)');
assert.equal(fb.facebookKindLabel('posts'), 'Publications');
assert.equal(fb.facebookWebhookLabels(['comments', 'messages']), 'com.+MP');
assert.equal(fb.findFacebookPage([{ pageId: '99', pageName: 'Shop' }], '99').pageName, 'Shop');
assert.ok(fb.facebookPageOptionsHtml([], false, '', true).indexOf('Chargement') >= 0);
assert.ok(fb.facebookPageOptionsHtml([], true, '', true).indexOf('Aucune page') >= 0);
assert.ok(fb.facebookNodeSummary({
  pageName: 'Shop',
  ingestModes: ['poll'],
  resources: ['posts'],
  lookbackHours: 24
}, { pageName: 'Shop' }).indexOf('1 j') >= 0);

var vizContract = require('./canvas-viz-contract.js');
assert.equal(vizContract.isProjetDisplay({ vizMode: 'projet', displayType: 'projet' }), true);
assert.equal(vizContract.isProjetDisplay({ displayType: 'parametrique' }), false);
assert.equal(vizContract.isProjetDisplay({ displayType: 'projet', vizMode: 'agent' }), false);
assert.equal(vizContract.isProjetDisplay({ displayType: 'projet', visualizationId: 'collection-tabs' }), false);
assert.equal(vizContract.isCrudDisplay({ displayType: 'crud' }), true);
assert.equal(vizContract.isCrudDisplay({ displayType: 'projet' }), false);
assert.equal(vizContract.showsUpstreamContract({ displayType: 'crud' }), true);
assert.equal(vizContract.showsUpstreamContract({ displayType: 'parametrique' }), false);
assert.equal(vizContract.promptContractViz({ vizMode: 'projet', displayType: 'parametrique' }), true);
assert.equal(vizContract.promptContractViz({ displayType: 'chat' }), true);
assert.equal(vizContract.promptContractViz({ vizMode: 'agent' }), false);
assert.equal(vizContract.promptContractViz({ visualizationId: 'collection-tabs' }), false);
assert.equal(vizContract.appView({}), 'parametrique');
assert.deepEqual(
  vizContract.contractSlots([
    { key: 'subject', label: 'Sujet' },
    { key: 'item', label: 'Item' },
    { key: 'subject', label: 'doublon' },
    { key: 'author.email', label: 'Email auteur' }
  ]).map(function (s) { return s.key; }),
  ['subject', 'author.email']
);
assert.deepEqual(
  vizContract.fieldsFor({ displayType: 'projet', vizMode: 'projet' }, [{ key: 'name', label: 'Titre' }]).map(function (s) { return s.key; }),
  ['name']
);
assert.deepEqual(
  vizContract.fieldsFor({ displayType: 'crud' }, [{ key: 'name', label: 'Titre' }]).map(function (s) { return s.key; }),
  ['name']
);
assert.deepEqual(
  vizContract.fieldsFor({ displayType: 'chat', vizMode: 'projet' }, []).map(function (s) { return s.key; }),
  ['vizMode', 'project', 'displayType', 'chat']
);
assert.deepEqual(
  vizContract.fieldsFor({ displayType: 'parametrique' }, []).map(function (s) { return s.key; }),
  ['vizMode', 'project', 'displayType', 'chat', 'page', 'method']
);
assert.deepEqual(
  vizContract.fieldsFor({ vizMode: 'agent' }, []).map(function (s) { return s.key; }),
  ['vizMode', 'popupTitle', 'popupTemplate', 'label']
);

var vizHtml = require('./canvas-viz-html.js');
assert.ok(vizHtml.hintHtml('/doc-template').indexOf('variante') >= 0);
assert.ok(vizHtml.hintHtml('/doc-template').indexOf('projet CRUD') >= 0);
var folded = vizHtml.foldPicker([{ id: 'collection-tabs', title: 'x' }]);
assert.equal(folded[0].title, 'Liste · Onglets');

var vizVars = require('./canvas-viz-vars.js');
assert.equal(vizVars.slugKey('Nom d’un élément'), 'nom_d_un_element');
assert.ok(vizVars.actionAddHtml({ config: { variables: [] } }).indexOf('Titre de la page') >= 0);
assert.ok(vizVars.actionAddHtml({ config: { variables: [] } }).indexOf('Titre de la zone') >= 0);
assert.ok(vizVars.actionAddHtml({ config: { variables: [{ key: 'title' }] } }).indexOf('Nom d’un élément') >= 0);
var merged = vizVars.mergeSlots([{ key: 'title' }], { config: { vars: [{ key: 'kicker', label: 'Accroche' }] } });
assert.ok(merged.some(function (s) { return s.key === 'item_name'; }));
assert.ok(merged.some(function (s) { return s.key === 'kicker'; }));
assert.equal(vizVars.addVizVar({ config: {} }, 'Sous-titre', 'Sous-titre'), 'sous_titre');

var theme = require('./canvas-viz-theme.js');
assert.equal(theme.groupedFields([
  { key: 'primary', group: 'palette' },
  { key: 'fontFamily', group: 'type' },
  { key: 'brand', group: 'identity' }
]).length, 3);
assert.ok(theme.previewHtml({ brand: 'Acme', primary: '#112233' }).indexOf('Acme') >= 0);
assert.ok(theme.fieldsHtml([{ key: 'primary', group: 'palette', label: 'Principale' }], { primary: '#112233' }).indexOf('Palette') >= 0);
var mergedTheme = theme.mergeIntoDesign({ colors: { primary: '#000000' } }, { primary: '#abcdef', fontFamily: 'Arial, Helvetica, sans-serif' });
assert.equal(mergedTheme.colors.primary, '#abcdef');
assert.equal(mergedTheme.theme.fontFamily, 'Arial, Helvetica, sans-serif');

console.log('canvas-modules.test.js ok');
