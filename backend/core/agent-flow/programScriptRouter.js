/**
 * Routeur hybride des scripts program-blueprint.
 * Le catalogue donne un premier classement déterministe, puis l'agent peut
 * départager les candidats ou proposer un script temporaire contrôlé.
 */

const {
  STEP_TYPES,
  OPERATION_TYPES,
  listProgramScripts,
  getProgramScript,
  validateProgramScript
} = require('./programScripts');

const STOP_WORDS = new Set([
  'a', 'au', 'aux', 'avec', 'ce', 'cette', 'de', 'des', 'du', 'en', 'et',
  'il', 'je', 'la', 'le', 'les', 'me', 'mon', 'nous', 'on', 'pour', 'que',
  'qui', 'son', 'sur', 'un', 'une', 'veux'
]);

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function tokensOf(value) {
  return normalizeText(value)
    .split(/\s+/)
    .filter((token) => token && !STOP_WORDS.has(token));
}

function phraseScore(messageTokens, phrase) {
  const wanted = tokensOf(phrase);
  if (!wanted.length) return 0;
  const present = new Set(messageTokens);
  const matches = wanted.filter((token) => present.has(token)).length;
  const coverage = matches / wanted.length;
  if (coverage < 0.5) return 0;
  if (coverage === 1) return Math.min(0.96, 0.78 + (wanted.length * 0.04));
  return Math.min(0.76, coverage * 0.72);
}

function scoreScript(message, script) {
  const messageTokens = tokensOf(message);
  if (!messageTokens.length) return 0;
  const routing = script && script.routing ? script.routing : {};
  const phrases = []
    .concat(Array.isArray(routing.keywords) ? routing.keywords : [])
    .concat(Array.isArray(routing.examples) ? routing.examples : []);
  return phrases.reduce(
    (best, phrase) => Math.max(best, phraseScore(messageTokens, phrase)),
    0
  );
}

function rankProgramScripts(message, scripts = listProgramScripts()) {
  return scripts
    .map((script) => ({
      scriptId: script.id,
      label: script.label,
      score: Number(scoreScript(message, script).toFixed(2))
    }))
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => b.score - a.score || a.scriptId.localeCompare(b.scriptId));
}

function deterministicClassification(message, options = {}) {
  const candidates = rankProgramScripts(message);
  const top = candidates[0] || null;
  const second = candidates[1] || null;
  const margin = top ? top.score - (second ? second.score : 0) : 0;
  const activeScriptId = String(options.activeScriptId || '').trim();
  const active = activeScriptId ? getProgramScript(activeScriptId) : null;

  if (top && top.score >= 0.82 && (margin >= 0.04 || top.score >= 0.92)) {
    return {
      intent: top.scriptId,
      scriptId: top.scriptId,
      confidence: top.score,
      parameters: {},
      continueCurrentScript: !!active && active.id === top.scriptId,
      needsConfirmation: false,
      source: 'catalog',
      candidates: candidates.slice(0, 3)
    };
  }

  if (active) {
    return {
      intent: 'continue-script',
      scriptId: active.id,
      confidence: 0.95,
      parameters: {},
      continueCurrentScript: true,
      needsConfirmation: false,
      source: 'active-script',
      candidates: candidates.slice(0, 3)
    };
  }

  return {
    intent: top ? top.scriptId : 'unknown',
    scriptId: top ? top.scriptId : null,
    confidence: top ? top.score : 0,
    parameters: {},
    continueCurrentScript: false,
    needsConfirmation: !!top,
    source: 'catalog',
    candidates: candidates.slice(0, 3)
  };
}

function compactContext(context) {
  const src = context && typeof context === 'object' ? context : {};
  return {
    blueprintId: String(src.blueprintId || '').slice(0, 100),
    phase: String(src.phase || '').slice(0, 80),
    activeScriptId: String(src.activeScriptId || '').slice(0, 100),
    selectedNode: src.selectedNode && typeof src.selectedNode === 'object'
      ? {
          id: String(src.selectedNode.id || '').slice(0, 100),
          type: String(src.selectedNode.type || '').slice(0, 50),
          name: String(src.selectedNode.name || '').slice(0, 160)
        }
      : null,
    blueprintSummary: String(src.blueprintSummary || '').slice(0, 3000)
  };
}

function validateAgentClassification(value) {
  const src = value && typeof value === 'object' ? value : {};
  const scriptId = String(src.scriptId || '').trim();
  if (scriptId && !getProgramScript(scriptId)) return null;
  const confidence = Math.max(0, Math.min(1, Number(src.confidence) || 0));
  return {
    intent: String(src.intent || (scriptId || 'unknown')).slice(0, 100),
    scriptId: scriptId || null,
    confidence,
    parameters: src.parameters && typeof src.parameters === 'object'
      ? src.parameters
      : {},
    continueCurrentScript: !!src.continueCurrentScript,
    needsConfirmation: confidence >= 0.55 && confidence < 0.8,
    source: 'agent'
  };
}

