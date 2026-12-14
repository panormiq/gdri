/**
 * Badge distance d’un guide : saisie px sur le HTML, sans lancer un glisser.
 */

import { parseGuidePx } from './htmlGuides.js?v=html-ed-5';

export function isGuideLabelTarget(el) {
  if (!el) return false;
  if (el.classList && el.classList.contains('adv2-guide-label')) return true;
  return !!(el.closest && el.closest('.adv2-guide-label'));
}

export function fillGuideLabel(badge, at) {
  if (!badge) return;
  const n = Math.round(Number(at));
  const val = Number.isFinite(n) ? String(n) : '0';
  const input = badge.tagName === 'INPUT' ? badge : (badge.querySelector && badge.querySelector('input'));
  if (input) {
    const doc = input.ownerDocument;
    const active = doc && doc.activeElement;
    if (active === input) return;
    input.value = val;
    return;
  }
  badge.textContent = val + ' px';
}

export function mountGuideLabel(at, onCommit) {
  const badge = document.createElement('label');
  badge.className = 'adv2-guide-label is-editable';
  const input = document.createElement('input');
  input.type = 'text';
  input.inputMode = 'numeric';
  input.className = 'adv2-guide-label-input';
  input.setAttribute('aria-label', 'Distance du guide');
  input.value = Number.isFinite(Number(at)) ? String(Math.round(Number(at))) : '0';
  const unit = document.createElement('span');
  unit.textContent = 'px';

  function commit() {
    const n = parseGuidePx(input.value);
    if (n == null) {
      fillGuideLabel(badge, at);
      return;
    }
    if (onCommit) onCommit(n);
  }

  function stop(ev) {
    ev.stopPropagation();
  }

  input.onpointerdown = stop;
  input.onmousedown = stop;
  input.onclick = stop;
  input.onchange = commit;
  input.onkeydown = (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Enter') {
      ev.preventDefault();
      input.blur();
      commit();
    }
  };
  badge.onpointerdown = stop;
  badge.appendChild(input);
  badge.appendChild(unit);
  return badge;
}
