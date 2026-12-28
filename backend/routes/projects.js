/**
 * Liste, création, suppression et lecture d'un plan de projet.
 * Fichier : backend/routes/projects.js
 */

const express = require('express');
const { authenticateJWT } = require('../config/jwt');
const {
  DEFAULT_ROOT,
  createProject,
  listProjects,
  deleteProject,
  readNode,
  replyToNode,
  readProject,
  setScenarioFlow
} = require('../core/project/projectStore');
const codeAgent = require('../core/project/codeAgent');
const codeFile = require('../core/project/codeFile');
const projectLlm = require('../core/project/projectLlm');
const recruteur = require('../core/project/recruteur');
const specAgent = require('../core/project/specAgent');
const workSchema = require('../core/project/workSchema');
const workflowTalk = require('../core/project/workflowTalk');
const chefAgent = require('../core/project/chefAgent');
const lobbyChat = require('../core/project/lobbyChat');
const poolCatalog = require('../core/project/poolCatalog');
const workflowText = require('../core/project/workflowText');

const ROLES = new Set(['ADMIN_GDRI', 'ADMIN_ENTITY', 'USER_ENTITY', 'USER']);

function entrepriseId(req) {
  const id = req.user?.currentEntrepriseId || req.user?.entrepriseId || '';
  return String(id);
}

function speaker(req) {
  const email = String(req.user?.email || '').trim();
  const local = email.split('@')[0] || '';
  const name = local.replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { id: String(req.user?.user_id || ''), name: name || 'Toi' };
}