async function classifyWithAgent(promptService, message, context, candidates) {
  if (!promptService || typeof promptService.generateJson !== 'function') return null;
  const scripts = listProgramScripts().map((script) => ({
    id: script.id,
    description: script.description,
    parameters: script.parameters
  }));
  const generated = await promptService.generateJson(
    [
      'Tu routes une demande vers un script déclaratif de conception logicielle.',
      'Réponds uniquement en JSON.',
      '{"intent":"...","scriptId":"id connu ou null","confidence":0.0,"parameters":{},"continueCurrentScript":false}',
      'N’invente jamais de scriptId. Utilise null si aucun script ne convient.',
      `Scripts: ${JSON.stringify(scripts)}`,
      `Contexte: ${JSON.stringify(compactContext(context))}`,
      `Candidats lexicaux: ${JSON.stringify(candidates || [])}`,
      `Demande: ${String(message || '').slice(0, 4000)}`
    ].join('\n'),
    { max_tokens: 700, temperature: 0.1 },
    { retries: 1, validate: validateAgentClassification }
  );
  return generated && generated.success ? generated.data : null;
}

function safeDraftId(value) {
  const slug = normalizeText(value)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5)
    .join('-')
    .slice(0, 60);
  return `draft.${slug || 'script'}`;
}

function normalizeDraftScript(value, message) {
  const src = value && typeof value === 'object' ? value : {};
  return {
    id: safeDraftId(src.id || src.label || message),
    version: 1,
    kind: src.kind === 'main' ? 'main' : 'mini',
    status: 'draft',
    label: String(src.label || 'Script proposé').slice(0, 120),
    description: String(src.description || message || '').slice(0, 500),
    routing: {
      keywords: Array.isArray(src.routing && src.routing.keywords)
        ? src.routing.keywords.map((item) => String(item).slice(0, 100)).slice(0, 10)
        : [],
      examples: [String(message || '').slice(0, 500)]
    },
    requiredContext: Array.isArray(src.requiredContext)
      ? src.requiredContext.map((item) => String(item).slice(0, 80)).slice(0, 10)
      : ['blueprintId'],
    parameters: src.parameters && typeof src.parameters === 'object' ? src.parameters : {},
    steps: Array.isArray(src.steps) ? src.steps.slice(0, 20) : [],
    outputContract: src.outputContract && typeof src.outputContract === 'object'
      ? src.outputContract
      : {}
  };
}

async function proposeDraftScript(promptService, message, context) {
  if (!promptService || typeof promptService.generateJson !== 'function') return null;
  const knownIds = listProgramScripts().map((script) => script.id);
  const generated = await promptService.generateJson(
    [
      'Tu conçois un script conversationnel déclaratif temporaire.',
      'Il ne contient jamais de code, commande système, URL ou accès disque.',
      'Réponds uniquement avec un objet JSON de script.',
      `Types d’étape autorisés: ${STEP_TYPES.join(', ')}`,
      `Opérations autorisées: ${OPERATION_TYPES.join(', ')}`,
      `Scripts appelables: ${knownIds.join(', ')}`,
      'Chaque modification doit être suivie ou précédée d’une étape approval.',
      'Maximum 12 étapes.',
      `Contexte: ${JSON.stringify(compactContext(context))}`,
      `Demande: ${String(message || '').slice(0, 4000)}`
    ].join('\n'),
    { max_tokens: 1400, temperature: 0.2 },
    {
      retries: 1,
      validate: (data) => {
        const draft = normalizeDraftScript(data, message);
        const validation = validateProgramScript(draft);
        return validation.valid ? draft : null;
      }
    }
  );
  return generated && generated.success ? generated.data : null;
}

async function routeProgramRequest(options = {}) {
  const message = String(options.message || '').trim();
  if (!message) throw new Error('Demande requise');
  const context = compactContext(options.context);
  const initial = deterministicClassification(message, {
    activeScriptId: context.activeScriptId
  });
  if (initial.source === 'active-script' || (
    initial.source === 'catalog' &&
    initial.confidence >= 0.82 &&
    !initial.needsConfirmation
  )) {
    return initial;
  }

  const agentResult = await classifyWithAgent(
    options.promptService,
    message,
    context,
    initial.candidates
  );
  if (agentResult && agentResult.scriptId && agentResult.confidence >= 0.55) {
    return { ...agentResult, candidates: initial.candidates };
  }

  const draftScript = await proposeDraftScript(options.promptService, message, context);
  return {
    intent: 'script-builder',
    scriptId: null,
    confidence: agentResult ? agentResult.confidence : initial.confidence,
    parameters: agentResult ? agentResult.parameters : {},
    continueCurrentScript: false,
    needsConfirmation: true,
    source: draftScript ? 'script-builder' : 'fallback',
    candidates: initial.candidates,
    draftScript,
    message: draftScript
      ? 'Aucun script publié ne correspond. Un script temporaire est proposé.'
      : 'Aucun script publié ne correspond et l’agent de création est indisponible.'
  };
}

module.exports = {
  normalizeText,
  rankProgramScripts,
  deterministicClassification,
  validateAgentClassification,
  normalizeDraftScript,
  classifyWithAgent,
  proposeDraftScript,
  routeProgramRequest
};
