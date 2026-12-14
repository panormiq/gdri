/**
 * Vue Charte : onglets (preset, couleurs, typo…) + aperçu.
 */

import {
  allPresets,
  applyPreset,
  packCharte,
  unpackCharte,
  importIdOf,
  saveExtraPreset
} from './htmlCharte.js?v=1';
import { CHARTE_TABS, THEME_FIELDS, THEME_GROUPS, themesEqual } from './htmlTheme.js?v=2';
import { fieldControl, labeledField, selectField, propGrid } from './htmlPropFields.js?v=1';

export { CHARTE_TABS };

const COLOR_CLUSTERS = [
  { label: 'Marque', keys: ['primary', 'secondary', 'accent'] },
  { label: 'Fonds', keys: ['background', 'surface', 'border'] },
  { label: 'Texte', keys: ['text', 'muted'] },
  { label: 'États', keys: ['success', 'warning', 'danger'] }
];

const GROUP_HINT = {
  identity: 'Nom et logo repris dans l’en-tête des pages.',
  type: 'Polices et tailles pour titres et texte courant.',
  buttons: 'Forme et taille des boutons sur toutes les pages.',
  fields: 'Champs de formulaire (coins et fond).',
  layout: 'Cartes, largeur de contenu et densité.'
};

function tabOf(id) {
  const want = String(id || '').trim();
  return CHARTE_TABS.find((t) => t.id === want) || CHARTE_TABS[0];
}

function optionsOf(field) {
  return (field.enum || []).map((id) => ({
    id,
    label: (field.enumLabels && field.enumLabels[id]) || id
  }));
}

function downloadJson(name, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = String(name || 'charte') + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 800);
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Lecture impossible'));
    reader.readAsText(file);
  });
}

function block(title, hint) {
  const section = document.createElement('section');
  section.className = 'html-charte-block';
  const h = document.createElement('h3');
  h.textContent = title;
  section.appendChild(h);
  if (hint) {
    const p = document.createElement('p');
    p.className = 'html-charte-hint';
    p.textContent = hint;
    section.appendChild(p);
  }
  return section;
}

function paintPreview(box, theme) {
  if (!box || !theme) return;
  const t = theme;
  box.style.background = t.background || '#0f172a';
  box.style.color = t.text || '#e2e8f0';
  box.style.fontFamily = t.fontFamily || 'sans-serif';
  const title = box.querySelector('.html-charte-preview-title');
  if (title) {
    title.style.fontFamily = t.headingFont || t.fontFamily || 'sans-serif';
    title.style.fontSize = t.titleSize || '1.75rem';
    title.style.lineHeight = t.lineHeight || '1.55';
  }
  const body = box.querySelector('.html-charte-preview-body');
  if (body) {
    body.style.color = t.muted || t.text;
    body.style.fontSize = t.bodySize || '1rem';
  }
  const btn = box.querySelector('.html-charte-preview-btn');
  if (btn) {
    btn.style.background = t.primary || '#7c3aed';
    btn.style.borderRadius = t.buttonRadius || '10px';
  }
  const ghost = box.querySelector('.html-charte-preview-ghost');
  if (ghost) {
    ghost.style.background = t.surface || '#111827';
    ghost.style.color = t.text || '#e2e8f0';
    ghost.style.borderColor = t.border || '#1f2937';
    ghost.style.borderRadius = t.buttonRadius || '10px';
  }
  const field = box.querySelector('.html-charte-preview-field');
  if (field) {
    field.style.background = t.fieldBg || t.surface || '#020617';
    field.style.borderColor = t.border || '#1f2937';
    field.style.color = t.text || '#e2e8f0';
    field.style.borderRadius = t.fieldRadius || '8px';
  }
}

function renderPreview(theme) {
  const box = document.createElement('div');
  box.className = 'html-charte-preview';
  box.innerHTML = '<p class="html-charte-preview-kicker">Aperçu</p>'
    + '<h2 class="html-charte-preview-title">Titre de page</h2>'
    + '<p class="html-charte-preview-body">Texte courant. Les boutons et champs suivent la charte.</p>'
    + '<div class="html-charte-preview-row">'
    + '<button type="button" class="html-charte-preview-btn" tabindex="-1">Bouton</button>'
    + '<button type="button" class="html-charte-preview-ghost" tabindex="-1">Secondaire</button>'
    + '<input class="html-charte-preview-field" value="Champ" readonly tabindex="-1">'
    + '</div>';
  paintPreview(box, theme);
  return box;
}

function emitField(state, onChange, preview, key, value) {
  state.theme = Object.assign({}, state.theme, { [key]: value });
  paintPreview(preview, state.theme);
  if (onChange) onChange({ presetId: state.presetId, theme: state.theme }, { persist: true, paint: false });
}

function renderField(field, state, onChange, preview) {
  const current = state.theme[field.key];
  const onInput = (value) => emitField(state, onChange, preview, field.key, value);
  if (field.type === 'enum') {
    const cell = selectField(field.label, current, optionsOf(field), onInput);
    cell.classList.remove('html-prop-field-span');
    return cell;
  }
  return labeledField(field.label, fieldControl(field, current, onInput), field.type === 'text');
}

