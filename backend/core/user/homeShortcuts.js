/**
 * FICHIER : backend/core/user/homeShortcuts.js
 * RÔLE : Normalise la liste d'apps favorites affichées sur l'accueil.
 */

const MAX_HOME_SHORTCUTS = 8;
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,39}$/;

function sanitizeHomeShortcutIds(value) {
  const list = Array.isArray(value) ? value : [];
  const out = [];
  const seen = new Set();
  for (const raw of list) {
    const id = String(raw == null ? '' : raw).trim().toLowerCase();
    if (!ID_PATTERN.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_HOME_SHORTCUTS) break;
  }
  return out;
}

function readHomeShortcuts(user) {
  const raw = user && user.homeAppShortcuts;
  const configured = Array.isArray(raw);
  return {
    ids: configured ? sanitizeHomeShortcutIds(raw) : [],
    configured
  };
}

module.exports = {
  MAX_HOME_SHORTCUTS,
  sanitizeHomeShortcutIds,
  readHomeShortcuts
};
