/**
 * Ordre des lignes collection : plus ancienne → plus récente (nouveau à la fin).
 */

function createdAtMs(el) {
  if (!el || typeof el !== 'object') return 0;
  const t = el.createdAt || (el.values && el.values.createdAt);
  const n = t ? Date.parse(t) : NaN;
  if (Number.isFinite(n)) return n;
  const id = el._id;
  if (id && typeof id.getTimestamp === 'function') {
    try {
      const ms = id.getTimestamp().getTime();
      if (Number.isFinite(ms)) return ms;
    } catch (_) { /* id non ObjectId */ }
  }
  return 0;
}

function idKey(el) {
  if (!el) return '';
  const raw = el._id != null ? el._id : el.id;
  if (raw && typeof raw.toString === 'function') return String(raw);
  return String(raw || '');
}

function sortCollectionRows(rows) {
  return (Array.isArray(rows) ? rows.slice() : []).sort((a, b) => {
    const da = createdAtMs(a);
    const db = createdAtMs(b);
    if (da !== db) return da - db;
    return idKey(a).localeCompare(idKey(b));
  });
}

module.exports = { createdAtMs, sortCollectionRows };
