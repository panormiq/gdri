/**
 * Charte d’un projet HTML : copie d’un preset, import / export JSON.
 */

import {
  clonePresetTheme,
  normalizeTheme,
  presetOf,
  THEME_PRESETS
} from './htmlTheme.js?v=1';

export const CHARTE_KIND = 'gdri-charte';
export const CHARTE_VERSION = 1;
export const CATALOG_KEY = 'gdri-html-charte-presets';

export function defaultCharte() {
  return { presetId: 'sombre', theme: clonePresetTheme('sombre') };
}

export function normalizeCharte(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const nested = src.charte && typeof src.charte === 'object' ? src.charte : src;
  const presetId = String(nested.presetId || nested.id || '').trim() || 'sombre';
  const known = THEME_PRESETS.some((p) => p.id === presetId) || /^import-/.test(presetId);
  return {
    presetId: known ? presetId : 'sombre',
    theme: nested.theme ? normalizeTheme(nested.theme) : clonePresetTheme(presetId)
  };
}

export function applyPreset(charte, presetId, extras) {
  const extra = (extras || []).find((p) => p && p.id === String(presetId || '').trim());
  if (extra) {
    return { presetId: extra.id, theme: normalizeTheme(extra.theme) };
  }
  const p = presetOf(presetId);
  return { presetId: p.id, theme: clonePresetTheme(p.id) };
}

export function packCharte(charte, name) {
  const c = normalizeCharte(charte);
  const label = String(name || '').trim() || presetOf(c.presetId).label;
  return {
    kind: CHARTE_KIND,
    version: CHARTE_VERSION,
    name: label,
    presetId: c.presetId,
    theme: c.theme
  };
}

export function unpackCharte(raw) {
  let src = raw;
  if (typeof raw === 'string') {
    try { src = JSON.parse(raw); } catch (_) {
      return { ok: false, error: 'JSON invalide' };
    }
  }
  if (!src || typeof src !== 'object') return { ok: false, error: 'Fichier vide' };
  const kind = String(src.kind || '').trim();
  if (kind && kind !== CHARTE_KIND) {
    return { ok: false, error: 'Ce fichier n’est pas une charte GDRI' };
  }
  const theme = src.theme || src;
  if (!theme || typeof theme !== 'object') return { ok: false, error: 'Pas de thème' };
  const name = String(src.name || '').trim();
  const charte = normalizeCharte({
    presetId: src.presetId || 'import',
    theme
  });
  if (!kind && !src.theme && !src.primary && !theme.primary) {
    return { ok: false, error: 'Charte incomplète' };
  }
  return { ok: true, charte, name };
}

export function charteOfProject(project) {
  return normalizeCharte(project && project.charte);
}

export function setProjectCharte(project, charte) {
  const next = JSON.parse(JSON.stringify(project && typeof project === 'object' ? project : {}));
  next.charte = normalizeCharte(charte);
  return next;
}

export function charteOfTemplate(template) {
  const gs = template && template.generalStyles;
  if (gs && gs.crudProject) return normalizeCharte(gs.crudProject.charte);
  if (gs && gs.htmlCharte) return normalizeCharte(gs.htmlCharte);
  return defaultCharte();
}

function storeOf(storage) {
  return storage || (typeof localStorage !== 'undefined' ? localStorage : null);
}

export function extraPresets(storage) {
  const store = storeOf(storage);
  if (!store || typeof store.getItem !== 'function') return [];
  try {
    const raw = JSON.parse(store.getItem(CATALOG_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.map((row, i) => {
      const id = String((row && row.id) || 'import-' + i);
      return {
        id,
        label: String((row && row.label) || 'Importé'),
        hint: 'Importé',
        imported: true,
        theme: normalizeTheme(row && row.theme)
      };
    }).filter((p) => p.id);
  } catch (_) {
    return [];
  }
}

export function saveExtraPreset(preset, storage) {
  const store = storeOf(storage);
  const list = extraPresets(store);
  const id = String((preset && preset.id) || '').trim() || ('import-' + Date.now());
  const next = {
    id,
    label: String((preset && preset.label) || 'Importé').trim() || 'Importé',
    theme: normalizeTheme(preset && preset.theme)
  };
  const i = list.findIndex((p) => p.id === id);
  if (i >= 0) list[i] = next;
  else list.push(next);
  if (store && typeof store.setItem === 'function') {
    try { store.setItem(CATALOG_KEY, JSON.stringify(list)); } catch (_) { /* ignore */ }
  }
  return next;
}

export function allPresets(storage) {
  return THEME_PRESETS.concat(extraPresets(storage));
}

export function importIdOf(name) {
  const base = String(name || 'import')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'import';
  return 'import-' + base;
}
