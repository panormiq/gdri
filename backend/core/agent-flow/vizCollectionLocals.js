/**
 * Locals collection pour un HTML de visualisation :
 * titre de zone, collection.name / collection.items, champs du premier élément.
 */

function collectionAliasOf(config, bag) {
  const raw = String(
    (config && config.map && config.map.collection)
    || (config && config.collectionSourceSlug)
    || (bag && (bag.collectionNamespace || bag.slug))
    || ''
  ).trim();
  if (!raw) return '';
  return raw.indexOf('.') >= 0 ? raw.slice(0, raw.indexOf('.')) : raw;
}

function scalar(value) {
  if (value == null) return '';
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
}

function contentLocals(chrome, config, extras) {
  const bag = extras && extras.bag && typeof extras.bag === 'object' ? extras.bag : {};
  const zone = String(
    (chrome && chrome.zone_title)
    || (config && config.modelName)
    || (chrome && chrome.collection_name)
    || ''
  ).trim();
  const page = String((chrome && chrome.page_title) || '').trim();
  const name = String(
    (chrome && chrome.collection_name)
    || (config && config.modelName)
    || (bag && bag.modelName)
    || ''
  ).trim();
  const itemsHtml = extras && extras.itemsHtml != null ? String(extras.itemsHtml) : '';
  const alias = collectionAliasOf(config, bag) || 'collection';
  const out = {
    page_title: page || zone,
    zone_title: zone || page,
    collection_name: name
  };
  out[alias] = { name, items: itemsHtml };
  out[alias + '.name'] = name;
  out[alias + '.items'] = itemsHtml;
  const flatten = extras && typeof extras.flatten === 'function' ? extras.flatten : null;
  const first = extras && Array.isArray(extras.items) ? extras.items[0] : null;
  const flat = first ? (flatten ? flatten(first) : first) : null;
  if (flat && typeof flat === 'object') {
    Object.keys(flat).forEach((key) => {
      if (key === 'name' || key === 'items') return;
      const v = scalar(flat[key]);
      if (!v) return;
      out[alias + '.' + key] = v;
    });
  }
  return out;
}

function pageTitleOf(chrome, config, context, node) {
  const prev = (context && context.previous) || {};
  return String(
    (chrome && chrome.page_title)
    || (config && config.label)
    || prev.page_title
    || prev.title
    || (node && node.name)
    || 'Page'
  ).trim();
}

module.exports = {
  collectionAliasOf,
  contentLocals,
  pageTitleOf
};