function createProjectsRouter() {
  const router = express.Router();
  router.use(authenticateJWT);
  router.use((req, res, next) => {
    if (!ROLES.has(req.user?.role)) return res.status(403).json({ success: false, message: 'Accès refusé' });
    if (!entrepriseId(req)) return res.status(400).json({ success: false, message: 'Entreprise manquante' });
    return next();
  });

  router.get('/', (req, res) => {
    try {
      res.json({ success: true, projects: listProjects(DEFAULT_ROOT, entrepriseId(req)) });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/', (req, res) => {
    try {
      const project = createProject(DEFAULT_ROOT, entrepriseId(req), req.body?.name);
      res.status(201).json({ success: true, project });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/lobby', (req, res) => {
    try {
      res.json({ success: true, ...lobbyChat.state(DEFAULT_ROOT, entrepriseId(req)) });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.put('/lobby/project', (req, res) => {
    try {
      res.json({ success: true, ...lobbyChat.setPin(DEFAULT_ROOT, entrepriseId(req), req.body?.id) });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/lobby/conversations', (req, res) => {
    try {
      res.status(201).json({ success: true, ...lobbyChat.create(DEFAULT_ROOT, entrepriseId(req), req.body?.projectId) });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/lobby/conversations/:talkId', (req, res) => {
    try {
      res.json({ success: true, ...lobbyChat.open(DEFAULT_ROOT, entrepriseId(req), req.params.talkId) });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.delete('/lobby/conversations/:talkId', (req, res) => {
    try {
      res.json({ success: true, ...lobbyChat.remove(DEFAULT_ROOT, entrepriseId(req), req.params.talkId) });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/lobby/conversations/:talkId/archive', (req, res) => {
    try {
      res.json({ success: true, ...lobbyChat.archive(DEFAULT_ROOT, entrepriseId(req), req.params.talkId) });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/lobby/conversations/:talkId/claims', (req, res) => {
    try {
      const conversation = lobbyChat.setClaim(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.talkId,
        req.body
      );
      res.json({ success: true, conversation });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/lobby/conversations/:talkId/reopen', (req, res) => {
    try {
      res.json({ success: true, ...lobbyChat.reopen(DEFAULT_ROOT, entrepriseId(req), req.params.talkId) });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/lobby/messages', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();
    const write = (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };
    try {
      const result = await lobbyChat.post(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.body?.text,
        speaker(req),
        req.body?.conversationId,
        {
          thinking: (piece) => write({ thinking: piece }),
          run: (info) => write({
            flowId: info.flowId,
            runId: info.runId,
            status: 'running'
          })
        }
      );
      write({ success: true, ...result });
    } catch (error) {
      write({ error: error.message || 'Envoi impossible' });
    }
    res.end();
  });

  router.get('/pool', (req, res) => {
    res.json({ success: true, agents: poolCatalog.catalog() });
  });

  router.get('/text-workflows', (req, res) => {
    try {
      res.json({ success: true, workflows: workflowText.list() });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/text-workflows', (req, res) => {
    try {
      const made = workflowText.create(req.body && req.body.title);
      res.status(201).json({ success: true, ...made });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/text-workflows/:workflowId', (req, res) => {
    try {
      res.json({ success: true, ...workflowText.read(req.params.workflowId) });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.put('/text-workflows/:workflowId', (req, res) => {
    try {
      const saved = workflowText.save(req.params.workflowId, req.body || {});
      res.json({ success: true, ...saved });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/workflows', (req, res) => {
    try {
      res.json({ success: true, workflows: workSchema.listGlobal() });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/workflows', (req, res) => {
    try {
      const made = workSchema.createGlobal(req.body && req.body.title);
      res.status(201).json({ success: true, workflow: made.workflow, source: made.source });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/workflows/:workflowId', (req, res) => {
    try {
      const found = workSchema.readGlobal(req.params.workflowId);
      res.json({ success: true, workflow: found.workflow, source: found.source });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/workflows/:workflowId/talk', (req, res) => {
    try {
      res.json({ success: true, ...workflowTalk.open(DEFAULT_ROOT, entrepriseId(req), req.params.workflowId) });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/workflows/:workflowId/talk', async (req, res) => {
    try {
      const { listAvailableLlms, getPromptService } = require('../core/optional-module');
      const PromptService = getPromptService();
      const available = await listAvailableLlms(entrepriseId(req));
      const current = available.find((item) => item.isDefault) || available[0];
      if (!current) throw Object.assign(new Error('LLM indisponible'), { status: 502 });
      const service = await PromptService.forEntity(entrepriseId(req), current.id);
      const result = await workflowTalk.post(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.workflowId,
        req.body && req.body.text,
        (prompt) => service.generate(prompt, { temperature: 0.2 })
      );
      res.json({ success: true, reply: result.reply, messages: result.messages, workflow: result.workflow, agent: result.agent });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/workflows/:workflowId/draft', (req, res) => {
    try {
      const made = workSchema.draftGlobal(req.params.workflowId);
      res.status(201).json({ success: true, workflow: made.workflow, source: made.source });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/workflows/:workflowId/steps', (req, res) => {
    try {
      const made = workSchema.addStep(req.params.workflowId, req.body && req.body.kind);
      res.status(201).json({ success: true, workflow: made.workflow, source: made.source, stepId: made.stepId });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.delete('/workflows/:workflowId/steps/:stepId/needs/:needId', (req, res) => {
    try {
      const saved = workSchema.removeNeed(req.params.workflowId, req.params.stepId, req.params.needId);
      res.json({ success: true, workflow: saved.workflow, source: saved.source });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/workflows/:workflowId/steps/:stepId/needs', (req, res) => {
    try {
      const saved = workSchema.addNeed(req.params.workflowId, req.params.stepId);
      res.status(201).json({ success: true, workflow: saved.workflow, source: saved.source });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.delete('/workflows/:workflowId/steps/:stepId', (req, res) => {
    try {
      const saved = workSchema.removeStep(req.params.workflowId, req.params.stepId);
      res.json({ success: true, workflow: saved.workflow, source: saved.source });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.put('/workflows/:workflowId', (req, res) => {
    try {
      const saved = workSchema.saveGlobal(req.params.workflowId, req.body || {});
      res.json({ success: true, workflow: saved.workflow, source: saved.source });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.delete('/workflows/:workflowId', (req, res) => {
    try {
      const removed = workSchema.deleteGlobal(req.params.workflowId);
      res.json({ success: true, id: removed.id });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.delete('/:id', (req, res) => {
    try {
      const project = deleteProject(DEFAULT_ROOT, entrepriseId(req), req.params.id);
      lobbyChat.forgetProject(DEFAULT_ROOT, entrepriseId(req), req.params.id);
      res.json({ success: true, project });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id', (req, res) => {
    try {
      const node = readNode(DEFAULT_ROOT, entrepriseId(req), req.params.id, req.query.at || 'A0');
      res.json({ success: true, node });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id/code/conversations', (req, res) => {
    try {
      res.json({
        success: true,
        conversations: codeAgent.listConversations(DEFAULT_ROOT, entrepriseId(req), req.params.id)
      });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/:id/code/conversations', (req, res) => {
    try {
      const conversation = codeAgent.createConversation(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.body?.title
      );
      res.json({ success: true, conversation });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id/code/conversations/:conversationId', (req, res) => {
    try {
      res.json({
        success: true,
        conversation: codeAgent.readConversation(DEFAULT_ROOT, entrepriseId(req), req.params.id, req.params.conversationId)
      });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id/code/files', (req, res) => {
    try {
      res.json({
        success: true,
        files: codeAgent.listCodeFiles(DEFAULT_ROOT, entrepriseId(req), req.params.id)
      });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id/code/file', (req, res) => {
    try {
      res.json({
        success: true,
        path: req.query.path,
        content: codeFile.readText(DEFAULT_ROOT, entrepriseId(req), req.params.id, req.query.path)
      });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id/code/preview/*file', (req, res) => {
    try {
      const parts = req.params.file;
      const rel = (Array.isArray(parts) ? parts : String(parts || '').split('/')).filter(Boolean).join('/');
      const opened = codeFile.openCodeFile(DEFAULT_ROOT, entrepriseId(req), req.params.id, rel);
      res.sendFile(opened.file, {
        headers: {
          'Content-Type': opened.type,
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "frame-ancestors 'self'",
          'Cache-Control': 'no-store'
        }
      });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id/folders', (req, res) => {
    try {
      const state = codeAgent.folderState(DEFAULT_ROOT, entrepriseId(req), req.params.id);
      res.json({ success: true, current: state.current, folders: state.folders });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.put('/:id/folder', (req, res) => {
    try {
      const state = codeAgent.chooseFolder(DEFAULT_ROOT, entrepriseId(req), req.params.id, req.body?.path);
      res.json({ success: true, current: state.current, folders: state.folders });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id/llms', async (req, res) => {
    try {
      let saved = '';
      if (req.query.conversation) {
        const conversation = codeAgent.readConversation(
          DEFAULT_ROOT,
          entrepriseId(req),
          req.params.id,
          req.query.conversation
        );
        const llm = codeAgent.conversationLlm(conversation);
        saved = llm && llm.id ? llm.id : '';
      }
      const state = await projectLlm.describe(DEFAULT_ROOT, entrepriseId(req), req.params.id, saved);
      res.json({ success: true, current: state.current, llms: state.llms });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.put('/:id/code/conversations/:conversationId/llm', async (req, res) => {
    try {
      const state = await projectLlm.chooseConversation(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.params.conversationId,
        req.body?.id
      );
      res.json({ success: true, current: state.current, llms: state.llms });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/:id/code/messages', async (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') res.flushHeaders();
    const write = (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };
    try {
      const { getPromptService } = require('../core/optional-module');
      const PromptService = getPromptService();
      let saved = String(req.body?.llmId || '');
      if (req.body?.conversationId) {
        const opened = codeAgent.readConversation(
          DEFAULT_ROOT,
          entrepriseId(req),
          req.params.id,
          req.body.conversationId
        );
        const llm = codeAgent.conversationLlm(opened);
        if (llm && llm.id) saved = llm.id;
      }
      const state = await projectLlm.describe(DEFAULT_ROOT, entrepriseId(req), req.params.id, saved);
      const service = await PromptService.forEntity(entrepriseId(req), state.current && state.current.id);
      const conversation = await codeAgent.postMessage(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.body?.conversationId,
        req.body?.text,
        (prompt, hooks) => service.generate(prompt, {
          temperature: 0.2,
          onChunk: hooks && hooks.onChunk
        }),
        state.current,
        (piece) => write({ thinking: piece }),
        speaker(req),
        chefAgent.ID
      );
      write({ conversation });
    } catch (error) {
      write({ error: error.message || 'Envoi impossible' });
    }
    res.end();
  });

  router.post('/:id/code/conversations/:conversationId/split', (req, res) => {
    try {
      const conversation = codeAgent.acceptSplit(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.params.conversationId
      );
      res.json({ success: true, conversation });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/:id/code/conversations/:conversationId/archive', (req, res) => {
    try {
      const conversation = codeAgent.archiveConversation(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.params.conversationId
      );
      res.json({ success: true, conversation });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/:id/code/conversations/:conversationId/reopen', (req, res) => {
    try {
      const conversation = codeAgent.reopenConversation(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.params.conversationId
      );
      res.json({ success: true, conversation });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.put('/:id/code/conversations/:conversationId', (req, res) => {
    try {
      const conversation = codeAgent.renameConversation(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.params.conversationId,
        req.body?.title
      );
      res.json({ success: true, conversation });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.delete('/:id/code/conversations/:conversationId', (req, res) => {
    try {
      const conversation = codeAgent.deleteConversation(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.params.conversationId
      );
      res.json({ success: true, conversation });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id/scenario', (req, res) => {
    try {
      const meta = readProject(DEFAULT_ROOT, entrepriseId(req), req.params.id);
      res.json({ success: true, scenarioFlowId: meta.scenarioFlowId || '' });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.put('/:id/scenario', (req, res) => {
    try {
      const saved = setScenarioFlow(DEFAULT_ROOT, entrepriseId(req), req.params.id, req.body && req.body.flowId);
      res.json({ success: true, scenarioFlowId: saved.scenarioFlowId });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id/workflow', (req, res) => {
    try {
      const found = workSchema.read(DEFAULT_ROOT, entrepriseId(req), req.params.id);
      res.json({ success: true, workflow: found.workflow, source: found.source });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.put('/:id/workflow', (req, res) => {
    try {
      const saved = workSchema.save(DEFAULT_ROOT, entrepriseId(req), req.params.id, req.body || {});
      const applied = specAgent.applyWorkflow(DEFAULT_ROOT, entrepriseId(req), req.params.id, saved.workflow);
      res.json({ success: true, workflow: saved.workflow, source: saved.source, specs: applied.specs });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.get('/:id/agents', (req, res) => {
    try {
      const board = specAgent.board(DEFAULT_ROOT, entrepriseId(req), req.params.id);
      res.json({ success: true, agents: board.agents, flow: board.flow });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/:id/spec', async (req, res) => {
    try {
      const result = await specAgent.revise(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.body || {},
        async (prompt) => {
          const { getPromptService } = require('../core/optional-module');
          const PromptService = getPromptService();
          const state = await projectLlm.describe(DEFAULT_ROOT, entrepriseId(req), req.params.id, '');
          const service = await PromptService.forEntity(entrepriseId(req), state.current && state.current.id);
          return service.generate(prompt, { temperature: 0.2 });
        }
      );
      res.json({ success: true, reply: result.reply, agent: result.agent, agents: result.agents, flow: result.flow });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/:id/equipe', async (req, res) => {
    try {
      let generate = null;
      if (!recruteur.asksDevTeam(req.body?.text)) {
        const { getPromptService } = require('../core/optional-module');
        const PromptService = getPromptService();
        const state = await projectLlm.describe(DEFAULT_ROOT, entrepriseId(req), req.params.id, '');
        const service = await PromptService.forEntity(entrepriseId(req), state.current && state.current.id);
        generate = (prompt) => service.generate(prompt, { temperature: 0.2 });
      }
      const result = await recruteur.answer(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.body?.text,
        generate
      );
      const body = { success: true, reply: result.reply, created: result.created, reason: result.reason, agent: result.agent || null };
      if (result.agents) body.agents = result.agents;
      res.json(body);
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  router.post('/:id/reply', (req, res) => {
    try {
      const node = replyToNode(
        DEFAULT_ROOT,
        entrepriseId(req),
        req.params.id,
        req.body?.at || 'A0',
        req.body?.text
      );
      res.json({ success: true, node });
    } catch (error) {
      res.status(error.status || 500).json({ success: false, message: error.message });
    }
  });

  return router;
}

module.exports = createProjectsRouter;
