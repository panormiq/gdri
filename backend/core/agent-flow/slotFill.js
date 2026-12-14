/**
 * Remplit les {{slots}} d’un HTML de production (y compris alias.champ).
 */

const SLOT_RE = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;

function valueAt(bag, key) {
  if (!bag || typeof bag !== 'object') return null;
  const k = String(key || '').trim();
  if (!k) return null;
  if (Object.prototype.hasOwnProperty.call(bag, k) && bag[k] != null) return bag[k];
  if (k.indexOf('.') === -1) return null;
  let cur = bag;
  const parts = k.split('.');
  for (let i = 0; i < parts.length; i += 1) {
    if (cur == null || typeof cur !== 'object') return null;
    cur = cur[parts[i]];
  }
  return cur == null ? null : cur;
}

function fillSlots(html, locals) {
  const bag = locals && typeof locals === 'object' ? locals : {};
  return String(html || '').replace(SLOT_RE, (_, key) => {
    const v = valueAt(bag, key);
    return v == null ? '' : String(v);
  });
}

module.exports = { SLOT_RE, valueAt, fillSlots };
