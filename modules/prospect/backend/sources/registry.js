/**
 * FICHIER : modules/prospect/backend/sources/registry.js
 * RÔLE : Liste des sources de prospects et recherche sur l'une d'elles.
 */

const sirene = require('./sirene');

const SOURCES = [sirene];

function listSources() {
  return SOURCES.map((source) => ({ id: source.id, label: source.label }));
}

function findSource(sourceId) {
  const id = String(sourceId || '').trim().toLowerCase();
  if (!id) return SOURCES[0];
  return SOURCES.find((source) => source.id === id) || null;
}

async function searchSource(sourceId, query) {
  const source = findSource(sourceId);
  if (!source) {
    const error = new Error('Source de prospects inconnue.');
    error.status = 400;
    throw error;
  }
  const page = await source.search(query);
  return {
    source: { id: source.id, label: source.label },
    results: page.results,
    total: page.total,
    page: page.page,
    per_page: page.per_page,
    total_pages: page.total_pages
  };
}

module.exports = { listSources, searchSource };
