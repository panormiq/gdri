/**
 * Runs réellement en mémoire dans ce process Node.
 * Distinct des docs Mongo status=running (orphelins après un crash / restart).
 */

const byId = new Map();
const lastStreamById = new Map();
const STREAM_CAP = 12000;

function trimStream(text) {
  const s = String(text || '');
  return s.length > STREAM_CAP ? s.slice(s.length - STREAM_CAP) : s;
}

function capHead(text) {
  const s = String(text || '');
  return s.length > STREAM_CAP ? `${s.slice(0, STREAM_CAP)}…` : s;
}

function idOf(runId) {
  return String(runId == null ? '' : runId);
}

function register(run, extra = {}) {
  const id = idOf(run && run._id);
  if (!id) return null;
  const entry = {
    runId: id,
    flowId: String((run && run.flowId) || extra.flowId || ''),
    flowName: String((run && run.flowName) || extra.flowName || ''),
    entrepriseId: String((run && run.entrepriseId) || extra.entrepriseId || ''),
    triggerMode: String((run && run.triggerMode) || extra.triggerMode || ''),
    startedAt: (run && run.startedAt) || new Date(),
    cancelled: false
  };
  byId.set(id, entry);
  return entry;
}

function requestCancel(runId) {
  const entry = byId.get(idOf(runId));
  if (!entry) return false;
  entry.cancelled = true;
  return true;
}

function isCancelled(runId) {
  const entry = byId.get(idOf(runId));
  return !!(entry && entry.cancelled);
}

function isFlowLive(flowId) {
  const fid = String(flowId || '');
  if (!fid) return false;
  for (const entry of byId.values()) {
    if (entry.flowId === fid) return true;
  }
  return false;
}

function unregister(runId) {
  const id = idOf(runId);
  const entry = byId.get(id);
  if (entry && entry.ia && (entry.ia.text || entry.ia.thinking || entry.ia.sent)) {
    lastStreamById.set(id, { ...entry.ia, live: false });
    while (lastStreamById.size > 30) {
      const first = lastStreamById.keys().next().value;
      lastStreamById.delete(first);
    }
  }
  byId.delete(id);
}

function beginIaStream(runId, meta = {}) {
  const entry = byId.get(idOf(runId));
  if (!entry) return null;
  entry.ia = {
    nodeId: String(meta.nodeId || ''),
    name: String(meta.name || 'IA'),
    text: '',
    thinking: '',
    sent: capHead(meta.sent),
    live: true
  };
  return entry.ia;
}

function appendIaStream(runId, chunk, kind) {
  const entry = byId.get(idOf(runId));
  if (!entry) return;
  if (!entry.ia) beginIaStream(runId, {});
  const piece = String(chunk || '');
  if (!piece || !entry.ia) return;
  if (kind === 'thinking') entry.ia.thinking = trimStream(entry.ia.thinking + piece);
  else entry.ia.text = trimStream(entry.ia.text + piece);
}

function bindGenerate(runId, meta, options) {
  if (!options || typeof options !== 'object') return options;
  beginIaStream(runId, meta);
  const prevChunk = options.onChunk;
  const prevThink = options.onThinking;
  const prevStatus = options.onStatus;
  options.onChunk = (piece) => {
    appendIaStream(runId, piece, 'text');
    if (typeof prevChunk === 'function') prevChunk(piece);
  };
  options.onThinking = (piece) => {
    appendIaStream(runId, piece, 'thinking');
    if (typeof prevThink === 'function') prevThink(piece);
  };
  options.onStatus = (status) => {
    const label = String(status || '') === 'modele' ? 'Connexion au modèle…\n' : `${status}\n`;
    appendIaStream(runId, label, 'thinking');
    if (typeof prevStatus === 'function') prevStatus(status);
  };
  return options;
}

function iaStreamOf(runId) {
  const id = idOf(runId);
  const entry = byId.get(id);
  if (entry && entry.ia) return { ...entry.ia, live: true };
  const last = lastStreamById.get(id);
  return last ? { ...last, live: false } : null;
}

function list(filter = {}) {
  const entrepriseId = filter.entrepriseId != null && filter.entrepriseId !== ''
    ? String(filter.entrepriseId)
    : null;
  const includeCancelled = filter.includeCancelled === true;
  const out = [];
  for (const entry of byId.values()) {
    if (entrepriseId && entry.entrepriseId !== entrepriseId) continue;
    if (!includeCancelled && entry.cancelled) continue;
    const { ia, ...rest } = entry;
    out.push(rest);
  }
  out.sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt));
  return out;
}

function resetForTests() {
  byId.clear();
  lastStreamById.clear();
}

module.exports = {
  register,
  requestCancel,
  isCancelled,
  isFlowLive,
  unregister,
  list,
  beginIaStream,
  appendIaStream,
  bindGenerate,
  iaStreamOf,
  resetForTests
};
