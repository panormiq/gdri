/**
 * Charte visuelle : tokens, normalisation, variables --viz-*.
 * Même forme que siteTheme (backend), pour l’éditeur HTML.
 */

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export const FONT_ENUM = [
  'Inter, Segoe UI, system-ui, sans-serif',
  'Georgia, Times New Roman, serif',
  'Arial, Helvetica, sans-serif',
  'ui-monospace, Consolas, monospace'
];

export const FONT_LABELS = {
  'Inter, Segoe UI, system-ui, sans-serif': 'Inter / système',
  'Georgia, Times New Roman, serif': 'Serif',
  'Arial, Helvetica, sans-serif': 'Arial',
  'ui-monospace, Consolas, monospace': 'Mono'
};

export const DEFAULTS = {
  brand: '',
  logoUrl: '',
  primary: '#7c3aed',
  secondary: '#0ea5e9',
  accent: '#f59e0b',
  background: '#0f172a',
  surface: '#111827',
  text: '#e2e8f0',
  muted: '#94a3b8',
  border: '#1f2937',
  success: '#059669',
  warning: '#d97706',
  danger: '#b91c1c',
  fontFamily: FONT_ENUM[0],
  headingFont: FONT_ENUM[0],
  titleSize: '1.75rem',
  subtitleSize: '1.2rem',
  bodySize: '1rem',
  lineHeight: '1.55',
  buttonRadius: '10px',
  buttonPadding: 'normal',
  fieldRadius: '8px',
  fieldBg: '#020617',
  cardRadius: '14px',
  spacing: 'comfortable',
  contentWidth: '1080px',
  shadow: 'soft'
};

export const COLOR_KEYS = [
  'primary', 'secondary', 'accent', 'background', 'surface',
  'text', 'muted', 'border', 'success', 'warning', 'danger', 'fieldBg'
];

export const THEME_GROUPS = [
  { id: 'identity', label: 'Identité' },
  { id: 'palette', label: 'Couleurs' },
  { id: 'type', label: 'Typographie' },
  { id: 'buttons', label: 'Boutons' },
  { id: 'fields', label: 'Champs' },
  { id: 'layout', label: 'Mise en page' }
];

export const CHARTE_TABS = [
  { id: 'preset', label: 'Preset' },
  ...THEME_GROUPS
];

