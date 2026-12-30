/**
 * Routes admin : modules, sync services, deploiement TEST + sync données.
 * Déploiement / sync : ADMIN_GDRI ou DEV.
 * Reload modules : ADMIN_GDRI uniquement.
 * Pas de mise à jour PROD depuis la console (manuel).
 * Fichier : backend/routes/admin.js
 */

const express = require('express');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { spawn, execFile } = require('child_process');
const moduleRegistry = require('../core/module-registry');
const { loadNewModules, loadNamedModule } = require('../core/module-loader');
const { applyModuleLicenses, isModuleLicensed } = require('../core/module-license');
const { listMissingAskedModules } = require('../core/optional-module');
const { syncServicesCatalogFromModules } = require('../core/services-catalog-sync');
const { authenticateJWT } = require('../config/jwt');

const projectRoot = path.resolve(__dirname, '../..');
const htdocsRoot = path.resolve(projectRoot, '..');
const gdriDevRoot = path.join(htdocsRoot, 'gdri-dev');
const gdriProdRoot = path.join(htdocsRoot, 'gdri');

function resolveTestRoot() {
  if (fs.existsSync(path.join(gdriDevRoot, '.git'))) return gdriDevRoot;
  if (path.basename(projectRoot).toLowerCase() === 'gdri-dev') return projectRoot;
  return projectRoot;
}

function isTestBackendProcess() {
  const port = String(process.env.PORT || '');
  const envFile = String(process.env.GDRI_ENV_FILE || '');
  if (port === '3001') return true;
  if (/\.env\.test$/i.test(envFile)) return true;
  return path.basename(projectRoot).toLowerCase() === 'gdri-dev';
}

function scheduleTestBackendRestart() {
  const updateScriptPath = resolveUpdateScript();
  const args = [
    '-NoProfile',
    '-ExecutionPolicy', 'Bypass',
    '-File', updateScriptPath,
    '-Target', 'Test',
    '-RestartOnly'
  ];
  const child = spawn('powershell.exe', args, {
    cwd: path.dirname(updateScriptPath),
    windowsHide: true,
    detached: true,
    stdio: 'ignore',
    env: process.env
  });
  child.unref();
}

const TEST_BACKEND_PORT = 3001;
const MODULE_SERVER_PORT = 3002;
const MODULE_NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function probeLocalHealth(port) {
  return new Promise((resolve) => {
    const req = http.get({
      hostname: '127.0.0.1',
      port,
      path: '/api/health',
      timeout: 2000
    }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        let health = null;
        try { health = JSON.parse(body); } catch (err) { health = null; }
        resolve({
          running: res.statusCode === 200 && health && health.status === 'ok',
          health
        });
      });
    });
    req.on('error', () => resolve({ running: false, health: null }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ running: false, health: null });
    });
  });
}

function probeTestServer() {
  return probeLocalHealth(TEST_BACKEND_PORT);
}

function probeModuleServer() {
  return probeLocalHealth(MODULE_SERVER_PORT);
}

async function waitForProbeState(probeFn, wantRunning, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let last = await probeFn();
  while (Date.now() < deadline) {
    if (last.running === wantRunning) return last;
    await sleep(500);
    last = await probeFn();
  }
  return last;
}

async function waitForTestServerState(wantRunning, timeoutMs) {
  return waitForProbeState(probeTestServer, wantRunning, timeoutMs);
}

async function waitForModuleServerState(wantRunning, timeoutMs) {
  return waitForProbeState(probeModuleServer, wantRunning, timeoutMs);
}

function requestTestApi(req, method, apiPath, body) {
  return new Promise((resolve, reject) => {
    const payload = body == null ? null : JSON.stringify(body);
    const headers = {
      Authorization: req.headers.authorization || '',
      'Content-Type': 'application/json'
    };
    if (payload) headers['Content-Length'] = Buffer.byteLength(payload);

    const proxyReq = http.request({
      hostname: '127.0.0.1',
      port: TEST_BACKEND_PORT,
      path: apiPath,
      method,
      headers,
      timeout: 20000
    }, (proxyRes) => {
      let raw = '';
      proxyRes.on('data', (chunk) => { raw += chunk; });
      proxyRes.on('end', () => {
        let json = null;
        try { json = JSON.parse(raw); } catch (err) { json = null; }
        resolve({ status: proxyRes.statusCode || 500, json, raw });
      });
    });
    proxyReq.on('error', (err) => reject(err));
    proxyReq.on('timeout', () => {
      proxyReq.destroy();
      reject(new Error('Serveur test injoignable'));
    });
    if (payload) proxyReq.write(payload);
    proxyReq.end();
  });
}

function startTestBackendProcess() {
  const root = resolveTestRoot();
  const ps1 = path.join(root, 'backend', 'Start-Backend.ps1');
  if (!fs.existsSync(ps1)) {
    throw new Error('Script introuvable: ' + ps1);
  }
  const child = spawn('powershell.exe', [
    '-NoProfile',
    '-ExecutionPolicy', 'Bypass',
    '-File', ps1,
    '-Mode', 'Test',
    '-SkipCloneHint'
  ], {
    cwd: path.join(root, 'backend'),
    windowsHide: true,
    detached: true,
    stdio: 'ignore',
    env: process.env
  });
  child.unref();
}

