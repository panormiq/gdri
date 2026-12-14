/**
 * Modules du site de test (gdri-dev uniquement).
 *
 *   node scripts/test-modules.js status
 *   node scripts/test-modules.js ensure
 *   node scripts/test-modules.js apply annuaire ia
 *   node scripts/test-modules.js reset
 *
 * La liste par defaut est backend/config/default-modules.json.
 * Le code vient de la branche develop de panormiq/gdri-modules.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT_FILES = ['README.md', '.gitignore', 'MODULE.md', 'STRUCTURE.md', 'ARCHITECTURE-IA-INTENTION.md'];
const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

function projectRoot() {
  const fromArg = process.argv.find((a) => a.startsWith('--root='));
  if (fromArg) return path.resolve(fromArg.slice('--root='.length));
  if (process.env.GDRI_PROJECT_ROOT) return path.resolve(process.env.GDRI_PROJECT_ROOT);
  return path.resolve(__dirname, '../..');
}

function assertTestSite(root) {
  if (path.basename(root).toLowerCase() !== 'gdri-dev') {
    throw new Error('Operation reservee au site de test (gdri-dev). Recu: ' + root);
  }
}

function git(cwd, args, allowFail) {
  try {
    const out = execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });
    return { code: 0, out: (out || '').trim() };
  } catch (err) {
    const code = err.status == null ? 1 : err.status;
    const stderr = (err.stderr || '').toString().trim();
    const stdout = (err.stdout || '').toString().trim();
    if (allowFail) return { code, out: stdout, err: stderr };
    throw new Error(stderr || stdout || err.message || 'git a echoue');
  }
}

function readDefaults(root) {
  const file = path.join(root, 'backend', 'config', 'default-modules.json');
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  const names = Array.isArray(parsed.modules) ? parsed.modules : [];
  names.forEach((name) => {
    if (!NAME_RE.test(name)) throw new Error('Nom de module invalide dans la liste par defaut: ' + name);
  });
  return names;
}

function ensureRepo(modulesPath) {
  const gitMeta = path.join(modulesPath, '.git');
  if (!fs.existsSync(gitMeta)) {
    fs.mkdirSync(modulesPath, { recursive: true });
    git(modulesPath, ['init']);
    git(modulesPath, ['remote', 'add', 'origin', 'https://github.com/panormiq/gdri-modules.git']);
  }
}

function fetchDevelop(cwd) {
  git(cwd, ['fetch', 'origin', 'develop']);
}

function remoteHas(modulesPath, rev, file) {
  return git(modulesPath, ['cat-file', '-e', rev + ':' + file], true).code === 0;
}

function readPackage(raw) {
  if (!raw) return { version: null, displayName: null };
  try {
    const pkg = JSON.parse(raw);
    return {
      version: pkg.version || null,
      displayName: pkg.displayName || pkg.app?.label || null
    };
  } catch (err) {
    return { version: null, displayName: null };
  }
}

function listRemoteModules(modulesPath, branch) {
  const rev = 'origin/' + branch;
  const listing = git(modulesPath, ['ls-tree', '--name-only', rev]).out;
  if (!listing) return [];
  return listing.split(/\r?\n/).filter((name) => {
    if (!name || name.includes('/') || name.startsWith('.')) return false;
    return remoteHas(modulesPath, rev, name + '/backend/package.json');
  });
}

function installedModules(modulesPath) {
  if (!fs.existsSync(modulesPath)) return [];
  return fs.readdirSync(modulesPath, { withFileTypes: true })
    .filter((ent) => ent.isDirectory() && ent.name !== '.git')
    .map((ent) => ent.name)
    .filter((name) => fs.existsSync(path.join(modulesPath, name, 'backend', 'package.json')));
}

function checkoutPaths(modulesPath, branch, names) {
  const rev = 'origin/' + branch;
  const existing = names.filter((name) => remoteHas(modulesPath, rev, name));
  if (!existing.length) return;
  git(modulesPath, ['checkout', '-f', rev, '--'].concat(existing));
}

function buildCatalog(root) {
  const branch = 'develop';
  const modulesPath = path.join(root, 'modules');
  const defaults = readDefaults(root);
  ensureRepo(modulesPath);
  fetchDevelop(modulesPath);
  fetchDevelop(root);

  const head = git(root, ['rev-parse', '--short', 'HEAD']).out;
  const remote = git(root, ['rev-parse', '--short', 'origin/develop']).out;
  const counts = git(root, ['rev-list', '--left-right', '--count', 'HEAD...origin/develop'], true).out || '0\t0';
  const parts = counts.split(/\s+/);
  const behind = Number(parts[1] || 0);

  const remoteNames = listRemoteModules(modulesPath, branch);
  const installed = new Set(installedModules(modulesPath));
  const names = Array.from(new Set(remoteNames.concat(defaults))).sort((a, b) => {
    const ad = defaults.includes(a) ? 0 : 1;
    const bd = defaults.includes(b) ? 0 : 1;
    if (ad !== bd) return ad - bd;
    return a.localeCompare(b);
  });

  const modules = names.map((name) => {
    const isInstalled = installed.has(name);
    const remoteRaw = remoteHas(modulesPath, 'origin/' + branch, name + '/backend/package.json')
      ? git(modulesPath, ['show', 'origin/' + branch + ':' + name + '/backend/package.json'], true).out
      : '';
    const remotePkg = readPackage(remoteRaw);
    let localPkg = { version: null, displayName: null };
    if (isInstalled) {
      try {
        localPkg = readPackage(fs.readFileSync(path.join(modulesPath, name, 'backend', 'package.json'), 'utf8'));
      } catch (err) {
        localPkg = { version: null, displayName: null };
      }
    }
    let state = 'absent';
    if (isInstalled) {
      const same = git(modulesPath, ['diff', '--quiet', 'origin/' + branch, '--', name], true).code === 0;
      state = same ? 'current' : 'behind';
    }
    return {
      name,
      displayName: localPkg.displayName || remotePkg.displayName || name,
      version: localPkg.version,
      remoteVersion: remotePkg.version,
      installed: isInstalled,
      default: defaults.includes(name),
      state
    };
  });

  return {
    cms: { head, remote, behind, branch },
    defaults,
    modules
  };
}

function applyNames(root, names) {
  const modulesPath = path.join(root, 'modules');
  ensureRepo(modulesPath);
  fetchDevelop(modulesPath);
  const remoteNames = new Set(listRemoteModules(modulesPath, 'develop'));
  const unique = Array.from(new Set(names));
  if (!unique.length) throw new Error('Aucun module selectionne.');
  unique.forEach((name) => {
    if (!NAME_RE.test(name)) throw new Error('Nom refuse: ' + name);
    if (!remoteNames.has(name)) throw new Error('Module absent de develop: ' + name);
  });
  checkoutPaths(modulesPath, 'develop', unique);
  unique.forEach((name) => console.error('Mis a jour: ' + name));
}

function resetModules(root) {
  const modulesPath = path.join(root, 'modules');
  const defaults = readDefaults(root);
  ensureRepo(modulesPath);
  fetchDevelop(modulesPath);

  if (fs.existsSync(modulesPath)) {
    for (const ent of fs.readdirSync(modulesPath, { withFileTypes: true })) {
      if (!ent.isDirectory() || ent.name === '.git') continue;
      if (defaults.includes(ent.name)) continue;
      fs.rmSync(path.join(modulesPath, ent.name), { recursive: true, force: true });
      console.error('Retire: ' + ent.name);
    }
  }

  const rev = 'origin/develop';
  const paths = defaults.filter((name) => remoteHas(modulesPath, rev, name));
  ROOT_FILES.forEach((file) => {
    if (remoteHas(modulesPath, rev, file)) paths.push(file);
  });
  checkoutPaths(modulesPath, 'develop', paths);
  defaults.forEach((name) => console.error('Reinstalle: ' + name));

  const resetScript = path.join(root, 'backend', 'scripts', 'reset-test-platform-db.js');
  execFileSync(process.execPath, [resetScript], {
    cwd: path.join(root, 'backend'),
    stdio: 'inherit',
    windowsHide: true
  });
}

function main() {
  const root = projectRoot();
  assertTestSite(root);
  const command = process.argv[2];
  const names = process.argv.slice(3).filter((arg) => !arg.startsWith('--root='));

  if (command === 'status') {
    process.stdout.write(JSON.stringify(buildCatalog(root)));
    return;
  }
  if (command === 'ensure') {
    const modulesPath = path.join(root, 'modules');
    ensureRepo(modulesPath);
    fetchDevelop(modulesPath);
    if (installedModules(modulesPath).length === 0) {
      checkoutPaths(modulesPath, 'develop', readDefaults(root));
      console.error('Modules par defaut installes.');
    } else {
      console.error('Modules deja presents: aucun module reecrit.');
    }
    return;
  }
  if (command === 'apply') {
    applyNames(root, names);
    return;
  }
  if (command === 'reset') {
    resetModules(root);
    return;
  }
  throw new Error('Commande inconnue: ' + command);
}

main();
