/**
 * Ne garder dans le catalogue que les modules réellement présents sur ce serveur.
 */

const moduleRegistry = require('./module-registry');
const { normalizeSlug } = require('./services-catalog-dedupe');

function addSlug(set, slug) {
  const key = normalizeSlug(slug);
  if (key) set.add(key);
}

function getDiscoveredModuleSlugs() {
  const set = new Set();
  for (const moduleInfo of moduleRegistry.getModules()) {
    if (moduleInfo && moduleInfo.enabled === false) continue;
    addSlug(set, moduleInfo.name);
  }
  return set;
}

function getLoadedModuleSlugs() {
  const set = new Set();
  for (const moduleInfo of moduleRegistry.getModules()) {
    if (!moduleInfo || !moduleInfo.loaded) continue;
    addSlug(set, moduleInfo.name);
  }
  return set;
}

function serviceMatchesSlugSet(service, slugSet) {
  const slug = normalizeSlug(service && service.slug);
  return Boolean(slug && slugSet.has(slug));
}

function filterServicesOnServer(services, options = {}) {
  const slugSet = options.loadedOnly ? getLoadedModuleSlugs() : getDiscoveredModuleSlugs();
  return (services || []).filter((service) => serviceMatchesSlugSet(service, slugSet));
}

module.exports = {
  getDiscoveredModuleSlugs,
  getLoadedModuleSlugs,
  filterServicesOnServer
};
