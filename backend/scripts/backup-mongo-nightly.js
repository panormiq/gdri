/**
 * Sauvegarde nocturne des bases MongoDB GDRI (plateforme + entreprises).
 *
 * Usage :
 *   node scripts/backup-mongo-nightly.js
 *
 * Planification :
 *   Windows : backend/scripts/install-nightly-backup-task.ps1 (tous les jours à 00:00)
 *   Linux   : 0 0 * * * /usr/bin/node /chemin/backend/scripts/backup-mongo-nightly.js
 *
 * Écrit dans backend/storage/backups/nightly/AAAA-MM-JJ/
 * Chaque collection est un fichier .ndjson.gz (Extended JSON canonique).
 * Les dossiers de plus de BACKUP_RETENTION_DAYS jours (défaut 30) sont supprimés.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { pipeline } = require('stream/promises');
const { Readable } = require('stream');
const { MongoClient } = require('mongodb');
const { EJSON } = require('bson');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const SYSTEM_DBS = new Set(['admin', 'local', 'config']);
const RETENTION_DAYS = Math.max(1, Number(process.env.BACKUP_RETENTION_DAYS) || 30);

function storageRoot() {
  const fromEnv = process.env.BACKUP_STORAGE_PATH;
  if (fromEnv && String(fromEnv).trim()) {
    return path.isAbsolute(fromEnv) ? fromEnv : path.join(__dirname, '..', fromEnv);
  }
  return path.join(__dirname, '..', 'storage', 'backups', 'nightly');
}

function localDay(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shouldBackup(name) {
  if (!name || SYSTEM_DBS.has(name)) return false;
  if (/-TEST$/i.test(name)) return false;
  if (name === 'GDR-INNOVATION' || name.startsWith('GDR-ENTREPRISE-')) return true;
  const extra = process.env.MONGODB_DB;
  return Boolean(extra && name === extra);
}

function safeName(name) {
  return String(name).replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_');
}

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

function createLogger(logPath) {
  return function log(message) {
    const line = `[${new Date().toISOString()}] ${message}`;
    console.log(line);
    fs.appendFileSync(logPath, line + '\n');
  };
}

function buildUri(user, password, authSource) {
  const host = process.env.MONGODB_HOST || 'localhost';
  const port = process.env.MONGODB_PORT || '27017';
  return `mongodb://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/?authSource=${encodeURIComponent(authSource)}`;
}

async function connect() {
  const attempts = [];
  const adminUser = process.env.MONGO_ADMIN_USER;
  const adminPassword = process.env.MONGO_ADMIN_PASSWORD;
  if (adminUser && adminPassword) {
    attempts.push({
      user: adminUser,
      password: adminPassword,
      authSource: process.env.MONGO_ADMIN_AUTH_SOURCE || 'admin'
    });
  }
  attempts.push({
    user: process.env.MONGODB_USER || 'gdri_admin',
    password: process.env.MONGODB_PASSWORD || 'gdri2024',
    authSource: process.env.MONGODB_AUTH_SOURCE || 'GDR-INNOVATION'
  });

  let lastError = null;
  for (const attempt of attempts) {
    const client = new MongoClient(buildUri(attempt.user, attempt.password, attempt.authSource), {
      serverSelectionTimeoutMS: 10000
    });
    try {
      await client.connect();
      await client.db('admin').command({ ping: 1 });
      return { client, user: attempt.user, authSource: attempt.authSource };
    } catch (error) {
      lastError = error;
      await client.close().catch(() => {});
    }
  }
  throw new Error(lastError ? lastError.message : 'Connexion MongoDB impossible');
}

async function acquireLock(root, log) {
  const lockPath = path.join(root, '.lock');
  try {
    const pid = Number(await fs.promises.readFile(lockPath, 'utf8'));
    if (pid && isAlive(pid)) {
      throw new Error(`Sauvegarde déjà en cours (pid ${pid})`);
    }
    log(`Verrou périmé ignoré (pid ${pid || 'inconnu'})`);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  await fs.promises.writeFile(lockPath, String(process.pid));
  return lockPath;
}

async function exportCollection(db, name, filePath) {
  const cursor = db.collection(name).find({}, { batchSize: 200 });
  let documents = 0;
  async function* lines() {
    for await (const doc of cursor) {
      documents += 1;
      yield EJSON.stringify(doc, { relaxed: false }) + '\n';
    }
  }
  await pipeline(Readable.from(lines()), zlib.createGzip({ level: 6 }), fs.createWriteStream(filePath));
  const stat = await fs.promises.stat(filePath);
  return { documents, bytes: stat.size };
}

async function backupDatabase(client, dbName, dir, log) {
  await fs.promises.mkdir(dir, { recursive: true });
  const db = client.db(dbName);
  const listed = await db.listCollections({}, { nameOnly: false }).toArray();
  const result = { name: dbName, collections: [], views: [], documents: 0, bytes: 0, error: null };

  const indexes = {};
  for (const info of listed) {
    const name = info.name;
    if (!name || name.startsWith('system.')) continue;
    if (info.type === 'view') {
      result.views.push({ name, options: info.options || null });
      continue;
    }
    const fileName = `${safeName(name)}.ndjson.gz`;
    const filePath = path.join(dir, fileName);
    try {
      const exported = await exportCollection(db, name, filePath);
      const specs = await db.collection(name).indexes();
      indexes[name] = specs;
      result.collections.push({ name, file: fileName, documents: exported.documents, bytes: exported.bytes });
      result.documents += exported.documents;
      result.bytes += exported.bytes;
      log(`  ${dbName}.${name} : ${exported.documents} documents`);
    } catch (error) {
      result.collections.push({ name, file: fileName, documents: 0, bytes: 0, error: error.message });
      result.error = result.error || error.message;
      log(`  ÉCHEC ${dbName}.${name} : ${error.message}`);
    }
  }

  await fs.promises.writeFile(
    path.join(dir, 'indexes.json'),
    EJSON.stringify({ indexes, views: result.views }, { relaxed: false }, 2)
  );
  return result;
}

async function applyRetention(root, log) {
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - RETENTION_DAYS);
  const entries = await fs.promises.readdir(root, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^\d{4}-\d{2}-\d{2}$/.test(entry.name)) continue;
    const [year, month, day] = entry.name.split('-').map(Number);
    const stamp = new Date(year, month - 1, day);
    if (stamp >= cutoff) continue;
    await fs.promises.rm(path.join(root, entry.name), { recursive: true, force: true });
    log(`Rétention : suppression de ${entry.name}`);
  }
}

async function main() {
  const root = storageRoot();
  await fs.promises.mkdir(root, { recursive: true });
  const log = createLogger(path.join(root, 'backup.log'));
  let lockPath = null;
  let client = null;

  try {
    lockPath = await acquireLock(root, log);
    log('Début de la sauvegarde nocturne');
    const connection = await connect();
    client = connection.client;
    log(`Connecté (${connection.user}, authSource=${connection.authSource})`);

    const { databases } = await client.db().admin().listDatabases();
    const selected = databases.filter((db) => shouldBackup(db.name));
    const skipped = databases.map((db) => db.name).filter((name) => !shouldBackup(name));
    log(`Bases à sauvegarder : ${selected.map((db) => db.name).join(', ') || '(aucune)'}`);
    if (skipped.length) log(`Ignorées : ${skipped.join(', ')}`);
    if (!selected.length) throw new Error('Aucune base GDRI à sauvegarder');

    const day = localDay(new Date());
    const finalDir = path.join(root, day);
    const tmpDir = path.join(root, `${day}.partial`);
    await fs.promises.rm(tmpDir, { recursive: true, force: true });
    await fs.promises.mkdir(tmpDir, { recursive: true });

    const report = {
      startedAt: new Date().toISOString(),
      retentionDays: RETENTION_DAYS,
      databases: []
    };
    let failed = false;
    for (const dbInfo of selected) {
      log(`Sauvegarde de ${dbInfo.name}`);
      const result = await backupDatabase(client, dbInfo.name, path.join(tmpDir, safeName(dbInfo.name)), log);
      report.databases.push(result);
      if (result.error) failed = true;
    }

    report.completedAt = new Date().toISOString();
    report.ok = !failed;
    await fs.promises.writeFile(path.join(tmpDir, 'manifest.json'), JSON.stringify(report, null, 2));

    if (failed) {
      log(`Sauvegarde incomplète. Dossier partiel conservé : ${tmpDir}`);
      process.exitCode = 1;
      return;
    }

    await fs.promises.rm(finalDir, { recursive: true, force: true });
    await fs.promises.rename(tmpDir, finalDir);
    await applyRetention(root, log);

    const docs = report.databases.reduce((sum, db) => sum + db.documents, 0);
    const bytes = report.databases.reduce((sum, db) => sum + db.bytes, 0);
    log(`Sauvegarde terminée : ${finalDir} (${report.databases.length} bases, ${docs} documents, ${bytes} octets compressés)`);
  } catch (error) {
    log(`ERREUR : ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (client) await client.close().catch(() => {});
    if (lockPath) await fs.promises.unlink(lockPath).catch(() => {});
  }
}

main();
