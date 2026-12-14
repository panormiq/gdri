/**
 * node backend/core/agent-flow/poolChatFlow.test.js
 */

const assert = require('assert');
const { catalog } = require('../project/poolCatalog');
const { isPoolAgentFlow } = require('./flowTemplates');
const { flowOf, plan } = require('./poolChatFlow');
const { catalog: agentTemplates } = require('./agentTemplates');
const { triggerModeOf, findStartTriggerNodes, normalizeLaunchMode } = require('./triggerMatch');

const chef = catalog().find((agent) => agent.id === 'chef-de-projet');
const flow = flowOf(chef);
assert.equal(flow.name, 'Chef de projet');
assert.equal(flow.templateId, 'pool:chef-de-projet');
assert.equal(isPoolAgentFlow(flow), true);
assert.equal(isPoolAgentFlow({ templateId: 'agent-mail' }), false);
assert.equal(flow.trigger.config.mode, 'chat');
assert.equal(flow.canvas.nodes[0].name, 'Message du chat');
assert.equal(flow.canvas.nodes[0].nextId, 'node-ia');
assert.ok(flow.canvas.nodes[1].config.prompt.includes('Tu es Chef de projet.'));
assert.ok(flow.canvas.nodes[1].config.prompt.includes('{{text}}'));

const evdakina = flowOf(catalog()[0]);
assert.equal(evdakina.templateId, 'pool:evdakina');
assert.equal(evdakina.trigger.config.mode, 'chat');
assert.equal(evdakina.canvas.nodes[0].nextId, 'node-question');
assert.ok(!evdakina.canvas.nodes.some((node) => node.slug === 'detection_contenu'));
const analyse = evdakina.canvas.nodes.find((node) => node.slug === 'analyse');
assert.equal(analyse.brickId, 'ia');
assert.equal(analyse.name, 'Analyse');
assert.equal(analyse.config.analyseModel, 'evdakina');
assert.equal(analyse.config.templateSlug, 'prompt-evdakina');
assert.ok(!analyse.config.productionTemplateId);
assert.equal(analyse.config.source, 'custom');
assert.ok(analyse.config.prompt.includes('{{#schemas}}'));
assert.ok(!analyse.config.prompt.includes('cas: chat'));
assert.ok(!analyse.config.prompt.includes('cas: projet'));
const schemas = evdakina.canvas.nodes.find((node) => node.slug === 'schemas');
assert.equal(schemas.brickId, 'data');
assert.equal(schemas.config.collectionNamespace, 'agent-schemas');
assert.deepEqual(schemas.config.modelRows, []);
assert.equal(schemas.config.payload, '');
const listed = agentTemplates().find((item) => item.slug === 'prompt-evdakina');
assert.equal(listed && listed.name, 'Analyse Evdakina');
assert.equal(listed.section, 'agents');
assert.ok(analyse.config.prompt.includes('{{text}}'));
assert.equal(analyse.nextId, 'node-cas');
assert.deepEqual(analyse.nextPortIds.stream, ['node-vue']);
const question = evdakina.canvas.nodes.find((node) => node.slug === 'question');
assert.equal(question.config.field, 'suite');
assert.deepEqual(question.nextFalseIds, ['node-schemas']);
assert.deepEqual(question.nextIds, ['node-vue']);
const vue = evdakina.canvas.nodes.find((node) => node.slug === 'visualisation');
assert.equal(vue.brickId, 'visualization');
assert.equal(vue.config.displayType, 'parametrique');
assert.equal(evdakina.canvas.nodes.find((node) => node.slug === 'parametres').nextId, 'node-vue');
const cas = evdakina.canvas.nodes.find((node) => node.slug === 'cas');
assert.equal(cas.config.caseSource, 'collection');
assert.deepEqual(cas.config.cases, []);
assert.deepEqual(cas.nextPortIds, {});

const extra = {
  _id: 'extra',
  name: 'Evdakina',
  templateId: 'pool:evdakina',
  canvas: {
    nodes: [
      { slug: 'schemas', brickId: 'data', config: { collectionId: 'abc', modelRows: [], payload: '' } },
      {
        slug: 'analyse',
        brickId: 'ia',
        config: {
          analyseModel: 'evdakina',
          templateSlug: 'prompt-evdakina',
          prompt: '{{#schemas}}{{nom}}\n{{/schemas}}'
        }
      },
      {
        slug: 'cas',
        config: {
          caseSource: 'collection',
          caseCollectionId: 'abc',
          cases: [{ id: 'chat' }, { id: 'projet' }, { id: 'image' }]
        }
      }
    ]
  }
};
assert.equal(plan([catalog()[0]], [extra]).repair.length, 0);
assert.equal(evdakina.canvas.nodes.find((node) => node.slug === 'parametres').name, 'Paramètres');
assert.ok(!evdakina.canvas.nodes.some((node) => node.name === 'Evdakina'));

