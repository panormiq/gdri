/**
 * Raisonnement du programmeur, séparé du JSON, au fil des jetons.
 * Fichier : backend/core/project/codeReason.js
 */

const MARK = '<<<JSON>>>';

function createReasonStream(onThinking) {
  let raw = '';
  let sent = 0;
  let text = '';
  let closed = false;

  function emit(piece) {
    if (!piece) return;
    text += piece;
    if (typeof onThinking === 'function') onThinking(piece);
  }

  function push(token) {
    if (closed) return;
    raw += String(token || '');
    const markAt = raw.indexOf(MARK);
    if (markAt >= 0) {
      emit(raw.slice(sent, markAt));
      closed = true;
      return;
    }
    const braceAt = raw.indexOf('{');
    if (braceAt >= 0) {
      emit(raw.slice(sent, braceAt));
      closed = true;
      return;
    }
    const safe = raw.length - (MARK.length - 1);
    if (safe > sent) {
      emit(raw.slice(sent, safe));
      sent = safe;
    }
  }

  function finish() {
    return text.trim();
  }

  return { push, finish };
}

module.exports = { MARK, createReasonStream };
