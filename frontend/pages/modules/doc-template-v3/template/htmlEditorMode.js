/**
 * Vues de l’éditeur HTML : Canevas (page) ou Charte (projet).
 * Pas un onglet d’inspecteur : on bascule tout l’espace de travail.
 */

export const EDITOR_VIEWS = [
  { id: 'canevas', label: 'Canevas', hint: 'Page, blocs, palettes' },
  { id: 'charte', label: 'Charte', hint: 'Typo, couleurs, boutons du projet' }
];

export const DEFAULT_VIEW = EDITOR_VIEWS[0];

export function viewOf(id) {
  const want = String(id || '').trim();
  return EDITOR_VIEWS.find((item) => item.id === want) || DEFAULT_VIEW;
}

export function renderViewBar(host, current, onChange) {
  if (!host) return;
  host.className = 'html-editor-views';
  host.setAttribute('role', 'tablist');
  host.setAttribute('aria-label', 'Vue éditeur');
  host.innerHTML = '';
  const active = viewOf(current).id;
  EDITOR_VIEWS.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-selected', item.id === active ? 'true' : 'false');
    btn.className = 'html-editor-view' + (item.id === active ? ' is-active' : '');
    btn.textContent = item.label;
    btn.title = item.hint || item.label;
    btn.onclick = () => {
      if (onChange) onChange(item.id);
    };
    host.appendChild(btn);
  });
}

export function applyViewChrome(ui, id) {
  const view = viewOf(id);
  const charte = view.id === 'charte';
  if (ui && ui.wrap) ui.wrap.setAttribute('data-view', view.id);
  if (ui && ui.format) ui.format.hidden = charte;
  if (ui && ui.body) ui.body.hidden = charte;
  if (ui && ui.charte) ui.charte.hidden = !charte;
  return view;
}
