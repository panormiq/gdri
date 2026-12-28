/**
 * Charge un module seulement s'il est installe.
 * Le CMS doit pouvoir demarrer meme si modules/ est vide.
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const ASK_INSTALL = ['mail', 'annuaire', 'ia', 'prompt'];
const missing = new Set();

function moduleRoot(name) {
  return path.join(PROJECT_ROOT, 'modules', String(name || '').trim());
}

function isModuleInstalled(name) {
  const root = moduleRoot(name);
  return fs.existsSync(path.join(root, 'backend', 'package.json'))
    || fs.existsSync(path.join(root, 'backend', 'index.js'));
}

function missingModuleError(name) {
  const error = new Error(
    'Le module « ' + name + ' » n’est pas installé. Installez-le depuis Déploiement, puis réessayez.'
  );
  error.code = 'MODULE_NOT_INSTALLED';
  error.moduleName = name;
  error.status = 503;
  return error;
}

function requireModule(name, relativePath) {
  const target = relativePath
    ? path.join(moduleRoot(name), relativePath)
    : path.join(moduleRoot(name), 'backend');
  try {
    const loaded = require(target);
    missing.delete(name);
    return loaded;
  } catch (error) {
    missing.add(name);
    console.warn('⚠️  Module ' + name + ' non installé : ' + error.message);
    return null;
  }
}

function getMailModule() {
  const loaded = requireModule('mail');
  if (loaded && typeof loaded.getMailService === 'function') return loaded;
  return {
    getMailService() {
      return {
        initModule() {},
        async send() {
          throw missingModuleError('mail');
        }
      };
    }
  };
}

function getIaModule() {
  const loaded = requireModule('ia');
  if (loaded && typeof loaded.getIAClient === 'function') return loaded;
  return {
    getIAClient() {
      throw missingModuleError('ia');
    }
  };
}

async function ensureContactForEntityUserByEntrepriseId(entityId, userPayload) {
  const loaded = requireModule('annuaire', path.join('backend', 'services', 'contacts', 'ensureContactForEntityUser.js'));
  if (!loaded || typeof loaded.ensureContactForEntityUserByEntrepriseId !== 'function') {
    console.warn('⚠️  Annuaire non installé : contact utilisateur non synchronisé.');
    return null;
  }
  return loaded.ensureContactForEntityUserByEntrepriseId(entityId, userPayload);
}

async function listAvailableLlms(entrepriseId, options) {
  const loaded = requireModule('ia', path.join('backend', 'services', 'AvailableModels.js'));
  if (!loaded || typeof loaded.listAvailableLlms !== 'function') {
    throw missingModuleError('ia');
  }
  return loaded.listAvailableLlms(entrepriseId, options);
}

function getPromptService() {
  const loaded = requireModule('prompt', path.join('backend', 'services', 'PromptService.js'));
  if (!loaded) throw missingModuleError('prompt');
  return loaded;
}

function listMissingAskedModules() {
  return ASK_INSTALL.filter((name) => !isModuleInstalled(name));
}

function sendMissingModule(res, name) {
  const error = missingModuleError(name);
  return res.status(503).json({
    success: false,
    code: error.code,
    module: name,
    message: error.message
  });
}

module.exports = {
  ASK_INSTALL,
  isModuleInstalled,
  missingModuleError,
  requireModule,
  getMailModule,
  getIaModule,
  ensureContactForEntityUserByEntrepriseId,
  listAvailableLlms,
  getPromptService,
  listMissingAskedModules,
  sendMissingModule
};
