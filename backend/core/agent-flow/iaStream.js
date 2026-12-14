/**
 * Sépare la décision (sortie Suite) de la réflexion (sortie Stream).
 * Fichier : backend/core/agent-flow/iaStream.js
 */

function splitIaAnswer(raw, thinking) {
  const text = String(raw || '').trim();
  const thought = String(thinking || '').trim();
  const lines = text.split('\n');
  const reasonAt = lines.findIndex((line) => /^raison\s*:/i.test(String(line || '').trim()));
  if (reasonAt >= 0) {
    const reason = String(lines[reasonAt] || '').replace(/^raison\s*:\s*/i, '').trim();
    const decision = lines.filter((_, index) => index !== reasonAt).join('\n').trim();
    const stream = [thought, reason].filter(Boolean).join('\n');
    return { response: decision || text, stream };
  }
  if (thought && thought !== text) return { response: text, stream: thought };
  return { response: text, stream: thought && thought === text ? '' : thought };
}

module.exports = { splitIaAnswer };
