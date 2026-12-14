/**
 * Flux d'un agent du pool. Le déclencheur est le message du chat.
 * Evdakina enchaîne le message, le modèle d'analyse, les cas, puis les paramètres.
 * Fichier : backend/core/agent-flow/poolChatFlow.js
 */

const evdakinaFlow = require('./evdakinaFlow');

function lines(items) {
  return (Array.isArray(items) ? items : [])
    .map((item) => String(item || '').trim())
    .filter(Boolean);
}

function promptOf(agent) {
  const does = lines(agent.does).map((item) => `- ${item}`);
  const doesNot = lines(agent.doesNot).map((item) => `- ${item}`);
  const parts = [`Tu es ${agent.title}.`];
  if (agent.role) parts.push(String(agent.role));
  if (does.length) parts.push(`Tu fais :\n${does.join('\n')}`);
  if (doesNot.length) parts.push(`Tu ne fais pas :\n${doesNot.join('\n')}`);
  if (agent.input) parts.push(`Entrée : ${agent.input}`);
  if (agent.output) parts.push(`Sortie : ${agent.output}`);
  parts.push('Message du chat :\n{{text}}');
  return parts.join('\n\n');
}

function nodesOf(flow) {
  return flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
}

function evdakinaStale(flow) {
  const nodes = nodesOf(flow);
  if (nodes.some((node) => node && node.slug === 'detection_contenu')) return true;
  if (!nodes.some((node) => node && node.slug === 'schemas')) return true;
  const analyse = nodes.find((node) => node && node.slug === 'analyse');
  const prompt = String((analyse && analyse.config && analyse.config.prompt) || '');
  return (prompt.includes('cas: chat') || prompt.includes('cas: projet')) && !prompt.includes('{{#schemas}}');
}

function flowOf(agent) {
  if (agent && agent.id === 'evdakina') return evdakinaFlow.flowOf(agent);
  const triggerId = 'node-trigger';
  const iaId = 'node-ia';
  return {
    name: agent.title,
    description: agent.role || '',
    templateId: `pool:${agent.id}`,
    enabled: true,
    agentContext: agent.role || '',
    trigger: { brickId: 'trigger', config: { mode: 'chat' } },
    triggers: [{ brickId: 'trigger', config: { mode: 'chat' } }],
    steps: [],
    canvas: {
      nodes: [
        {
          id: triggerId,
          brickId: 'trigger',
          kind: 'trigger',
          name: 'Message du chat',
          slug: 'message_chat',
          config: { mode: 'chat' },
          x: 80,
          y: 60,
          nextId: iaId,
          nextIds: [iaId]
        },
        {
          id: iaId,
          brickId: 'ia',
          kind: 'action',
          operation: 'ia.run',
          name: agent.title,
          slug: 'reponse',
          config: {
            source: 'custom',
            writeMode: 'merge',
            prompt: promptOf(agent),
            mapping: {},
            literals: {}
          },
          x: 80,
          y: 220,
          nextId: null,
          nextIds: []
        }
      ]
    }
  };
}

function modeOf(flow) {
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  const trigger = nodes.find((node) => node && node.brickId === 'trigger');
  const config = (trigger && trigger.config) || (flow && flow.trigger && flow.trigger.config) || {};
  return String(config.mode || '');
}

function nodeCount(flow) {
  const nodes = flow && flow.canvas && Array.isArray(flow.canvas.nodes) ? flow.canvas.nodes : [];
  return nodes.length;
}

function timeOf(value) {
  if (value instanceof Date) return value.getTime();
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Une sauvegarde (ou une réparation déjà écrite) a une date de mise à jour plus récente. */
function saved(flow) {
  if (!flow) return false;
  const created = timeOf(flow.createdAt);
  const updated = timeOf(flow.updatedAt);
  return created > 0 && updated > created;
}

function match(agent, flows) {
  const tag = `pool:${agent.id}`;
  return (flows || []).find((flow) => String(flow.templateId || '') === tag)
    || (flows || []).find((flow) => String(flow.name || '') === agent.title)
    || null;
}

function plan(agents, flows) {
  const create = [];
  const repair = [];
  (agents || []).forEach((agent) => {
    if (!agent || !agent.id || !agent.title) return;
    const found = match(agent, flows);
    if (!found) {
      create.push(flowOf(agent));
      return;
    }
    if (saved(found)) return;
    if (agent.id === 'evdakina' && evdakinaStale(found)) {
      const id = String(found._id || found.id || '');
      if (id) repair.push({ id, flow: flowOf(agent) });
      return;
    }
    if (modeOf(found) !== 'chat' && nodeCount(found) < 2) {
      const id = String(found._id || found.id || '');
      if (id) repair.push({ id, flow: flowOf(agent) });
    }
  });
  return { create, repair };
}

async function ensure(flowService, entrepriseId, agents, userId) {
  const { ensureAgentSchemas, stamp } = require('./agentSchemas');
  let pack = null;
  try {
    pack = await ensureAgentSchemas(entrepriseId);
  } catch (error) {
    pack = null;
  }
  const existing = await flowService.listFlows(entrepriseId, {});
  const planned = plan(agents, existing);
  let created = 0;
  let repaired = 0;
  for (const payload of planned.create) {
    const flow = payload.templateId === 'pool:evdakina' ? stamp(payload, pack) : payload;
    await flowService.createFlow(entrepriseId, { ...flow, createdBy: userId || null });
    created += 1;
  }
  for (const item of planned.repair) {
    const flow = item.flow.templateId === 'pool:evdakina' ? stamp(item.flow, pack) : item.flow;
    await flowService.updateFlow(item.id, {
      name: flow.name,
      description: flow.description,
      templateId: flow.templateId,
      agentContext: flow.agentContext,
      trigger: flow.trigger,
      triggers: flow.triggers,
      canvas: flow.canvas
    });
    repaired += 1;
  }
  if (pack) {
    const current = existing.find((flow) => String(flow.templateId || '') === 'pool:evdakina');
    const already = planned.repair.some((item) => item.id === String(current && (current._id || current.id) || ''));
    if (current && !already && !saved(current)) {
      const schemas = nodesOf(current).find((node) => node && node.slug === 'schemas');
      const cas = nodesOf(current).find((node) => node && node.slug === 'cas');
      const linked = schemas && schemas.config && String(schemas.config.collectionId || '') === pack.id;
      const have = ((cas && cas.config && cas.config.cases) || []).map((item) => item.value).join('|');
      const want = (pack.rows || []).map((row) => row.nom).join('|');
      const baked = schemas && schemas.config && ((schemas.config.modelRows || []).length || String(schemas.config.payload || '').trim());
      if (!linked || baked || have !== want) {
        const flow = stamp(current, pack);
        await flowService.updateFlow(String(current._id || current.id), { canvas: flow.canvas });
      }
    }
  }
  return { created, repaired };
}

module.exports = { promptOf, flowOf, plan, ensure, saved };
