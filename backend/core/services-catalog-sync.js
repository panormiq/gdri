/**
 * Synchronise la collection Mongo `services` depuis les modules découverts.
 * Fichier : backend/core/services-catalog-sync.js
 */

const database = require('../config/database');
const moduleRegistry = require('./module-registry');
const { getDiscoveredModuleSlugs } = require('./installed-module-services');
const { normalizeSlug } = require('./services-catalog-dedupe');

/**
 * @returns {Promise<{ synced: number, slugs: string[] }>}
 */
async function syncServicesCatalogFromModules() {
  const servicesCollection = database.getCollection('services');
  const discoveredModules = moduleRegistry.getModules();
  const slugs = [];

  for (const moduleInfo of discoveredModules) {
    const slug = String(moduleInfo.name || '').trim().toLowerCase();
    if (!slug) continue;

    slugs.push(slug);

    const catalog = moduleInfo.catalog && typeof moduleInfo.catalog === 'object'
      ? moduleInfo.catalog
      : {};
    const catalogType = catalog.type
      || (moduleInfo.app?.category === 'infrastructure' ? 'extension' : 'app');
    const catalogVisibility = catalog.visibility
      || (catalogType === 'extension' ? 'hidden' : 'public');

    const serviceDoc = {
      name: moduleInfo.displayName || moduleInfo.name,
      slug,
      description: moduleInfo.description || `Module ${moduleInfo.displayName || moduleInfo.name}`,
      icon: moduleInfo.icon || '🧩',
      status: moduleInfo.enabled === false ? 'inactive' : 'active',
      catalog_type: catalogType,
      catalog_visibility: catalogVisibility,
      catalog_parent_app: catalog.parent_app || null,
      catalog_entry_url: catalog.entry_url || null,
      updated_at: new Date()
    };

    const existing = await servicesCollection.findOne({ slug });
    if (existing) {
      await servicesCollection.updateOne({ _id: existing._id }, { $set: serviceDoc });
    } else {
      await servicesCollection.insertOne({
        ...serviceDoc,
        created_at: new Date()
      });
    }
  }

  const present = getDiscoveredModuleSlugs();
  const stale = await servicesCollection.find({}).toArray();
  const staleIds = stale
    .filter((service) => {
      const slug = normalizeSlug(service.slug);
      return !slug || !present.has(slug);
    })
    .map((service) => service._id)
    .filter(Boolean);
  if (staleIds.length > 0) {
    await servicesCollection.updateMany(
      { _id: { $in: staleIds } },
      { $set: { status: 'inactive', updated_at: new Date() } }
    );
  }

  return { synced: slugs.length, slugs };
}

module.exports = { syncServicesCatalogFromModules };
