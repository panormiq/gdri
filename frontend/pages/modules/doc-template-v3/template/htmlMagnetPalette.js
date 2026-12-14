/**
 * Ruban Aimant : cibles classiques (page, div, intersection, milieu) + points d’accroche.
 */

import {
  MAGNET_TARGETS, axesOf, magnetNeedsEl, pointOf, pointsOf, targetOf
} from './htmlMagnet.js?v=2';

function btn(host, label, onClick, enabled) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'html-magnet-btn';
  el.textContent = label;
  el.disabled = enabled === false;
  el.onclick = onClick;
  host.appendChild(el);
  return el;
}

function hintOf(o) {
  const t = targetOf(o.target).id;
  if (t === 'page') return 'Accrocher un guide aux bords ou aux axes de la page.';
  if (t === 'intersection') {
    return o.elLabel
      ? 'Croix de guides (vertical + horizontal) sur « ' + o.elLabel + ' ».'
      : 'Sélectionnez un élément, puis un coin ou le centre.';
  }
  if (t === 'milieu') {
    return o.elLabel
      ? 'Guide au milieu de « ' + o.elLabel + ' ».'
      : 'Sans sélection : milieu de la page.';
  }
  return o.elLabel
    ? 'Accrocher un guide au bord de « ' + o.elLabel + ' ». L’inverse (élément collé au guide) viendra plus tard.'
    : 'Sélectionnez un élément, puis un bord.';
}

function paintButtons(host, items, activeId, enabled, onPick) {
  const row = document.createElement('div');
  row.className = 'format-buttons';
  items.forEach((item) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'format-button' + (activeId === item.id ? ' active is-active' : '');
    b.textContent = item.label;
    b.disabled = enabled === false;
    b.onclick = () => {
      if (onPick) onPick(item.id);
    };
    row.appendChild(b);
  });
  host.appendChild(row);
}

export function renderMagnetPalette(host, opts) {
  const o = opts || {};
  if (!host) return;
  host.innerHTML = '';
  host.className = 'html-magnet-palette' + (o.side ? ' is-side' : '');
  const target = targetOf(o.target).id;

  const cibles = document.createElement('div');
  cibles.className = 'format-group format-group-separator';
  const cTitle = document.createElement('h4');
  cTitle.textContent = 'Cible';
  cibles.appendChild(cTitle);
  paintButtons(cibles, MAGNET_TARGETS, target, true, o.onTarget);
  host.appendChild(cibles);

  const points = document.createElement('div');
  points.className = 'format-group';
  const pTitle = document.createElement('h4');
  pTitle.textContent = targetOf(target).label;
  points.appendChild(pTitle);
  if (o.side) {
    const hint = document.createElement('p');
    hint.className = 'html-side-muted';
    hint.textContent = hintOf(o);
    points.appendChild(hint);
  }

  const axis = o.guideAxis || '';
  const needEl = magnetNeedsEl(target);
  const list = pointsOf(target).filter((item) => {
    if (target === 'intersection' || !axis) return true;
    return axesOf(item).indexOf(axis) >= 0;
  });
  paintButtons(points, list, o.point || '', !(needEl && !o.elLabel), o.onAttach);
  host.appendChild(points);

  const links = o.magnets || [];
  if (!links.length) return;
  const acc = document.createElement('div');
  acc.className = 'html-magnet-list format-group';
  const h = document.createElement('h4');
  h.textContent = 'Accroches';
  acc.appendChild(h);
  links.forEach((row) => {
    const line = document.createElement('div');
    line.className = 'html-magnet-row';
    const lab = document.createElement('span');
    const tgt = targetOf(row.target).label;
    const pt = pointOf(row.target, row.edge).label;
    lab.textContent = tgt + ' · ' + (row.elLabel || row.elId) + ' · ' + pt;
    line.appendChild(lab);
    btn(line, 'Retirer', () => {
      if (o.onDetach) o.onDetach(row.id);
    }, true);
    acc.appendChild(line);
  });
  host.appendChild(acc);
}
