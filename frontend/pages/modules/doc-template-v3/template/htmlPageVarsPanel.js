/**
 * Panneau Variables : titres / zones, collections, légende des types.
 */

import { FIELD_TYPES, fieldTypeHint, fieldTypeOfField } from './htmlFieldTypes.js?v=1';

function escape(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function addBtn(host, item, bound, onInsert) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'html-var-btn' + (item.key === bound ? ' is-bound' : '');
  const typeRaw = item.type || item.typeLabel || '';
  const type = item.typeLabel ? '<span class="html-var-type">' + escape(item.typeLabel) + '</span>' : '';
  btn.innerHTML = '<span class="html-var-label">' + escape(item.label) + '</span>'
    + type
    + ' <code>{{' + escape(item.key) + '}}</code>';
  if (item.kind === 'collection' && typeRaw) {
    btn.title = fieldTypeHint(typeRaw);
  } else if (item.kind === 'collection' && item.meta === 'items') {
    btn.title = 'Liste des éléments de la collection. Remplit les cartes / la fiche / le formulaire Créer.';
  } else if (item.kind === 'collection' && item.meta === 'name') {
    btn.title = 'Nom de la collection attachée au modèle.';
  }
  btn.onclick = () => {
    if (onInsert) onInsert(item.key);
  };
  host.appendChild(btn);
}

function group(host, title) {
  const h = document.createElement('h4');
  h.className = 'html-prop-group-title';
  h.textContent = title;
  host.appendChild(h);
}

function hint(host, text) {
  const p = document.createElement('p');
  p.className = 'html-side-muted';
  p.textContent = text;
  host.appendChild(p);
}

function renderLegend(host) {
  const box = document.createElement('details');
  box.className = 'html-var-legend';
  const sum = document.createElement('summary');
  sum.textContent = 'Types de champs : affichage Créer / Fiche';
  box.appendChild(sum);
  const intro = document.createElement('p');
  intro.className = 'html-inspector-hint';
  intro.textContent = 'Attacher une collection existante reprend ses champs tels quels : le type n’est pas choisi à l’attache. '
    + 'Il est fixé à la création du champ (+ Champ : type + affichage formulaire). '
    + 'Dans Créer / Fiche, ce type choisit le widget. Un {{slot}} sur la page affiche la valeur, pas le contrôle.';
  box.appendChild(intro);
  const table = document.createElement('table');
  table.className = 'html-var-legend-table';
  table.innerHTML = '<thead><tr><th>Type</th><th>Dans Créer / Fiche</th><th>Sur la page</th></tr></thead>';
  const body = document.createElement('tbody');
  FIELD_TYPES.forEach((item) => {
    const tr = document.createElement('tr');
    tr.innerHTML = '<th>' + escape(item.label) + '</th><td>' + escape(item.form)
      + '</td><td>' + escape(item.page) + '</td>';
    body.appendChild(tr);
  });
  table.appendChild(body);
  box.appendChild(table);
  host.appendChild(box);
}

function fillChrome(host, vars, bound, onInsert) {
  host.innerHTML = '';
  hint(host, 'Titre de la page, titre d’une zone, ou un texte à poser sur un titre.');
  if (bound) {
    const badge = document.createElement('p');
    badge.className = 'html-var-bound';
    badge.innerHTML = 'Lié : <code>{{' + escape(bound) + '}}</code>';
    host.appendChild(badge);
  }
  const text = vars.filter((v) => v.kind === 'text');
  if (text.length) {
    group(host, 'Titres et textes');
    text.forEach((item) => addBtn(host, item, bound, onInsert));
  }
}

function fillCollections(host, vars, bound, onInsert) {
  const list = vars.filter((v) => v.kind === 'collection');
  if (!list.length) return;
  group(host, 'Entrées de la collection');
  hint(host, 'Champs du modèle attaché. Survolez un type pour voir le contrôle utilisé à la création.');
  list.forEach((item) => addBtn(host, item, bound, onInsert));
}

function fillTail(host, vars, bound, onInsert) {
  host.innerHTML = '';
  fillCollections(host, vars, bound, onInsert);
  const html = vars.filter((v) => v.kind === 'html');
  if (!html.length) return;
  group(host, 'Zones (contenu HTML)');
  hint(host, 'Trou rempli à l’exécution : liste, fiche, formulaire Créer…');
  html.forEach((item) => addBtn(host, item, bound, onInsert));
}

export function renderPageVars(host, opts) {
  const o = opts || {};
  const vars = Array.isArray(o.vars) ? o.vars : [];
  const bound = String(o.boundKey || '').trim();
  host.className = 'html-page-vars';

  let head = host.querySelector('.html-page-vars-head');
  let collHost = host.querySelector('.html-var-collections');
  let tail = host.querySelector('.html-page-vars-tail');
  if (!head) {
    host.innerHTML = '';
    head = document.createElement('div');
    head.className = 'html-page-vars-head';
    collHost = document.createElement('div');
    collHost.className = 'html-var-collections';
    tail = document.createElement('div');
    tail.className = 'html-page-vars-tail';
    const legend = document.createElement('div');
    legend.className = 'html-var-legend-wrap';
    renderLegend(legend);
    host.appendChild(head);
    host.appendChild(legend);
    host.appendChild(collHost);
    host.appendChild(tail);
    if (typeof o.mountCollections === 'function') o.mountCollections(collHost);
  }

  fillChrome(head, vars, bound, o.onInsert);
  fillTail(tail, vars, bound, o.onInsert);
}

export { fieldTypeHint, fieldTypeOfField };
