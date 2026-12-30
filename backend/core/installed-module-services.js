/**
 * Catalogue modules : installé sur ce serveur, autorisé par entité.
 * Un module installé et sous licence est chargé au démarrage.
 * S'il n'est plus sur le disque, il reste réinstallable s'il figure au catalogue.
 */

const moduleRegistry = require('./module-registry');
const { normalizeSlug } = require('./services-catalog-dedupe');

function addSlug(set, slug) {
  const key = normalizeSlug(slug);
  if (key) set.add(key);
}

function getInstalledModuleSlugs() {
  const set = new Set();
  for (const moduleInfo of moduleRegistry.getModules()) {
    if (!moduleInfo || moduleInfo.enabled === false) continue;
    addSlug(set, moduleInfo.name);
  }
  return set;
}

function getLoadedModuleSlugs() {
  const set = new Set();
  for (const moduleInfo of moduleRegistry.getModules()) {
    if (moduleInfo && moduleInfo.loaded) addSlug(set, moduleInfo.name);
  }
  return set;
}

async function getInstallableModuleSlugs() {
  const set = getInstalledModuleSlugs();
  const base = String(process.env.GDRI_MODULE_SERVER_URL || '').replace(/\/$/, '');
  const key = String(process.env.GDRI_INSTALL_KEY || '').trim();
  if (!base || !key) return set;
  try {
    const res = await fetch(base + '/api/catalog', {
      headers: { 'X-Install-Key': key }
    });
    const json = await res.json();
    if (res.ok && json && Array.isArray(json.modules)) {
      json.modules.forEach((item) => {
        if (!item || item.licensed === false) return;
        addSlug(set, item.name);
      });
    }
  } catch (_) {
    /* Le catalogue local reste la source si le serveur de modules est injoignable. */
  }
  return set;
}

function annotateServiceInstallState(service, installed, loaded, installable) {
  const slug = normalizeSlug(service && service.slug);
  return {
    ...service,
    installed: Boolean(slug && installed.has(slug)),
    loaded: Boolean(slug && loaded.has(slug)),
    installable: Boolean(slug && installable.has(slug))
  };
}

async function annotateCatalogServices(services) {
  const installed = getInstalledModuleSlugs();
  const loaded = getLoadedModuleSlugs();
  const installable = await getInstallableModuleSlugs();
  return (services || [])
    .map((service) => annotateServiceInstallState(service, installed, loaded, installable))
    .filter((service) => service.installed || service.installable);
}

function filterInstalledServices(services) {
  const installed = getInstalledModuleSlugs();
  return (services || []).filter((service) => {
    const slug = normalizeSlug(service && service.slug);
    return Boolean(slug && installed.has(slug));
  });
}

module.exports = {
  getInstalledModuleSlugs,
  getLoadedModuleSlugs,
  getInstallableModuleSlugs,
  annotateCatalogServices,
  filterInstalledServices
};
