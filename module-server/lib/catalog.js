const fs = require('fs');
const path = require('path');

const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

function readPackage(moduleDir) {
  const packagePath = path.join(moduleDir, 'backend', 'package.json');
  if (!fs.existsSync(packagePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  } catch (err) {
    return null;
  }
}

function listCatalog(modulesSource) {
  if (!modulesSource || !fs.existsSync(modulesSource)) return [];
  return fs.readdirSync(modulesSource, { withFileTypes: true })
    .filter((ent) => ent.isDirectory() && NAME_RE.test(ent.name) && !ent.name.startsWith('_'))
    .map((ent) => {
      const moduleDir = path.join(modulesSource, ent.name);
      const pkg = readPackage(moduleDir);
      if (!pkg) return null;
      return {
        name: ent.name,
        displayName: pkg.displayName || pkg.app?.label || ent.name,
        version: pkg.version || null,
        description: pkg.description || '',
        integrated: ['ia', 'mail', 'prompt'].includes(ent.name)
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function moduleDir(modulesSource, name) {
  if (!NAME_RE.test(name)) return null;
  const dir = path.join(modulesSource, name);
  if (!fs.existsSync(path.join(dir, 'backend', 'package.json'))) return null;
  return dir;
}

module.exports = { NAME_RE, listCatalog, moduleDir };
