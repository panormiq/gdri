/**
 * Aperçu device : icônes ordi / tablette / tel + largeur / hauteur px.
 * Hauteur vide = auto (le canevas suit le panneau).
 */

export const MIN_VIEWPORT_PX = 240;
export const MAX_VIEWPORT_PX = 2560;

export const HTML_VIEWPORTS = [
  { id: 'desktop', label: 'Ordinateur', width: 1280, height: 800 },
  { id: 'tablet', label: 'Tablette', width: 768, height: 1024 },
  { id: 'phone', label: 'Téléphone', width: 390, height: 844 }
];

const ICONS = {
  desktop: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="2" y="3.5" width="20" height="13" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 21h8M12 16.5V21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  tablet: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="2" width="14" height="20" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="18.4" r="1" fill="currentColor"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="7" y="2" width="10" height="20" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="18.4" r=".85" fill="currentColor"/></svg>'
};

export function defaultViewportWidths() {
  const out = {};
  HTML_VIEWPORTS.forEach((vp) => {
    out[vp.id] = vp.width;
  });
  return out;
}

export function viewportOf(id) {
  return HTML_VIEWPORTS.find((v) => v.id === String(id || '')) || HTML_VIEWPORTS[0];
}

export function clampViewportWidth(n, fallback) {
  const px = Math.round(Number(n));
  if (!Number.isFinite(px)) return fallback || HTML_VIEWPORTS[0].width;
  return Math.min(MAX_VIEWPORT_PX, Math.max(MIN_VIEWPORT_PX, px));
}

export function widthOf(id, widths) {
  const vp = viewportOf(id);
  if (!widths || widths[vp.id] == null || widths[vp.id] === '') return vp.width;
  return clampViewportWidth(widths[vp.id], vp.width);
}

export function heightOf(id, heights) {
  const vp = viewportOf(id);
  if (!heights || heights[vp.id] == null || heights[vp.id] === '') return 0;
  const n = Number(heights[vp.id]);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return clampViewportWidth(n, 0);
}

export function applyViewport(wrap, id, widths, heights) {
  if (!wrap) return 'desktop';
  const vp = viewportOf(id);
  const px = widthOf(vp.id, widths);
  const h = heightOf(vp.id, heights);
  wrap.classList.remove('is-desktop', 'is-tablet', 'is-phone', 'has-device-height');
  wrap.classList.add('is-' + vp.id);
  wrap.style.width = px + 'px';
  wrap.style.maxWidth = px + 'px';
  wrap.style.flex = '0 0 ' + px + 'px';
  if (h) {
    wrap.classList.add('has-device-height');
    wrap.style.height = h + 'px';
    wrap.style.minHeight = h + 'px';
    wrap.style.maxHeight = h + 'px';
  } else {
    wrap.style.height = '';
    wrap.style.minHeight = '';
    wrap.style.maxHeight = '';
  }
  return vp.id;
}

export function renderViewportBar(host, current, opts) {
  if (!host) return;
  const onPick = opts && opts.onPick;
  const onWidth = opts && opts.onWidth;
  const onHeight = opts && opts.onHeight;
  const widths = opts && opts.widths;
  const heights = opts && opts.heights;
  const vp = viewportOf(current);
  const px = widthOf(vp.id, widths);
  const h = heightOf(vp.id, heights);

  host.className = 'html-device-bar';
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', 'Device');
  host.innerHTML = '';

  const label = document.createElement('span');
  label.className = 'html-device-label';
  label.textContent = 'Device';
  host.appendChild(label);

  const list = document.createElement('div');
  list.className = 'html-device-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Type de device');
  HTML_VIEWPORTS.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'html-device-btn' + (item.id === vp.id ? ' is-active' : '');
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', item.id === vp.id ? 'true' : 'false');
    btn.setAttribute('aria-label', item.label);
    btn.title = item.label;
    btn.innerHTML = ICONS[item.id];
    btn.onclick = () => {
      if (onPick) onPick(item.id);
    };
    list.appendChild(btn);
  });
  host.appendChild(list);

  const size = document.createElement('div');
  size.className = 'html-device-size';
  size.appendChild(pxInput({
    value: px,
    label: 'Largeur ' + vp.label + ' en pixels',
    title: 'Largeur ' + vp.label,
    onCommit: (input) => commitWidth(input, vp, onWidth)
  }));
  const mul = document.createElement('span');
  mul.className = 'html-device-mul';
  mul.setAttribute('aria-hidden', 'true');
  mul.textContent = '×';
  size.appendChild(mul);
  size.appendChild(pxInput({
    value: h || '',
    placeholder: String(vp.height),
    label: 'Hauteur ' + vp.label + ' en pixels (optionnel)',
    title: 'Hauteur ' + vp.label + ' (vide = auto)',
    onCommit: (input) => commitHeight(input, vp, onHeight)
  }));
  const unit = document.createElement('span');
  unit.textContent = 'px';
  size.appendChild(unit);
  host.appendChild(size);
}

function pxInput(opts) {
  const input = document.createElement('input');
  input.type = 'number';
  input.min = String(MIN_VIEWPORT_PX);
  input.max = String(MAX_VIEWPORT_PX);
  input.step = '10';
  input.value = opts.value === '' ? '' : String(opts.value);
  if (opts.placeholder) input.placeholder = opts.placeholder;
  input.setAttribute('aria-label', opts.label);
  input.title = opts.title;
  input.onkeydown = (ev) => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    opts.onCommit(input);
  };
  input.onchange = () => opts.onCommit(input);
  return input;
}

function commitWidth(input, vp, onWidth) {
  const next = clampViewportWidth(input.value, vp.width);
  input.value = String(next);
  if (onWidth) onWidth(next);
}

function commitHeight(input, vp, onHeight) {
  const raw = String(input.value || '').trim();
  if (!raw) {
    input.value = '';
    if (onHeight) onHeight('');
    return;
  }
  const next = clampViewportWidth(raw, vp.height);
  input.value = String(next);
  if (onHeight) onHeight(next);
}
