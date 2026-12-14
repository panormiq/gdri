/**
 * Dialogue avec le concepteur de workflow.
 * Il pose le graphe. Il ne rédige pas de prompt et il n'écrit pas de code.
 * Fichier : backend/core/project/workflowTalk.js
 */

const fs = require('fs');
const path = require('path');
const { find } = require('./agentPool');
const workSchema = require('./workSchema');

const MARK = '---GRAPHE---';
const AGENT_ID = 'concepteur-workflow';
const ENTREPRISE_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const WORKFLOW_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function talkFile(root, entrepriseId, workflowId) {
  if (!ENTREPRISE_RE.test(String(entrepriseId || ''))) throw fail(400, 'Entreprise invalide');
  if (!WORKFLOW_RE.test(String(workflowId || ''))) throw fail(400, 'Workflow invalide');
  return path.join(root, entrepriseId, '_workflow-talks', `${workflowId}.json`);
}

function readTalk(file) {
  if (!fs.existsSync(file)) return [];
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(data.messages) ? data.messages : [];
  } catch (error) {
    return [];
  }
}

function writeTalk(file, messages) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({ messages }, null, 2)}\n`);
}

function brief(workflow) {
  return (workflow.steps || []).map((step) => ({
    id: step.id,
    kind: step.kind,
    title: step.title,
    from: step.from,
    to: step.to,
    input: step.input,
    output: step.output,
    manner: step.manner,
    accept: step.accept,
    reject: step.reject,
    does: step.does,
    doesNot: step.doesNot,
    needs: step.needs
  }));
}

function promptFor(agent, workflow, messages, text) {
  const history = messages.slice(-8).map((message) => (
    `${message.role === 'user' ? 'Utilisateur' : agent.title} : ${message.text}`
  )).join('\n');
  return [
    `Tu es le ${agent.title}. ${agent.role}`,
    'Tu poses le graphe : les étapes, les liens, le rôle de chaque étape.',
    'Tu ne rédiges pas de prompt. Tu n\'écris pas de code.',
    'Écris d\'abord deux phrases en français, sans accolade.',
    `Puis une ligne seule : ${MARK}`,
    'Puis uniquement ce JSON : {"reply":"","steps":[]}',
    'steps reprend tout le graphe si tu le modifies. Omets steps si le graphe ne change pas.',
    'kind vaut start, handoff, choice ou gate. Un seul start.',
    '',
    `Workflow : ${workflow.title}`,
    `Graphe : ${JSON.stringify(brief(workflow))}`,
    history ? `Fil :\n${history}` : '',
    `Demande : ${text}`
  ].filter(Boolean).join('\n');
}

function parseReply(raw) {
  const text = String(raw || '').trim();
  const mark = text.indexOf(MARK);
  const source = mark >= 0 ? text.slice(mark + MARK.length) : text;
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) throw fail(502, 'Réponse du concepteur illisible');
  try {
    return JSON.parse(source.slice(start, end + 1));
  } catch (error) {
    throw fail(502, 'Réponse du concepteur illisible');
  }
}

function agentCard() {
  const agent = find(AGENT_ID);
  if (!agent) throw fail(500, 'Concepteur indisponible');
  return agent;
}

function open(root, entrepriseId, workflowId) {
  workSchema.readGlobal(workflowId);
  const agent = agentCard();
  return {
    agent: { id: agent.id, title: agent.title },
    messages: readTalk(talkFile(root, entrepriseId, workflowId))
  };
}

async function post(root, entrepriseId, workflowId, text, generate) {
  const message = String(text || '').trim();
  if (!message || message.length > 2000) throw fail(400, 'Demande requise');
  const found = workSchema.readGlobal(workflowId);
  const agent = agentCard();
  const file = talkFile(root, entrepriseId, workflowId);
  const previous = readTalk(file);
  const result = await generate(promptFor(agent, found.workflow, previous, message));
  if (!result || !result.success) {
    throw fail(502, (result && result.error && result.error.message) || 'Concepteur indisponible');
  }
  let parsed;
  try {
    parsed = parseReply(result.raw);
  } catch (error) {
    throw fail(502, 'Réponse du concepteur illisible');
  }
  const reply = String(parsed.reply || '').trim().slice(0, 2000);
  if (!reply) throw fail(502, 'Réponse du concepteur illisible');
  let workflow = found.workflow;
  if (Array.isArray(parsed.steps) && parsed.steps.length) {
    workflow = workSchema.replaceSteps(workflowId, parsed.steps).workflow;
  }
  const now = new Date().toISOString();
  const messages = previous.concat(
    { role: 'user', text: message, at: now },
    { role: 'agent', text: reply, at: now }
  ).slice(-40);
  writeTalk(file, messages);
  return {
    reply,
    messages,
    workflow,
    agent: { id: agent.id, title: agent.title }
  };
}

module.exports = { AGENT_ID, open, post, promptFor };