function resolveModuleServerDir() {
  return path.join(resolveTestRoot(), 'module-server');
}

function startModuleServerProcess() {
  const dir = resolveModuleServerDir();
  const serverFile = path.join(dir, 'server.js');
  if (!fs.existsSync(serverFile)) {
    throw new Error('Serveur de modules introuvable: ' + serverFile);
  }
  const env = { ...process.env };
  delete env.PORT;
  delete env.HOST;
  delete env.GDRI_ENV_FILE;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: dir,
    windowsHide: true,
    detached: true,
    stdio: 'ignore',
    env
  });
  child.unref();
}

function stopModuleServerProcess() {
  return new Promise((resolve, reject) => {
    const script = [
      '$conns = @(Get-NetTCPConnection -LocalPort 3002 -State Listen -ErrorAction SilentlyContinue)',
      'if ($conns.Count -eq 0) { Write-Output "already-off"; exit 0 }',
      '$pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique',
      'foreach ($procId in $pids) {',
      '  if ($procId -le 4) { throw "PID systeme $procId : arret refuse." }',
      '  Stop-Process -Id $procId -Force -ErrorAction Stop',
      '}',
      'Write-Output "stopped"'
    ].join('; ');
    execFile('powershell.exe', [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-Command', script
    ], { windowsHide: true, timeout: 20000 }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error((stderr || stdout || err.message || 'Arret du serveur de modules impossible').trim()));
        return;
      }
      resolve((stdout || '').trim());
    });
  });
}

function installModuleServerDeps() {
  return new Promise((resolve, reject) => {
    const dir = resolveModuleServerDir();
    const child = spawn('npm.cmd', ['install', '--omit=dev'], {
      cwd: dir,
      windowsHide: true,
      env: process.env
    });
    child.stdout.on('data', appendDeployLog);
    child.stderr.on('data', appendDeployLog);
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error('npm install du serveur de modules a echoue (code ' + code + ').'));
    });
  });
}

async function ensureModuleServerReady() {
  const dir = resolveModuleServerDir();
  if (!fs.existsSync(path.join(dir, 'server.js'))) {
    throw new Error('Serveur de modules introuvable: ' + dir);
  }
  const envPath = path.join(dir, '.env');
  const examplePath = path.join(dir, '.env.example');
  if (!fs.existsSync(envPath) && fs.existsSync(examplePath)) {
    fs.copyFileSync(examplePath, envPath);
    appendDeployLog('Fichier module-server/.env cree depuis .env.example.\n');
  }
  if (!fs.existsSync(path.join(dir, 'node_modules', 'express'))) {
    appendDeployLog('Installation des dependances du serveur de modules...\n');
    await installModuleServerDeps();
  }
}

function stopTestBackendProcess() {
  return new Promise((resolve, reject) => {
    const script = [
      '$conns = @(Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue)',
      'if ($conns.Count -eq 0) { Write-Output "already-off"; exit 0 }',
      '$pids = $conns | Select-Object -ExpandProperty OwningProcess -Unique',
      'foreach ($procId in $pids) {',
      '  if ($procId -le 4) { throw "PID systeme $procId : arret refuse." }',
      '  Stop-Process -Id $procId -Force -ErrorAction Stop',
      '}',
      'Write-Output "stopped"'
    ].join('; ');
    execFile('powershell.exe', [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-Command', script
    ], { windowsHide: true, timeout: 20000 }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error((stderr || stdout || err.message || 'Arret du serveur test impossible').trim()));
        return;
      }
      resolve((stdout || '').trim());
    });
  });
}

