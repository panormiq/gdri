/**
 * Catalogue production + collections attachées au template HTML.
 */

import { collectionApi } from '../shared/api/CollectionApi.js?v=sat-join-2';
import { slugify } from './htmlPageVars.js?v=html-ed-2';
import { isExtraPageProdId } from './crudProject.js?v=7';

function agentApi(path) {
  const base = String(window.API_BASE_URL || '').replace(/\/$/, '');
  return base + '/agent-flows' + path;
}

export async function loadCatalog(template) {
  let id = String((template && template.productionTemplateId) || '').trim();
  if (isExtraPageProdId(id)) id = 'page-layout';
  if (!id) return { html: '', prod: null };
  try {
    const res = await fetch(agentApi('/production-templates/' + encodeURIComponent(id)), {
      credentials: 'include'
    });
    const raw = await res.json();
    return {
      html: String((raw && raw.html) || ''),
      prod: (raw && raw.template) || null
    };
  } catch (_) {
    return { html: '', prod: null };
  }
}

function idOf(col) {
  if (!col) return '';
  if (col._id && typeof col._id === 'object' && col._id.$oid) return String(col._id.$oid);
  return String(col._id || col.id || col.collectionId || '');
}

export function collectionRefOf(col) {
  const id = idOf(col);
  const alias = slugify((col && (col.label || col.name)) || 'collection');
  return {
    collectionId: id,
    alias,
    referenceField: null,
    parentAlias: null
  };
}

export async function loadAttached(template) {
  const refs = [];
  if (template && template.defaultCollection && template.defaultCollection.collectionId) {
    refs.push(template.defaultCollection);
  }
  (template && Array.isArray(template.additionalCollections) ? template.additionalCollections : []).forEach((row) => {
    if (row) refs.push(row);
  });
  const out = [];
  for (let i = 0; i < refs.length; i += 1) {
    const ref = refs[i];
    const id = idOf(ref);
    if (!id) continue;
    const res = await collectionApi.getById(id);
    if (!res.success || !res.data) continue;
    out.push({
      alias: slugify(ref.alias || res.data.label || res.data.name),
      collectionId: id,
      collection: res.data
    });
  }
  return out;
}

export async function loadCatalogCollections() {
  const res = await collectionApi.getAll();
  return (res.success && Array.isArray(res.data)) ? res.data : [];
}
