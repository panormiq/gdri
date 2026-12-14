/**
 * Déclencheur « à l’ouverture » : app, page, hook — pas un cas spécial app-only.
 */

const OPEN_MODE_ALIASES = new Set(['open', 'load', 'mount', 'appear']);

const OPEN_SCOPES = [
  { id: 'app', label: 'App', description: 'À l’ouverture de l’application user.' },
  { id: 'page', label: 'Page', description: 'À l’ouverture d’une page du layout.' },
  { id: 'hook', label: 'Hook / zone', description: 'Quand un trou est monté (data, nav…).' }
];

function isOpenMode(mode) {
  return OPEN_MODE_ALIASES.has(String(mode || '').trim().toLowerCase());
}

function normalizeOpenScope(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'page' || s === 'pages') return 'page';
  if (s === 'hook' || s === 'zone' || s === 'surface') return 'hook';
  return 'app';
}

function openTargetOf(config, extra) {
  const cfg = config && typeof config === 'object' ? config : {};
  const add = extra && typeof extra === 'object' ? extra : {};
  return String(
    add.openTarget
    || add.pageId
    || add.hook
    || add.surface
    || cfg.openTarget
    || cfg.pageId
    || cfg.hookSurface
    || cfg.surface
    || ''
  ).trim();
}

function openScopeOf(config, extra) {
  const cfg = config && typeof config === 'object' ? config : {};
  const add = extra && typeof extra === 'object' ? extra : {};
  return normalizeOpenScope(add.openScope || add.scope || cfg.openScope || cfg.scope);
}

function triggerMatchesOpen(node, opts) {
  if (!node) return false;
  const cfg = node.config || {};
  const mode = String(cfg.mode || '').trim().toLowerCase();
  if (!isOpenMode(mode)) return false;
  const wantScope = openScopeOf(null, opts);
  const haveScope = openScopeOf(cfg);
  if (haveScope !== wantScope) return false;
  if (wantScope === 'app') return true;
  const wantTarget = openTargetOf(null, opts);
  const haveTarget = openTargetOf(cfg);
  if (!wantTarget) return !haveTarget;
  if (!haveTarget) return true;
  return haveTarget.toLowerCase() === wantTarget.toLowerCase();
}

module.exports = {
  OPEN_SCOPES,
  OPEN_MODE_ALIASES,
  isOpenMode,
  normalizeOpenScope,
  openScopeOf,
  openTargetOf,
  triggerMatchesOpen
};