const empty = { _id: 'vide', name: 'Chef de projet', trigger: { config: { mode: 'button' } }, canvas: { nodes: [] } };
const kept = {
  _id: 'plein',
  name: 'Evdakina',
  templateId: 'pool:evdakina',
  canvas: {
    nodes: [
      { brickId: 'trigger', config: { mode: 'button' } },
      { brickId: 'ia' }
    ]
  }
};
const planned = plan(catalog().slice(0, 2), [empty, kept]);
assert.equal(planned.create.length, 0);
assert.equal(planned.repair.length, 2);
assert.equal(planned.repair.find((item) => item.id === 'vide').flow.trigger.config.mode, 'chat');
const rebuilt = planned.repair.find((item) => item.id === 'plein').flow;
assert.ok(!rebuilt.canvas.nodes.some((node) => node.slug === 'detection_contenu'));
assert.equal(rebuilt.canvas.nodes.find((node) => node.slug === 'analyse').config.templateSlug, 'prompt-evdakina');
assert.equal(rebuilt.canvas.nodes.find((node) => node.slug === 'parametres').name, 'Paramètres');

const stale = {
  _id: 'ancien',
  name: 'Evdakina',
  templateId: 'pool:evdakina',
  canvas: {
    nodes: [
      { slug: 'message_chat', brickId: 'trigger', config: { mode: 'chat' }, nextId: 'node-detection' },
      { slug: 'detection_contenu', brickId: 'action', name: 'Détection de contenu' },
      { slug: 'analyse', brickId: 'ia', config: { source: 'previous', prompt: '' } },
      {
        slug: 'cas',
        config: {
          cases: [
            { id: 'chat', value: 'cas: chat', label: 'chat' },
            { id: 'projet', value: 'cas: projet', label: 'projet' }
          ]
        }
      }
    ]
  }
};
const dropped = plan([catalog()[0]], [stale]);
assert.equal(dropped.repair.length, 1);
assert.ok(!dropped.repair[0].flow.canvas.nodes.some((node) => node.slug === 'detection_contenu'));
assert.equal(dropped.repair[0].flow.canvas.nodes[0].nextId, 'node-question');

const keptSave = {
  _id: 'sauve',
  name: 'Evdakina',
  templateId: 'pool:evdakina',
  createdAt: '2026-10-23T08:00:00.000Z',
  updatedAt: '2026-10-23T09:15:00.000Z',
  canvas: stale.canvas
};
assert.equal(plan([catalog()[0]], [keptSave]).repair.length, 0);

const untouched = {
  _id: 'ancien-intact',
  name: 'Evdakina',
  templateId: 'pool:evdakina',
  createdAt: '2026-10-23T08:00:00.000Z',
  updatedAt: '2026-10-23T08:00:00.000Z',
  canvas: stale.canvas
};
assert.equal(plan([catalog()[0]], [untouched]).repair.length, 1);

const editedChef = {
  _id: 'chef-sauve',
  name: 'Chef de projet',
  templateId: 'pool:chef-de-projet',
  createdAt: '2026-10-23T08:00:00.000Z',
  updatedAt: '2026-10-23T09:00:00.000Z',
  trigger: { config: { mode: 'button' } },
  canvas: { nodes: [{ brickId: 'trigger', config: { mode: 'button' } }] }
};
assert.equal(plan([chef], [editedChef]).repair.length, 0);

const edited = {
  _id: 'edit',
  name: 'Evdakina',
  templateId: 'pool:evdakina',
  canvas: {
    nodes: [
      { slug: 'schemas', brickId: 'data', config: { collectionId: 'abc' } },
      { slug: 'analyse', brickId: 'ia', config: { prompt: 'Réponds au message.\n{{text}}' } },
      { slug: 'cas', config: { caseSource: 'manual', cases: [{ value: 'autre' }] } },
      { slug: 'note', brickId: 'action', name: 'Note' }
    ]
  }
};
assert.equal(plan([catalog()[0]], [edited]).repair.length, 0);

const chat = { id: 't-chat', brickId: 'trigger', config: { mode: 'chat' } };
assert.equal(triggerModeOf(chat), 'chat');
assert.equal(normalizeLaunchMode('message'), 'chat');
const hits = findStartTriggerNodes({ canvas: { nodes: [chat] } }, { triggerMode: 'chat' });
assert.equal(hits[0].id, 't-chat');
const manual = findStartTriggerNodes({ canvas: { nodes: [chat] } }, { triggerMode: 'manual' });
assert.equal(manual[0].id, 't-chat');

console.log('poolChatFlow.test.js ok');
