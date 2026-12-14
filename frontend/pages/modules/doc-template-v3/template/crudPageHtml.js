/**
 * HTML d’une page projet : une page = un article, pas un bloc dans une autre page.
 */

import { replaceNav } from './crudProject.js?v=7';

const EMPTY_INNER = '<section class="pw-section"><p>Contenu de la page.</p></section>';

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function fallbackPageHtml(page) {
  const id = escapeHtml((page && page.id) || 'page');
  const label = escapeHtml((page && page.label) || 'Page');
  return '<article class="agent-viz-layout" data-viz-app="1" data-viz-page="' + id + '">'
    + '<header class="viz-top"><div class="viz-brand">' + label + '</div></header>'
    + '<div class="viz-app-body"><div class="viz-app-main">'
    + '<section class="viz-zone viz-zone-data" data-hook="data" data-zone="data">'
    + EMPTY_INNER
    + '</section></div><nav class="viz-app-nav"></nav></div></article>';
}

function styleOf(html) {
  const m = /<style[\s\S]*?<\/style>/i.exec(String(html || ''));
  return m ? m[0] : '';
}

export function emptyPageHtml(page, project, shellHtml) {
  const id = String((page && page.id) || 'page');
  const css = styleOf(shellHtml);
  let html = fallbackPageHtml(page);
  if (css) html = html.replace(/^<article([^>]*)>/i, '<article$1>' + css);
  return replaceNav(html, project, id);
}
