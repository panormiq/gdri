/**
 * FICHIER : modules/prospect/backend/services/nafLabels.js
 * RÔLE : Libellés NAF (nomenclature officielle) et recherche d'un code.
 */

const labels = require('../data/naf-labels.json');
const SOUS_CLASSE = /^\d{2}\.\d{2}[A-Z]$/;

function getNafLabels() {
  return labels;
}

function fold(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function searchNaf(raw, limit) {
  const query = fold(raw).trim().slice(0, 80);
  if (query.length < 2) return [];
  const codeQuery = query.replace(/[\s.]/g, '');
  const max = Math.min(Math.max(Number(limit) || 8, 1), 20);
  const hits = [];

  Object.keys(labels).forEach((code) => {
    if (!SOUS_CLASSE.test(code)) return;
    const label = labels[code];
    const folded = fold(label);
    const compact = code.replace('.', '').toLowerCase();
    let score = 0;
    if (compact === codeQuery) score = 100;
    else if (codeQuery.length >= 2 && compact.startsWith(codeQuery)) score = 80;
    else if (folded.startsWith(query)) score = 60;
    else if (query.length >= 4 && folded.includes(query)) score = 40;
    else {
      const words = query.split(/\s+/).filter(Boolean);
      if (words.length > 1 && words.every((word) => folded.includes(word))) score = 30;
    }
    if (score) hits.push({ code, label, score });
  });

  hits.sort((a, b) => b.score - a.score || a.code.localeCompare(b.code, 'fr'));
  return hits.slice(0, max).map((item) => ({ code: item.code, label: item.label }));
}

const SECTIONS = [
  [1, 3, 'A'],
  [5, 9, 'B'],
  [10, 33, 'C'],
  [35, 35, 'D'],
  [36, 39, 'E'],
  [41, 43, 'F'],
  [45, 47, 'G'],
  [49, 53, 'H'],
  [55, 56, 'I'],
  [58, 63, 'J'],
  [64, 66, 'K'],
  [68, 68, 'L'],
  [69, 75, 'M'],
  [77, 82, 'N'],
  [84, 84, 'O'],
  [85, 85, 'P'],
  [86, 88, 'Q'],
  [90, 93, 'R'],
  [94, 96, 'S'],
  [97, 98, 'T'],
  [99, 99, 'U']
];

function sectionOfNaf(code) {
  const division = parseInt(String(code || '').slice(0, 2), 10);
  const band = SECTIONS.find((item) => division >= item[0] && division <= item[1]);
  return band ? band[2] : '';
}

function activiteFromText(text) {
  const words = [...new Set(fold(text).split(/[^a-z0-9]+/).filter((word) => word.length >= 5))];
  const queries = [];
  words.forEach((word) => {
    queries.push(word);
    if (word.endsWith('s') && word.length > 5) queries.push(word.slice(0, -1));
  });
  let best = null;
  queries.forEach((query) => {
    const hit = searchNaf(query, 1)[0];
    if (!hit) return;
    const label = fold(hit.label);
    const whole = new RegExp('(^|[^a-z0-9])' + query + 's?([^a-z0-9]|$)').test(label);
    if (!whole) return;
    const score = (label.startsWith(query) ? 100 : 40) + query.length;
    if (!best || score > best.score) best = { code: hit.code, label: hit.label, score };
  });
  return best ? { code: best.code, label: best.label } : null;
}

function completeNaf(code) {
  const raw = String(code || '').trim().toUpperCase();
  if (SOUS_CLASSE.test(raw)) return labels[raw] ? raw : '';
  if (!/^\d{2}\.\d{2}$/.test(raw)) return '';
  return Object.keys(labels)
    .filter((key) => SOUS_CLASSE.test(key) && key.startsWith(raw))
    .sort()
    .join(',');
}

function completeNafList(raw) {
  const parts = String(raw || '').split(',').map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return '';
  const codes = [];
  for (const part of parts) {
    const full = completeNaf(part);
    if (!full) return null;
    full.split(',').forEach((code) => codes.push(code));
  }
  return [...new Set(codes)].sort().join(',');
}

module.exports = { getNafLabels, searchNaf, sectionOfNaf, activiteFromText, completeNafList };