function renderPresetTab(host, charte, theme, opts, presets, origin) {
  const pick = block('Choisir un preset', 'Copie dans ce projet. Les autres projets ne changent pas.');
  const chips = document.createElement('div');
  chips.className = 'html-charte-presets';
  presets.forEach((p) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'html-charte-preset' + (p.id === charte.presetId ? ' is-active' : '');
    const lab = document.createElement('span');
    lab.className = 'html-charte-preset-name';
    lab.textContent = p.label;
    const hint = document.createElement('span');
    hint.className = 'html-charte-preset-hint';
    hint.textContent = p.hint || '';
    const sw = document.createElement('span');
    sw.className = 'html-charte-preset-swatch';
    const t = p.theme || {};
    sw.style.background = t.primary || '#7c3aed';
    sw.style.boxShadow = 'inset 0 0 0 10px ' + (t.background || '#0f172a');
    btn.appendChild(sw);
    btn.appendChild(lab);
    if (p.hint) btn.appendChild(hint);
    btn.onclick = () => {
      if (opts.onChange) opts.onChange(applyPreset(charte, p.id, presets), { persist: true, paint: true });
    };
    chips.appendChild(btn);
  });
  pick.appendChild(chips);
  const reset = document.createElement('button');
  reset.type = 'button';
  reset.className = 'html-charte-reset';
  reset.textContent = 'Revenir au preset';
  reset.disabled = !!(origin && themesEqual(theme, origin.theme));
  reset.onclick = () => {
    if (!origin || !opts.onChange) return;
    opts.onChange(applyPreset(charte, origin.id, presets), { persist: true, paint: true });
  };
  pick.appendChild(reset);
  host.appendChild(pick);

  const files = block('Fichier', 'Même format pour charger une charte d’ailleurs plus tard.');
  const row = document.createElement('div');
  row.className = 'html-charte-file-row';
  const exp = document.createElement('button');
  exp.type = 'button';
  exp.className = 'html-charte-file-btn';
  exp.textContent = 'Exporter JSON';
  exp.onclick = () => {
    const packed = packCharte(charte, origin && origin.label);
    downloadJson(packed.name || 'charte', packed);
  };
  const impLab = document.createElement('label');
  impLab.className = 'html-charte-import';
  impLab.textContent = 'Importer JSON';
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = 'application/json,.json';
  file.onchange = async () => {
    const picked = file.files && file.files[0];
    file.value = '';
    if (!picked) return;
    try {
      const parsed = unpackCharte(await readFile(picked));
      if (!parsed.ok) {
        alert(parsed.error);
        return;
      }
      const saved = saveExtraPreset({
        id: importIdOf(parsed.name || picked.name.replace(/\.json$/i, '')),
        label: parsed.name || 'Importé',
        theme: parsed.charte.theme
      }, opts.storage);
      const next = applyPreset(charte, saved.id, allPresets(opts.storage));
      if (opts.onChange) opts.onChange(next, { persist: true, paint: true });
    } catch (err) {
      alert((err && err.message) || 'Import impossible');
    }
  };
  impLab.appendChild(file);
  row.appendChild(exp);
  row.appendChild(impLab);
  files.appendChild(row);
  host.appendChild(files);
}

function renderPaletteTab(host, state, onChange, preview) {
  COLOR_CLUSTERS.forEach((cluster) => {
    const section = block(cluster.label);
    const grid = document.createElement('div');
    grid.className = 'html-charte-colors';
    cluster.keys.forEach((key) => {
      const field = THEME_FIELDS.find((f) => f.key === key);
      if (!field) return;
      const card = labeledField(field.label, fieldControl(field, state.theme[key], (value) => {
        emitField(state, onChange, preview, key, value);
      }), true);
      card.classList.add('html-charte-color');
      grid.appendChild(card);
    });
    section.appendChild(grid);
    host.appendChild(section);
  });
}

function renderGroupTab(host, groupId, state, onChange, preview) {
  const group = THEME_GROUPS.find((g) => g.id === groupId);
  const wrap = block(group ? group.label : '', GROUP_HINT[groupId] || '');
  const fields = THEME_FIELDS.filter((f) => f.group === groupId);
  const grid = propGrid();
  grid.classList.add('html-charte-fields');
  fields.forEach((field) => {
    grid.appendChild(renderField(field, state, onChange, preview));
  });
  wrap.appendChild(grid);
  host.appendChild(wrap);
}

export function renderChartePanel(host, charte, opts) {
  const o = opts || {};
  const state = {
    presetId: (charte && charte.presetId) || 'sombre',
    theme: Object.assign({}, (charte && charte.theme) || {})
  };
  const tab = tabOf(o.tab || host.dataset.charteTab).id;
  host.dataset.charteTab = tab;
  host.innerHTML = '';
  host.className = 'html-charte-panel';

  const head = document.createElement('header');
  head.className = 'html-charte-head';
  const title = document.createElement('h2');
  title.textContent = 'Charte du projet';
  const intro = document.createElement('p');
  intro.textContent = 'Une fois pour toutes les pages. Les blocs héritent, on ne les redessine pas.';
  head.appendChild(title);
  head.appendChild(intro);
  const preview = renderPreview(state.theme);
  head.appendChild(preview);
  host.appendChild(head);

  const tabs = document.createElement('div');
  tabs.className = 'html-charte-tabs';
  tabs.setAttribute('role', 'tablist');
  CHARTE_TABS.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', item.id === tab ? 'true' : 'false');
    btn.className = 'html-charte-tab' + (item.id === tab ? ' is-active' : '');
    btn.textContent = item.label;
    btn.onclick = () => {
      host.dataset.charteTab = item.id;
      renderChartePanel(host, state, Object.assign({}, o, { tab: item.id }));
    };
    tabs.appendChild(btn);
  });
  host.appendChild(tabs);

  const body = document.createElement('div');
  body.className = 'html-charte-body';
  const presets = allPresets(o.storage);
  const origin = presets.find((p) => p.id === state.presetId) || presets[0];
  if (tab === 'preset') renderPresetTab(body, state, state.theme, o, presets, origin);
  else if (tab === 'palette') renderPaletteTab(body, state, o.onChange, preview);
  else renderGroupTab(body, tab, state, o.onChange, preview);
  host.appendChild(body);
}