function resolveUpdateScript() {
  const candidates = [
    path.join(resolveTestRoot(), 'demarrage', 'Update-From-Git.ps1'),
    path.join(projectRoot, 'demarrage', 'Update-From-Git.ps1'),
    path.join(gdriProdRoot, 'demarrage', 'Update-From-Git.ps1')
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function resolveCloneScript() {
  const candidates = [
    path.join(resolveTestRoot(), 'backend', 'scripts', 'clone-mongo-to-test.js'),
    path.join(projectRoot, 'backend', 'scripts', 'clone-mongo-to-test.js'),
    path.join(gdriProdRoot, 'backend', 'scripts', 'clone-mongo-to-test.js')
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

let deployState = {
  running: false,
  action: null,
  startedAt: null,
  finishedAt: null,
  exitCode: null,
  log: '',
  triggeredBy: null,
  error: null
};

function getDeployState() {
  return { ...deployState };
}

function runGit(args, cwd) {
  return new Promise((resolve) => {
    execFile('git', args, { cwd: cwd || projectRoot, windowsHide: true }, (err, stdout, stderr) => {
      resolve({
        ok: !err,
        stdout: (stdout || '').trim(),
        stderr: (stderr || '').trim(),
        error: err ? (err.message || String(err)) : null
      });
    });
  });
}

async function readGitStatus(cwd) {
  const root = cwd || resolveTestRoot();
  const [branch, head, status, remote] = await Promise.all([
    runGit(['rev-parse', '--abbrev-ref', 'HEAD'], root),
    runGit(['log', '-1', '--oneline'], root),
    runGit(['status', '-sb'], root),
    runGit(['rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'], root)
  ]);
  return {
    branch: branch.stdout || null,
    head: head.stdout || null,
    status: status.stdout || null,
    upstream: remote.ok ? remote.stdout : null,
    projectRoot: root
  };
}

function beginDeployState(action, triggeredBy) {
  deployState = {
    running: true,
    action,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    exitCode: null,
    log: '',
    triggeredBy: triggeredBy || null,
    error: null
  };
}

function appendDeployLog(chunk) {
  deployState.log = (deployState.log + chunk.toString()).slice(-30000);
}

function finishDeployState(code, errorMessage) {
  deployState.running = false;
  deployState.finishedAt = new Date().toISOString();
  deployState.exitCode = code == null ? 1 : code;
  if (errorMessage) deployState.error = errorMessage;
}

function runUpdateScript({ target, restartBackend, force, triggeredBy }) {
  return new Promise((resolve, reject) => {
    if (deployState.running) {
      return reject(new Error('Une operation est deja en cours'));
    }

    const updateScriptPath = resolveUpdateScript();
    if (!fs.existsSync(updateScriptPath)) {
      return reject(new Error('Script introuvable: ' + updateScriptPath));
    }

    const args = [
      '-NoProfile',
      '-ExecutionPolicy', 'Bypass',
      '-File', updateScriptPath,
      '-Target', target
    ];
    if (restartBackend) args.push('-RestartBackend');
    if (force) args.push('-Force');

    beginDeployState(`update-${String(target).toLowerCase()}`, triggeredBy);
    appendDeployLog('powershell ' + args.join(' ') + '\n');

    const child = spawn('powershell.exe', args, {
      cwd: path.dirname(updateScriptPath),
      windowsHide: true,
      env: process.env
    });

    child.stdout.on('data', appendDeployLog);
    child.stderr.on('data', appendDeployLog);

    child.on('error', (err) => {
      finishDeployState(1, err.message);
      reject(err);
    });

    child.on('close', (code) => {
      finishDeployState(code);
      resolve(getDeployState());
    });
  });
}

function runCloneMongoScript({ drop, triggeredBy }) {
  return new Promise((resolve, reject) => {
    if (deployState.running) {
      return reject(new Error('Une operation est deja en cours'));
    }

    const scriptPath = resolveCloneScript();
    if (!fs.existsSync(scriptPath)) {
      return reject(new Error('Script introuvable: ' + scriptPath));
    }

    const backendDir = path.dirname(path.dirname(scriptPath));
    const args = [scriptPath];
    if (drop) args.push('--drop');

    beginDeployState('sync-test-data', triggeredBy);
    appendDeployLog('node ' + args.join(' ') + '\n');
    appendDeployLog('cwd: ' + backendDir + '\n');

    const child = spawn(process.execPath, args, {
      cwd: backendDir,
      windowsHide: true,
      env: {
        ...process.env,
        // Force lecture du .env prod (source) depuis le backend qui lance le script
        GDRI_ENV_FILE: process.env.GDRI_ENV_FILE || '.env'
      }
    });

    child.stdout.on('data', appendDeployLog);
    child.stderr.on('data', appendDeployLog);

    child.on('error', (err) => {
      finishDeployState(1, err.message);
      reject(err);
    });

    child.on('close', (code) => {
      finishDeployState(code);
      resolve(getDeployState());
    });
  });
}

function requireAdminGdri(req, res, next) {
  if (req.user && req.user.role === 'ADMIN_GDRI') {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Accès refusé. Réservé aux administrateurs GDRI.'
  });
}

function requireDeployAccess(req, res, next) {
  const role = req.user && req.user.role;
  if (role === 'ADMIN_GDRI' || role === 'DEV') {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: 'Accès refusé. Réservé aux rôles ADMIN_GDRI ou DEV.'
  });
}

function triggeredByFromReq(req) {
  return {
    userId: req.user.id || req.user._id || null,
    email: req.user.email || null,
    role: req.user.role
  };
}

function moduleServerConfig() {
  return {
    url: String(process.env.GDRI_MODULE_SERVER_URL || '').replace(/\/$/, ''),
    key: String(process.env.GDRI_INSTALL_KEY || '').trim()
  };
}

function moduleServerEnabled() {
  const cfg = moduleServerConfig();
  return Boolean(cfg.url && cfg.key);
}

async function fetchModuleServer(apiPath) {
  const cfg = moduleServerConfig();
  const res = await fetch(cfg.url + apiPath, {
    headers: { 'X-Install-Key': cfg.key }
  });
  return res;
}

function readInstalledModule(root, name) {
  const packagePath = path.join(root, 'modules', name, 'backend', 'package.json');
  if (!fs.existsSync(packagePath)) return { installed: false, version: null, displayName: null };
  try {
    const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
    return {
      installed: true,
      version: pkg.version || null,
      displayName: pkg.displayName || pkg.app?.label || name
    };
  } catch (err) {
    return { installed: true, version: null, displayName: name };
  }
}

async function buildCatalogFromModuleServer() {
  const res = await fetchModuleServer('/api/catalog');
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || 'Catalogue serveur de modules indisponible.');
  }
  const root = resolveTestRoot();
  const modules = (json.modules || []).map((item) => {
    const local = readInstalledModule(root, item.name);
    let state = 'absent';
    if (local.installed) {
      state = local.version && item.version && local.version !== item.version ? 'behind' : 'current';
    }
    return {
      name: item.name,
      displayName: local.displayName || item.displayName || item.name,
      version: local.version,
      remoteVersion: item.version,
      installed: local.installed,
      default: ['annuaire', 'ia', 'prompt'].includes(item.name),
      licensed: item.licensed !== false,
      integrated: !!item.integrated,
      state
    };
  });
  return {
    cms: { head: null, remote: null, behind: 0, branch: 'develop' },
    source: 'module-server',
    modules
  };
}