export const THEME_FIELDS = [
  { key: 'brand', group: 'identity', label: 'Marque', type: 'text' },
  { key: 'logoUrl', group: 'identity', label: 'Logo (URL)', type: 'text' },
  { key: 'primary', group: 'palette', label: 'Principale', type: 'color' },
  { key: 'secondary', group: 'palette', label: 'Secondaire', type: 'color' },
  { key: 'accent', group: 'palette', label: 'Accent', type: 'color' },
  { key: 'background', group: 'palette', label: 'Fond', type: 'color' },
  { key: 'surface', group: 'palette', label: 'Surfaces', type: 'color' },
  { key: 'text', group: 'palette', label: 'Texte', type: 'color' },
  { key: 'muted', group: 'palette', label: 'Texte secondaire', type: 'color' },
  { key: 'border', group: 'palette', label: 'Bordures', type: 'color' },
  { key: 'success', group: 'palette', label: 'Succès', type: 'color' },
  { key: 'warning', group: 'palette', label: 'Alerte', type: 'color' },
  { key: 'danger', group: 'palette', label: 'Danger', type: 'color' },
  {
    key: 'fontFamily', group: 'type', label: 'Police texte', type: 'enum',
    enum: FONT_ENUM, enumLabels: FONT_LABELS
  },
  {
    key: 'headingFont', group: 'type', label: 'Police titres', type: 'enum',
    enum: FONT_ENUM, enumLabels: FONT_LABELS
  },
  {
    key: 'titleSize', group: 'type', label: 'Titre H1', type: 'enum',
    enum: ['1.5rem', '1.75rem', '2rem', '2.5rem'],
    enumLabels: { '1.5rem': 'M', '1.75rem': 'L', '2rem': 'XL', '2.5rem': 'XXL' }
  },
  {
    key: 'subtitleSize', group: 'type', label: 'Titre H2', type: 'enum',
    enum: ['1.05rem', '1.2rem', '1.4rem'],
    enumLabels: { '1.05rem': 'S', '1.2rem': 'M', '1.4rem': 'L' }
  },
  {
    key: 'bodySize', group: 'type', label: 'Corps', type: 'enum',
    enum: ['0.875rem', '1rem', '1.125rem'],
    enumLabels: { '0.875rem': 'S', '1rem': 'M', '1.125rem': 'L' }
  },
  {
    key: 'lineHeight', group: 'type', label: 'Interligne', type: 'enum',
    enum: ['1.4', '1.55', '1.7'],
    enumLabels: { '1.4': 'Serré', '1.55': 'Normal', '1.7': 'Aéré' }
  },
  {
    key: 'buttonRadius', group: 'buttons', label: 'Coins bouton', type: 'enum',
    enum: ['6px', '10px', '14px', '999px'],
    enumLabels: { '6px': 'Carré', '10px': 'Arrondi', '14px': 'Doux', '999px': 'Pilule' }
  },
  {
    key: 'buttonPadding', group: 'buttons', label: 'Taille bouton', type: 'enum',
    enum: ['compact', 'normal', 'large'],
    enumLabels: { compact: 'Compact', normal: 'Normal', large: 'Large' }
  },
  {
    key: 'fieldRadius', group: 'fields', label: 'Coins champ', type: 'enum',
    enum: ['6px', '8px', '12px'],
    enumLabels: { '6px': 'Carré', '8px': 'Arrondi', '12px': 'Doux' }
  },
  { key: 'fieldBg', group: 'fields', label: 'Fond champ', type: 'color' },
  {
    key: 'cardRadius', group: 'layout', label: 'Coins cartes', type: 'enum',
    enum: ['8px', '14px', '20px'],
    enumLabels: { '8px': 'Serré', '14px': 'Normal', '20px': 'Doux' }
  },
  {
    key: 'spacing', group: 'layout', label: 'Espacement', type: 'enum',
    enum: ['compact', 'comfortable', 'roomy'],
    enumLabels: { compact: 'Compact', comfortable: 'Confortable', roomy: 'Aéré' }
  },
  {
    key: 'contentWidth', group: 'layout', label: 'Largeur contenu', type: 'enum',
    enum: ['720px', '960px', '1080px', '100%'],
    enumLabels: { '720px': 'Étroit', '960px': 'Lecture', '1080px': 'Standard', '100%': 'Pleine page' }
  },
  {
    key: 'shadow', group: 'layout', label: 'Ombre', type: 'enum',
    enum: ['none', 'soft', 'strong'],
    enumLabels: { none: 'Aucune', soft: 'Douce', strong: 'Marquée' }
  }
];

const BUTTON_PAD = {
  compact: { y: '8px', x: '12px' },
  normal: { y: '10px', x: '16px' },
  large: { y: '12px', x: '22px' }
};

const SPACE = { compact: '12px', comfortable: '20px', roomy: '28px' };
const SHADOW = {
  none: 'none',
  soft: '0 8px 24px rgba(15,23,42,.18)',
  strong: '0 18px 40px rgba(0,0,0,.35)'
};

function pickHex(raw, fallback) {
  const v = String(raw || '').trim();
  if (!HEX.test(v)) return fallback;
  return v.length === 4
    ? '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]
    : v;
}

function pickEnum(raw, allowed, fallback) {
  const v = String(raw || '').trim();
  return allowed.indexOf(v) >= 0 ? v : fallback;
}

function bagOf(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const nested = raw.theme && typeof raw.theme === 'object' ? raw.theme : {};
  const colors = raw.colors && typeof raw.colors === 'object' ? raw.colors : {};
  return Object.assign({}, DEFAULTS, nested, colors, raw);
}

