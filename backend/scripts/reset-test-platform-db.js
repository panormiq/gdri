/**
 * Vide GDR-INNOVATION-TEST sauf la collection users.
 * Refuse toute autre base. Ne touche pas aux bases GDR-ENTREPRISE-*.
 *
 * Usage: node scripts/reset-test-platform-db.js [--dry-run]
 */

const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env.test') });
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { MongoClient } = require('mongodb');

const KEEP = new Set(['users']);
const DRY = process.argv.includes('--dry-run');

function assertTestDatabase(name) {
  if (name !== 'GDR-INNOVATION-TEST') {
    throw new Error('Refus: la base doit etre GDR-INNOVATION-TEST (recu: ' + (name || 'vide') + ').');
  }
  if (name.startsWith('GDR-ENTREPRISE-')) {
    throw new Error('Refus: base entreprise.');
  }
}

async function main() {
  const envTest = path.join(__dirname, '..', '.env.test');
  if (!fs.existsSync(envTest)) {
    throw new Error('.env.test introuvable — reset annule.');
  }

  const dbName = process.env.MONGODB_DB;
  assertTestDatabase(dbName);

  const host = process.env.MONGODB_HOST || 'localhost';
  const port = process.env.MONGODB_PORT || '27017';
  const adminUser = process.env.MONGO_ADMIN_USER || process.env.MONGODB_USER || 'gdri_admin';
  const adminPassword = process.env.MONGO_ADMIN_PASSWORD || process.env.MONGODB_PASSWORD || '';
  const adminAuthSource = process.env.MONGO_ADMIN_AUTH_SOURCE || 'admin';

  const uri =
    process.env.MONGO_ADMIN_URI ||
    `mongodb://${encodeURIComponent(adminUser)}:${encodeURIComponent(adminPassword)}@${host}:${port}/?authSource=${encodeURIComponent(adminAuthSource)}`;

  console.log((DRY ? 'Simulation' : 'Reset') + ' base ' + dbName + ' (collection users conservee).');
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db(dbName);
    const collections = await db.listCollections().toArray();
    for (const col of collections) {
      const name = col.name;
      if (name.startsWith('system.')) continue;
      const count = await db.collection(name).countDocuments();
      if (KEEP.has(name)) {
        console.log('  conserve ' + name + ' (' + count + ')');
        continue;
      }
      if (DRY) {
        console.log('  effacerait ' + name + ' (' + count + ')');
        continue;
      }
      await db.collection(name).drop();
      console.log('  efface ' + name + ' (' + count + ')');
    }
    console.log(DRY ? 'Simulation terminee. Aucune ecriture.' : 'Base test videe, utilisateurs conserves.');
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
