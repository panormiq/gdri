/**
 * Palette Affichage : device puis guides, mêmes groupes / séparateurs que Accueil.
 */

import { renderViewportBar } from './htmlViewport.js?v=html-ed-3';
import { renderGuidesToolbar } from './htmlGuidesPanel.js?v=html-ed-5';

export function renderViewPalette(host, opts) {
  const o = opts || {};
  if (!host) return { guideHeadBtn: null, hideGuideBtn: null, viewportHost: null, guidesHost: null, magnetHost: null };
  host.innerHTML = '';
  host.classList.add('html-view-palette', 'format-tab');

  const device = document.createElement('div');
  device.className = 'format-group format-group-separator';
  const title = document.createElement('h4');
  title.textContent = 'Device';
  device.appendChild(title);
  const vp = document.createElement('div');
  vp.className = 'format-buttons';
  renderViewportBar(vp, o.viewport, {
    widths: o.widths,
    heights: o.heights,
    onPick: o.onPick,
    onWidth: o.onWidth,
    onHeight: o.onHeight
  });
  device.appendChild(vp);
  host.appendChild(device);

  const guidesHost = document.createElement('div');
  renderGuidesToolbar(guidesHost, o);
  host.appendChild(guidesHost);

  const magnetHost = document.createElement('div');
  magnetHost.className = 'html-magnet-palette';
  host.appendChild(magnetHost);
  return {
    viewportHost: vp,
    guidesHost,
    magnetHost,
    guideHeadBtn: guidesHost.querySelector('.html-guide-head-btn'),
    hideGuideBtn: null
  };
}
