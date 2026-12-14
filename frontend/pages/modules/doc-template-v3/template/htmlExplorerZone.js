/**
 * Explorateur : une zone liste, plusieurs variantes (onglets / cards).
 */

import {
  containsNode,
  explorerChildren,
  hasListZone,
  isListZone
} from './htmlOutline.js?v=html-ed-9';
import { CRUD_VARIANTS, variantOf } from './crudProject.js?v=7';

export function isListExplorerPage(page) {
  return !!page && String(page.id || '') === 'accueil';
}

export function explorerVariants(project, page) {
  if (!project || (page && !isListExplorerPage(page))) return [];
  return CRUD_VARIANTS.slice();
}

export function activeVariantId(project) {
  return variantOf(project).id;
}

export function variantLabel(variant) {
  const name = variant && variant.label ? String(variant.label) : '';
  return name ? 'variante ' + name : 'variante';
}

export function wrapPageVariants(el, depth, opts) {
  if (!opts || !opts.listExplorer || !opts.variants || !opts.variants.length) return false;
  if ((depth || 0) !== (opts.depth || 0)) return false;
  if (!el || isListZone(el)) return false;
  return !hasListZone(el);
}

export function zoneVariants(el, opts) {
  if (!opts || !opts.listExplorer || !opts.variants || !opts.variants.length) return [];
  return isListZone(el) ? opts.variants : [];
}

function activeIndex(opts) {
  const list = (opts && opts.variants) || [];
  const i = list.findIndex((v) => v.id === (opts && opts.activeVariant));
  return i < 0 ? 0 : i;
}

export function explorerPath(root, target, prefix, opts) {
  const here = prefix == null ? '0' : prefix;
  if (!root || !target) return null;
  return pathFrom(root, target, here, 0, opts || {});
}

function pathFrom(el, target, here, depth, opts) {
  if (el === target) return here;
  const kids = explorerChildren(el);
  const wrap = wrapPageVariants(el, depth, opts);
  const asZone = zoneVariants(el, opts).length > 0;
  if ((wrap || asZone) && opts.variants && opts.variants.length) {
    const zoneKey = wrap ? here + '/z' : here;
    const vKey = zoneKey + '/v' + activeIndex(opts);
    for (let i = 0; i < kids.length; i += 1) {
      const found = pathFrom(kids[i], target, vKey + '/' + i, depth + 1, opts);
      if (found != null) return found;
      if (containsNode(kids[i], target)) return vKey + '/' + i;
    }
    if (containsNode(el, target)) return zoneKey;
    return null;
  }
  for (let i = 0; i < kids.length; i += 1) {
    const found = pathFrom(kids[i], target, here + '/' + i, depth + 1, opts);
    if (found != null) return found;
    if (containsNode(kids[i], target)) return here + '/' + i;
  }
  return null;
}
