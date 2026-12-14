/**
 * One-shot : sync catalogue + ajoute Notes vocales aux entités.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const database = require('../config/database');
const moduleRegistry = require('../core/module-registry');
const { syncServicesCatalogFromModules } = require('../core/services-catalog-sync');

(async () => {
  await database.connect();
  await moduleRegistry.discoverModules();
  await syncServicesCatalogFromModules();

  const svc = await database.getCollection('services').findOne({ slug: 'voice' });
  if (!svc) {
    console.error('Service voice introuvable');
    process.exit(1);
  }

  const entities = await database.getCollection('entities').find({}).toArray();
  let entitiesUpdated = 0;
  let usersUpdated = 0;

  for (const entity of entities) {
    const sets = { updated_at: new Date() };
    const perms = entity.default_module_permissions || {};
    for (const role of ['admin', 'user']) {
      const arr = Array.isArray(perms[role]) ? perms[role] : null;
      if (arr && arr.length && !arr.some((item) => String(item) === String(svc._id))) {
        sets['default_module_permissions.' + role] = arr.concat([svc._id]);
      }
    }
    const result = await database.getCollection('entities').updateOne(
      { _id: entity._id },
      { $addToSet: { services_authorized: svc._id }, $set: sets }
    );
    if (result.modifiedCount) entitiesUpdated += 1;

    try {
      const entrepriseDb = await database.getEntrepriseDb(String(entity._id));
      const userResult = await entrepriseDb.collection('users').updateMany(
        { services_authorized: { $exists: true, $ne: svc._id } },
        { $addToSet: { services_authorized: svc._id } }
      );
      usersUpdated += userResult.modifiedCount || 0;
    } catch (error) {
      console.log('entreprise ignoree', String(entity._id), error.message);
    }
  }

  console.log(JSON.stringify({
    name: svc.name,
    id: String(svc._id),
    entities: entities.length,
    entitiesUpdated,
    usersUpdated
  }));
  process.exit(0);
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