export function normalizeTheme(raw) {
  const src = bagOf(raw);
  const out = Object.assign({}, DEFAULTS);
  COLOR_KEYS.forEach((key) => {
    out[key] = pickHex(src[key], DEFAULTS[key]);
  });
  out.brand = String(src.brand || '').trim();
  out.logoUrl = String(src.logoUrl || '').trim();
  out.fontFamily = pickEnum(src.fontFamily, FONT_ENUM, DEFAULTS.fontFamily);
  out.headingFont = pickEnum(src.headingFont, FONT_ENUM, DEFAULTS.headingFont);
  out.titleSize = pickEnum(src.titleSize, ['1.5rem', '1.75rem', '2rem', '2.5rem'], DEFAULTS.titleSize);
  out.subtitleSize = pickEnum(src.subtitleSize, ['1.05rem', '1.2rem', '1.4rem'], DEFAULTS.subtitleSize);
  out.bodySize = pickEnum(src.bodySize, ['0.875rem', '1rem', '1.125rem'], DEFAULTS.bodySize);
  out.lineHeight = pickEnum(src.lineHeight, ['1.4', '1.55', '1.7'], DEFAULTS.lineHeight);
  out.buttonRadius = pickEnum(src.buttonRadius, ['6px', '10px', '14px', '999px'], DEFAULTS.buttonRadius);
  out.buttonPadding = pickEnum(src.buttonPadding, ['compact', 'normal', 'large'], DEFAULTS.buttonPadding);
  out.fieldRadius = pickEnum(src.fieldRadius, ['6px', '8px', '12px'], DEFAULTS.fieldRadius);
  out.cardRadius = pickEnum(src.cardRadius, ['8px', '14px', '20px'], DEFAULTS.cardRadius);
  out.spacing = pickEnum(src.spacing, ['compact', 'comfortable', 'roomy'], DEFAULTS.spacing);
  out.contentWidth = pickEnum(src.contentWidth, ['720px', '960px', '1080px', '100%'], DEFAULTS.contentWidth);
  out.shadow = pickEnum(src.shadow, ['none', 'soft', 'strong'], DEFAULTS.shadow);
  return out;
}

export function cssVars(theme) {
  const t = normalizeTheme(theme);
  const pad = BUTTON_PAD[t.buttonPadding] || BUTTON_PAD.normal;
  return [
    `--viz-primary:${t.primary}`,
    `--viz-secondary:${t.secondary}`,
    `--viz-accent:${t.accent}`,
    `--viz-bg:${t.background}`,
    `--viz-surface:${t.surface}`,
    `--viz-text:${t.text}`,
    `--viz-muted:${t.muted}`,
    `--viz-border:${t.border}`,
    `--viz-success:${t.success}`,
    `--viz-warning:${t.warning}`,
    `--viz-danger:${t.danger}`,
    `--viz-font:${t.fontFamily}`,
    `--viz-font-title:${t.headingFont}`,
    `--viz-h1:${t.titleSize}`,
    `--viz-h2:${t.subtitleSize}`,
    `--viz-body:${t.bodySize}`,
    `--viz-line:${t.lineHeight}`,
    `--viz-radius:${t.cardRadius}`,
    `--viz-radius-btn:${t.buttonRadius}`,
    `--viz-radius-field:${t.fieldRadius}`,
    `--viz-btn-pad-y:${pad.y}`,
    `--viz-btn-pad-x:${pad.x}`,
    `--viz-field-bg:${t.fieldBg}`,
    `--viz-space:${SPACE[t.spacing] || SPACE.comfortable}`,
    `--viz-maxw:${t.contentWidth}`,
    `--viz-shadow:${SHADOW[t.shadow] || SHADOW.soft}`
  ].join(';');
}

const THEME_SCOPE = 'html,body,.agent-run-viz,.agent-viz-layout,.agent-viz-page,.viz-collection';

export function themeCss(theme) {
  return THEME_SCOPE + '{' + cssVars(theme) + '}';
}

export function themesEqual(a, b) {
  return JSON.stringify(normalizeTheme(a)) === JSON.stringify(normalizeTheme(b));
}

const CLAIR = {
  primary: '#2563eb',
  secondary: '#0284c7',
  accent: '#d97706',
  background: '#f8fafc',
  surface: '#ffffff',
  text: '#0f172a',
  muted: '#64748b',
  border: '#e2e8f0',
  success: '#059669',
  warning: '#d97706',
  danger: '#b91c1c',
  fieldBg: '#ffffff',
  shadow: 'none'
};

const COMPACT = {
  titleSize: '1.5rem',
  subtitleSize: '1.05rem',
  bodySize: '0.875rem',
  lineHeight: '1.4',
  buttonRadius: '6px',
  buttonPadding: 'compact',
  fieldRadius: '6px',
  cardRadius: '8px',
  spacing: 'compact'
};

export const THEME_PRESETS = [
  { id: 'sombre', label: 'Sombre', hint: 'Violet, fond nuit', theme: normalizeTheme(DEFAULTS) },
  { id: 'clair', label: 'Clair', hint: 'Bleu, fond clair', theme: normalizeTheme(CLAIR) },
  { id: 'compact', label: 'Compact', hint: 'Sombre, serré', theme: normalizeTheme(COMPACT) }
];

export function presetOf(id) {
  const want = String(id || '').trim();
  return THEME_PRESETS.find((p) => p.id === want) || THEME_PRESETS[0];
}

export function clonePresetTheme(id) {
  return normalizeTheme(presetOf(id).theme);
}
