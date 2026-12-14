/**
 * Palettes de l’éditeur HTML.
 * Ruban du haut (type Word) ≠ arbre Explorateur à gauche.
 */

export const PALETTE_DOCKS = [
  { id: 'top', label: 'Ruban' },
  { id: 'left', label: 'Gauche' },
  { id: 'right', label: 'Droite' }
];

export const HTML_PALETTES = [
  { id: 'format', label: 'Accueil', dock: 'top', hint: 'Mise en forme du texte' },
  { id: 'elements', label: 'Blocs', dock: 'top', hint: 'Blocs à poser dans la page' },
  { id: 'view', label: 'Affichage', dock: 'top', hint: 'Guides de mise en page' },
  { id: 'explorer', label: 'Explorateur', dock: 'left', hint: 'Pages, zone, variantes et blocs' },
  {
    id: 'inspector',
    label: 'Inspecteur',
    dock: 'right',
    hint: 'Propriétés, dimensions, placement, style et données'
  }
];

export const DEFAULT_HIDDEN = [];

export const LEGACY_RIGHT_PALETTES = [
  'configuration', 'attributs', 'dimension', 'display', 'variables', 'guides', 'magnet', 'styles'
];

export const DEFAULT_ACTIVE = {
  top: 'format',
  left: 'explorer',
  right: 'inspector'
};

export function dockOf(id) {
  const want = String(id || '').trim();
  return PALETTE_DOCKS.find((d) => d.id === want) || PALETTE_DOCKS[0];
}

export function paletteOf(id) {
  const raw = String(id || '').trim();
  const want = LEGACY_RIGHT_PALETTES.indexOf(raw) >= 0 ? 'inspector' : raw;
  return HTML_PALETTES.find((p) => p.id === want) || null;
}

export function palettesOfDock(dock, opts) {
  const want = dockOf(dock).id;
  const crud = !!(opts && opts.crud);
  return HTML_PALETTES.filter((p) => {
    if (p.dock !== want) return false;
    if (p.crud && !crud) return false;
    return true;
  });
}

export function isPaletteOn(id, hidden) {
  const list = Array.isArray(hidden) ? hidden : [];
  return list.indexOf(String(id || '')) < 0;
}

export function visibleOfDock(dock, hidden, opts) {
  return palettesOfDock(dock, opts).filter((p) => isPaletteOn(p.id, hidden));
}

export function fallbackActive(dock, hidden, opts, prefer) {
  const visible = visibleOfDock(dock, hidden, opts);
  if (!visible.length) return '';
  const want = String(prefer || '').trim();
  if (want && visible.some((p) => p.id === want)) return want;
  const def = DEFAULT_ACTIVE[dockOf(dock).id];
  if (def && visible.some((p) => p.id === def)) return def;
  return visible[0].id;
}