function downloadModulePackage(name, destZip) {
  return new Promise(async (resolve, reject) => {
    try {
      const res = await fetchModuleServer('/api/modules/' + encodeURIComponent(name) + '/package');
      if (!res.ok) {
        let message = 'Telechargement refuse.';
        try {
          const json = await res.json();
          if (json.message) message = json.message;
        } catch (err) { /* zip ou texte */ }
        reject(new Error(name + ' : ' + message));
        return;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      fs.writeFileSync(destZip, buf);
      resolve();
    } catch (err) {
      reject(err);
    }
  });
}

function extractModulePackage(zipPath, modulesRoot) {
  return new Promise((resolve, reject) => {
    const script = [
      '$ErrorActionPreference = "Stop"',
      'if (Test-Path "' + modulesRoot.replace(/\\/g, '\\\\') + '") { } else { New-Item -ItemType Directory -Path "' + modulesRoot.replace(/\\/g, '\\\\') + '" | Out-Null }',
      'Expand-Archive -LiteralPath "' + zipPath.replace(/\\/g, '\\\\') + '" -DestinationPath "' + modulesRoot.replace(/\\/g, '\\\\') + '" -Force'
    ].join('; ');
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], {
      windowsHide: true,
      timeout: 60000
    }, (err, stdout, stderr) => {
      if (err) reject(new Error((stderr || stdout || err.message).trim()));
      else resolve();
    });
  });
}

async function applyModulesFromServer(names) {
  const root = resolveTestRoot();
  const modulesRoot = path.join(root, 'modules');
  const tmpDir = path.join(root, 'backend', 'storage', 'module-packages');
  if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
  const logs = [];
  for (const name of names) {
    if (!MODULE_NAME_RE.test(name)) throw new Error('Nom refuse: ' + name);
    if (!isModuleLicensed(name) && moduleServerEnabled()) {
      // Le controle local peut etre large avant reload ; le serveur refusera si besoin.
    }
    const zipPath = path.join(tmpDir, name + '.zip');
    appendDeployLog('Telechargement ' + name + ' depuis le serveur de modules...\n');
    await downloadModulePackage(name, zipPath);
    const targetDir = path.join(modulesRoot, name);
    if (fs.existsSync(targetDir)) fs.rmSync(targetDir, { recursive: true, force: true });
    await extractModulePackage(zipPath, modulesRoot);
    logs.push('Installe: ' + name);
    appendDeployLog('Installe: ' + name + '\n');
  }
  return logs;
}

async function activateInstalledModules(req, names, app, db) {
  const probe = await probeTestServer();
  if (!probe.running) {
    return {
      loaded: [],
      restart: false,
      errors: [],
      message: 'Modules installés. Allume le serveur TEST pour les charger.'
    };
  }

  const loaded = [];
  const errors = [];
  let restart = false;

  if (isTestBackendProcess()) {
    moduleRegistry.rediscover();
    await applyModuleLicenses();
  }

  for (const name of names) {
    try {
      if (!isTestBackendProcess()) {
        const proxied = await requestTestApi(req, 'POST', '/api/admin/deploy/modules/load', { name });
        const payload = proxied.json || {};
        if ((proxied.status || 500) >= 400 || !payload.success) {
          errors.push(name + ' : ' + (payload.message || 'chargement impossible'));
          continue;
        }
        if (payload.selfRestart) restart = true;
        else loaded.push(name);
        continue;
      }

      const result = await loadNamedModule(app, db, name);
      if (!result.ok) {
        errors.push(name + ' : ' + (result.message || 'chargement impossible'));
        continue;
      }
      if (result.alreadyLoaded) restart = true;
      else loaded.push(name);
    } catch (error) {
      errors.push(name + ' : ' + (error.message || 'chargement impossible'));
    }
  }

  if (loaded.length > 0 && isTestBackendProcess()) {
    await syncServicesCatalogFromModules();
  }
  if (restart && isTestBackendProcess()) {
    scheduleTestBackendRestart();
  }

  let message = 'Modules installés et chargés.';
  if (restart) message = 'Modules mis à jour. Le serveur TEST se relance pour prendre le code à jour.';
  else if (!loaded.length && errors.length) message = 'Modules installés, mais le chargement a échoué.';
  else if (errors.length) message = 'Certains modules sont installés, le chargement a échoué pour : ' + errors.join(' ; ');

  return { loaded, restart, errors, message };
}

function testModulesScript() {
  return path.join(resolveTestRoot(), 'backend', 'scripts', 'test-modules.js');
}

function runTestModules(command, names) {
  return new Promise((resolve, reject) => {
    const scriptPath = testModulesScript();
    if (!fs.existsSync(scriptPath)) {
      return reject(new Error('Script introuvable: ' + scriptPath));
    }
    const root = resolveTestRoot();
    const args = [scriptPath, command].concat(names || []).concat(['--root=' + root]);
    const child = spawn(process.execPath, args, {
      cwd: path.join(root, 'backend'),
      windowsHide: true,
      env: { ...process.env, GDRI_PROJECT_ROOT: root }
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    child.on('error', reject);
    child.on('close', (code) => {
      resolve({ code: code == null ? 1 : code, stdout, stderr });
    });
  });
}

function runTestModulesJob(action, command, names, triggeredBy) {
  return new Promise((resolve, reject) => {
    if (deployState.running) {
      return reject(new Error('Une operation est deja en cours'));
    }
    beginDeployState(action, triggeredBy);
    const scriptPath = testModulesScript();
    const root = resolveTestRoot();
    const args = [scriptPath, command].concat(names || []).concat(['--root=' + root]);
    appendDeployLog('node ' + args.join(' ') + '\n');
    const child = spawn(process.execPath, args, {
      cwd: path.join(root, 'backend'),
      windowsHide: true,
      env: { ...process.env, GDRI_PROJECT_ROOT: root }
    });
    child.stdout.on('data', appendDeployLog);
    child.stderr.on('data', appendDeployLog);
    child.on('error', (err) => {
      finishDeployState(1, err.message);
      reject(err);
    });
    child.on('close', (code) => {
      finishDeployState(code);
      resolve(getDeployState());
    });
  });
}

function createAdminRouter(app, db) {
  const router = express.Router();

  router.post('/modules/reload', authenticateJWT, requireAdminGdri, async (req, res) => {
    try {
      moduleRegistry.rediscover();
      await applyModuleLicenses();
      const catalog = await syncServicesCatalogFromModules();
      const newlyLoaded = await loadNewModules(app, db);
      res.json({
        success: true,
        message: newlyLoaded.length > 0
          ? newlyLoaded.length + ' module(s) chargé(s) à chaud.'
          : 'Aucun nouveau module à charger.',
        newlyLoaded,
        servicesCatalog: catalog
      });
    } catch (error) {
      console.error('Erreur reload modules:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Erreur lors du rechargement des modules.'
      });
    }
  });

  router.post('/services/sync', authenticateJWT, requireAdminGdri, async (req, res) => {
    try {
      moduleRegistry.rediscover();
      const catalog = await syncServicesCatalogFromModules();
      res.json({
        success: true,
        message: 'Catalogue services synchronisé (' + catalog.synced + ' module(s)).',
        data: catalog
      });
    } catch (error) {
      console.error('Erreur sync services:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Erreur synchronisation catalogue services.'
      });
    }
  });

  router.get('/modules/status', authenticateJWT, requireAdminGdri, (req, res) => {
    const modules = moduleRegistry.getModules().map(m => ({
      name: m.name,
      displayName: m.displayName || m.name,
      loaded: m.loaded,
      enabled: m.enabled,
      routes: m.routes || []
    }));
    res.json({ success: true, modules });
  });

  router.get('/deploy/server', authenticateJWT, requireDeployAccess, async (req, res) => {
    try {
      const probe = await probeTestServer();
      res.json({
        success: true,
        data: {
          running: !!probe.running,
          port: TEST_BACKEND_PORT,
          url: 'https://test.gdri.fr',
          loadedModules: (probe.health && probe.health.loadedModules) || [],
          modules: (probe.health && probe.health.modules) || 0
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message || 'Erreur etat serveur TEST' });
    }
  });

  router.post('/deploy/server/start', authenticateJWT, requireDeployAccess, async (req, res) => {
    if (getDeployState().running) {
      return res.status(409).json({ success: false, message: 'Une operation est deja en cours.', data: getDeployState() });
    }
    try {
      const current = await probeTestServer();
      if (current.running) {
        return res.json({
          success: true,
          message: 'Le serveur TEST est deja allume.',
          data: { running: true, port: TEST_BACKEND_PORT }
        });
      }
      beginDeployState('server-start', triggeredByFromReq(req));
      appendDeployLog('Demarrage du backend TEST sur le port 3001...\n');
      startTestBackendProcess();
      const probe = await waitForTestServerState(true, 25000);
      if (!probe.running) {
        finishDeployState(1, 'Le serveur TEST ne repond pas apres le demarrage.');
        return res.status(500).json({
          success: false,
          message: 'Le serveur TEST ne repond pas encore. Verifie le journal.',
          data: getDeployState()
        });
      }
      appendDeployLog('Serveur TEST allume.\n');
      finishDeployState(0);
      res.json({
        success: true,
        message: 'Serveur TEST allume.',
        data: { running: true, port: TEST_BACKEND_PORT, deploy: getDeployState() }
      });
    } catch (error) {
      if (getDeployState().running) finishDeployState(1, error.message);
      res.status(500).json({ success: false, message: error.message || 'Echec demarrage serveur TEST' });
    }
  });

  router.post('/deploy/server/stop', authenticateJWT, requireDeployAccess, async (req, res) => {
    if (getDeployState().running) {
      return res.status(409).json({ success: false, message: 'Une operation est deja en cours.', data: getDeployState() });
    }
    try {
      const current = await probeTestServer();
      if (!current.running) {
        return res.json({
          success: true,
          message: 'Le serveur TEST est deja eteint.',
          data: { running: false, port: TEST_BACKEND_PORT }
        });
      }

      if (isTestBackendProcess()) {
        res.json({
          success: true,
          selfStop: true,
          message: 'Le serveur TEST s eteint.',
          data: { running: false, port: TEST_BACKEND_PORT }
        });
        setTimeout(() => {
          console.log('Arret du backend TEST demande depuis la console deploiement...');
          process.exit(0);
        }, 400);
        return;
      }

      beginDeployState('server-stop', triggeredByFromReq(req));
      appendDeployLog('Arret du backend TEST (port 3001 uniquement)...\n');
      await stopTestBackendProcess();
      const probe = await waitForTestServerState(false, 15000);
      if (probe.running) {
        finishDeployState(1, 'Le port 3001 repond encore.');
        return res.status(500).json({
          success: false,
          message: 'Le serveur TEST ne s est pas arrete.',
          data: getDeployState()
        });
      }
      appendDeployLog('Serveur TEST eteint.\n');
      finishDeployState(0);
      res.json({
        success: true,
        message: 'Serveur TEST eteint.',
        data: { running: false, port: TEST_BACKEND_PORT, deploy: getDeployState() }
      });
    } catch (error) {
      if (getDeployState().running) finishDeployState(1, error.message);
      res.status(500).json({ success: false, message: error.message || 'Echec arret serveur TEST' });
    }
  });

  router.get('/deploy/module-server', authenticateJWT, requireDeployAccess, async (req, res) => {
    try {
      const probe = await probeModuleServer();
      res.json({
        success: true,
        data: {
          running: !!probe.running,
          port: MODULE_SERVER_PORT,
          modules: (probe.health && probe.health.modules) || 0,
          source: (probe.health && probe.health.source) || null
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message || 'Erreur etat serveur de modules' });
    }
  });

  router.post('/deploy/module-server/start', authenticateJWT, requireDeployAccess, async (req, res) => {
    if (getDeployState().running) {
      return res.status(409).json({ success: false, message: 'Une operation est deja en cours.', data: getDeployState() });
    }
    try {
      const current = await probeModuleServer();
      if (current.running) {
        return res.json({
          success: true,
          message: 'Le serveur de modules est deja allume.',
          data: { running: true, port: MODULE_SERVER_PORT }
        });
      }
      beginDeployState('module-server-start', triggeredByFromReq(req));
      appendDeployLog('Demarrage du serveur de modules sur le port 3002...\n');
      await ensureModuleServerReady();
      startModuleServerProcess();
      const probe = await waitForModuleServerState(true, 20000);
      if (!probe.running) {
        finishDeployState(1, 'Le serveur de modules ne repond pas apres le demarrage.');
        return res.status(500).json({
          success: false,
          message: 'Le serveur de modules ne repond pas encore. Verifie le journal.',
          data: getDeployState()
        });
      }
      appendDeployLog('Serveur de modules allume.\n');
      finishDeployState(0);
      res.json({
        success: true,
        message: 'Serveur de modules allume.',
        data: { running: true, port: MODULE_SERVER_PORT, deploy: getDeployState() }
      });
    } catch (error) {
      if (getDeployState().running) finishDeployState(1, error.message);
      res.status(500).json({ success: false, message: error.message || 'Echec demarrage serveur de modules' });
    }
  });

  router.post('/deploy/module-server/stop', authenticateJWT, requireDeployAccess, async (req, res) => {
    if (getDeployState().running) {
      return res.status(409).json({ success: false, message: 'Une operation est deja en cours.', data: getDeployState() });
    }
    try {
      const current = await probeModuleServer();
      if (!current.running) {
        return res.json({
          success: true,
          message: 'Le serveur de modules est deja eteint.',
          data: { running: false, port: MODULE_SERVER_PORT }
        });
      }
      beginDeployState('module-server-stop', triggeredByFromReq(req));
      appendDeployLog('Arret du serveur de modules (port 3002)...\n');
      await stopModuleServerProcess();
      const probe = await waitForModuleServerState(false, 15000);
      if (probe.running) {
        finishDeployState(1, 'Le port 3002 repond encore.');
        return res.status(500).json({
          success: false,
          message: 'Le serveur de modules ne s est pas arrete.',
          data: getDeployState()
        });
      }
      appendDeployLog('Serveur de modules eteint.\n');
      finishDeployState(0);
      res.json({
        success: true,
        message: 'Serveur de modules eteint.',
        data: { running: false, port: MODULE_SERVER_PORT, deploy: getDeployState() }
      });
    } catch (error) {
      if (getDeployState().running) finishDeployState(1, error.message);
      res.status(500).json({ success: false, message: error.message || 'Echec arret serveur de modules' });
    }
  });

  router.post('/deploy/module-server/update', authenticateJWT, requireDeployAccess, async (req, res) => {
    if (getDeployState().running) {
      return res.status(409).json({ success: false, message: 'Une operation est deja en cours.', data: getDeployState() });
    }
    try {
      beginDeployState('module-server-update', triggeredByFromReq(req));
      appendDeployLog('Mise a jour du serveur de modules...\n');
      await installModuleServerDeps();
      const current = await probeModuleServer();
      if (current.running) {
        appendDeployLog('Relance du serveur de modules...\n');
        await stopModuleServerProcess();
        await waitForModuleServerState(false, 10000);
      }
      startModuleServerProcess();
      const probe = await waitForModuleServerState(true, 20000);
      if (!probe.running) {
        finishDeployState(1, 'Le serveur de modules ne repond pas apres la mise a jour.');
        return res.status(500).json({
          success: false,
          message: 'Le serveur de modules ne repond pas encore. Verifie le journal.',
          data: getDeployState()
        });
      }
      appendDeployLog('Serveur de modules a jour et allume.\n');
      finishDeployState(0);
      res.json({
        success: true,
        message: 'Serveur de modules mis a jour.',
        data: { running: true, port: MODULE_SERVER_PORT, deploy: getDeployState() }
      });
    } catch (error) {
      if (getDeployState().running) finishDeployState(1, error.message);
      res.status(500).json({ success: false, message: error.message || 'Echec mise a jour serveur de modules' });
    }
  });

  router.get('/deploy/status', authenticateJWT, requireDeployAccess, async (req, res) => {
    try {
      const git = await readGitStatus(resolveTestRoot());
      const probe = await probeTestServer();
      const moduleProbe = await probeModuleServer();
      res.json({
        success: true,
        data: {
          git,
          server: {
            running: !!probe.running,
            port: TEST_BACKEND_PORT,
            loadedModules: (probe.health && probe.health.loadedModules) || [],
            missingModules: (probe.health && probe.health.missingModules) || listMissingAskedModules()
          },
          moduleServer: {
            running: !!moduleProbe.running,
            port: MODULE_SERVER_PORT,
            modules: (moduleProbe.health && moduleProbe.health.modules) || 0,
            source: (moduleProbe.health && moduleProbe.health.source) || null
          },
          deploy: getDeployState(),
          availableActions: [
            {
              id: 'update-test',
              label: 'Mettre a jour TEST (develop)',
              description: 'git pull develop dans gdri-dev + restart backend :3001',
              allowedFromConsole: true
            },
            {
              id: 'sync-test-data',
              label: 'Sync donnees prod → test',
              description: 'Clone GDR-INNOVATION vers GDR-INNOVATION-TEST',
              allowedFromConsole: true
            }
          ]
        }
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message || 'Erreur status deploy' });
    }
  });

  router.get('/deploy/modules', authenticateJWT, requireDeployAccess, async (req, res) => {
    try {
      let catalog;
      if (moduleServerEnabled()) {
        catalog = await buildCatalogFromModuleServer();
      } else {
      const result = await runTestModules('status');
      if (result.code !== 0) {
        return res.status(500).json({
          success: false,
          message: (result.stderr || result.stdout || 'Echec lecture des modules').trim()
        });
      }
      catalog = JSON.parse(result.stdout);
      }
      const probe = await probeTestServer();
      const loaded = new Set((probe.health && probe.health.loadedModules) || []);
      catalog.server = { running: !!probe.running, port: TEST_BACKEND_PORT };
      catalog.modules = (catalog.modules || []).map((mod) => ({
        ...mod,
        loaded: probe.running ? loaded.has(mod.name) : false
      }));
      res.json({ success: true, data: catalog });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message || 'Echec lecture des modules' });
    }
  });

  router.post('/deploy/modules/apply', authenticateJWT, requireDeployAccess, async (req, res) => {
    if (getDeployState().running) {
      return res.status(409).json({ success: false, message: 'Une operation est deja en cours.', data: getDeployState() });
    }
    const names = Array.isArray(req.body?.names) ? req.body.names.map((n) => String(n)) : [];
    if (!names.length) {
      return res.status(400).json({ success: false, message: 'Selectionne au moins un module.' });
    }
    try {
      if (moduleServerEnabled()) {
        if (getDeployState().running) {
          return res.status(409).json({ success: false, message: 'Une operation est deja en cours.', data: getDeployState() });
        }
        beginDeployState('modules-apply', triggeredByFromReq(req));
        try {
          await applyModulesFromServer(names);
          const activation = await activateInstalledModules(req, names, app, db);
          finishDeployState(activation.errors.length ? 1 : 0, activation.errors.join(' ; ') || null);
          return res.json({
            success: activation.errors.length === 0,
            selfRestart: !!activation.restart,
            message: activation.message,
            data: { ...getDeployState(), activation }
          });
        } catch (error) {
          finishDeployState(1, error.message);
          return res.status(500).json({
            success: false,
            message: error.message || 'Echec telechargement des modules',
            data: getDeployState()
          });
        }
      }
      const result = await runTestModulesJob('modules-apply', 'apply', names, triggeredByFromReq(req));
      if (result.exitCode !== 0) {
        return res.json({
          success: false,
          message: 'Mise a jour des modules terminee avec erreur.',
          data: result
        });
      }
      const activation = await activateInstalledModules(req, names, app, db);
      res.json({
        success: activation.errors.length === 0,
        selfRestart: !!activation.restart,
        message: activation.message,
        data: { ...result, activation }
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message || 'Echec mise a jour des modules' });
    }
  });

  router.post('/deploy/modules/load', authenticateJWT, requireDeployAccess, async (req, res) => {
    const name = String(req.body?.name || '').trim();
    if (!MODULE_NAME_RE.test(name)) {
      return res.status(400).json({ success: false, message: 'Nom de module invalide.' });
    }

    try {
      const probe = await probeTestServer();
      if (!probe.running) {
        return res.status(409).json({
          success: false,
          message: 'Allume le serveur TEST avant de charger un module.'
        });
      }

      if (!isTestBackendProcess()) {
        const proxied = await requestTestApi(req, 'POST', '/api/admin/deploy/modules/load', { name });
        const payload = proxied.json || { success: false, message: proxied.raw || 'Reponse serveur test illisible' };
        return res.status(proxied.status).json(payload);
      }

      const result = await loadNamedModule(app, db, name);
      if (!result.ok) {
        return res.status(400).json({ success: false, message: result.message || 'Chargement impossible.' });
      }

      if (result.alreadyLoaded) {
        scheduleTestBackendRestart();
        return res.json({
          success: true,
          selfRestart: true,
          message: 'Module deja en memoire. Le serveur TEST se relance pour prendre le code a jour.',
          data: { name, restarted: true }
        });
      }

      const catalog = await syncServicesCatalogFromModules();
      res.json({
        success: true,
        message: 'Module charge : ' + name,
        data: { name, loaded: true, servicesCatalog: catalog }
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message || 'Echec chargement du module' });
    }
  });

  router.post('/deploy/reset-test', authenticateJWT, requireDeployAccess, async (req, res) => {
    if (req.body?.confirm !== 'RESET-TEST') {
      return res.status(400).json({ success: false, message: 'Confirmation refusee.' });
    }
    if (getDeployState().running) {
      return res.status(409).json({ success: false, message: 'Une operation est deja en cours.', data: getDeployState() });
    }
    try {
      const result = await runTestModulesJob('reset-test', 'reset', [], triggeredByFromReq(req));
      res.json({
        success: result.exitCode === 0,
        message: result.exitCode === 0
          ? 'Site de test reinitialise (utilisateurs conserves, modules par defaut reinstalles). Relance le backend test.'
          : 'Reset termine avec erreur.',
        data: result
      });
    } catch (error) {
      res.status(500).json({ success: false, message: error.message || 'Echec reset TEST' });
    }
  });

  router.post('/deploy/update-test', authenticateJWT, requireDeployAccess, async (req, res) => {
    if (getDeployState().running) {
      return res.status(409).json({
        success: false,
        message: 'Une operation est deja en cours.',
        data: getDeployState()
      });
    }

    const restartBackend = req.body?.restartBackend !== false;
    const force = req.body?.force === true;
    const selfRestart = restartBackend && isTestBackendProcess();

    try {
      if (selfRestart) {
        const pulled = await runUpdateScript({
          target: 'Test',
          restartBackend: false,
          force,
          triggeredBy: triggeredByFromReq(req)
        });
        if (pulled.exitCode !== 0) {
          return res.json({
            success: false,
            message: 'Mise a jour TEST terminee avec erreur (code ' + pulled.exitCode + ').',
            data: pulled
          });
        }
        scheduleTestBackendRestart();
        return res.json({
          success: true,
          selfRestart: true,
          message: 'Code test a jour. Le serveur test se relance.',
          data: pulled
        });
      }

      const result = await runUpdateScript({
        target: 'Test',
        restartBackend,
        force,
        triggeredBy: triggeredByFromReq(req)
      });
      res.json({
        success: result.exitCode === 0,
        message: result.exitCode === 0
          ? 'Mise a jour TEST terminee.'
          : 'Mise a jour TEST terminee avec erreur (code ' + result.exitCode + ').',
        data: result
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message || 'Echec lancement mise a jour TEST'
      });
    }
  });

  router.post('/deploy/sync-test-data', authenticateJWT, requireDeployAccess, async (req, res) => {
    if (getDeployState().running) {
      return res.status(409).json({
        success: false,
        message: 'Une operation est deja en cours.',
        data: getDeployState()
      });
    }

    const drop = req.body?.drop !== false;

    try {
      const result = await runCloneMongoScript({
        drop,
        triggeredBy: triggeredByFromReq(req)
      });
      res.json({
        success: result.exitCode === 0,
        message: result.exitCode === 0
          ? 'Synchronisation donnees TEST terminee.'
          : 'Synchronisation terminee avec erreur (code ' + result.exitCode + ').',
        data: result
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: error.message || 'Echec sync donnees TEST'
      });
    }
  });

  // PROD : volontairement absent de la console (manuel uniquement)
  router.post('/deploy/update-prod', authenticateJWT, requireDeployAccess, (req, res) => {
    return res.status(403).json({
      success: false,
      message: 'Mise a jour PROD desactivee. Faites un merge develop→master puis git pull manuel dans htdocs/gdri.'
    });
  });

  router.post('/restart', authenticateJWT, requireAdminGdri, (req, res) => {
    if (process.env.ALLOW_ADMIN_RESTART !== 'true' && process.env.ALLOW_ADMIN_RESTART !== '1') {
      return res.status(403).json({
        success: false,
        message: 'Redémarrage désactivé. Définir ALLOW_ADMIN_RESTART=true pour l\'activer.'
      });
    }
    res.json({
      success: true,
      message: 'Redémarrage demandé. Le processus va s\'arrêter ; le gestionnaire (PM2, systemd) le relancera.'
    });
    setTimeout(() => {
      console.log('Arret demande par l admin (redemarrage)...');
      process.exit(0);
    }, 500);
  });

  return router;
}

module.exports = createAdminRouter;
