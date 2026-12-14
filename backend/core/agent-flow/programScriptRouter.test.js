const assert = require('assert');
const {
  OPERATION_TYPES,
  listProgramScripts,
  getProgramScript,
  validateProgramScript
} = require('./programScripts');
const {
  rankProgramScripts,
  deterministicClassification,
  normalizeDraftScript,
  routeProgramRequest
} = require('./programScriptRouter');

const scripts = listProgramScripts();
assert.ok(scripts.length >= 6);
assert.ok(getProgramScript('program.create'));
assert.ok(OPERATION_TYPES.includes('createNode'));
scripts.forEach((script) => {
  const validation = validateProgramScript(script);
  assert.equal(validation.valid, true, `${script.id}: ${validation.errors.join(', ')}`);
});

const ranked = rankProgramScripts('Ajoute un backend à mon projet');
assert.equal(ranked[0].scriptId, 'surface.add');

const direct = deterministicClassification('Utilise React comme technologie');
assert.equal(direct.scriptId, 'technology.choose');
assert.equal(direct.needsConfirmation, false);
assert.equal(direct.source, 'catalog');

const continued = deterministicClassification('Oui, cela me convient', {
  activeScriptId: 'program.create'
});
assert.equal(continued.scriptId, 'program.create');
assert.equal(continued.continueCurrentScript, true);
assert.equal(continued.source, 'active-script');

const invalid = normalizeDraftScript({
  id: 'dangereux',
  kind: 'mini',
  steps: [{ id: 'run', type: 'operation', operation: 'executeShell' }]
}, 'Lance une commande');
const invalidResult = validateProgramScript(invalid);
assert.equal(invalidResult.valid, false);
assert.ok(invalidResult.errors.some((error) => error.includes('operation interdite')));

async function run() {
  const agentClassifier = {
    async generateJson(_prompt, _modelOptions, options) {
      const value = {
        intent: 'architecture',
        scriptId: 'architecture.design',
        confidence: 0.88,
        parameters: { targetNodeId: 'backend' }
      };
      return { success: true, data: options.validate(value) };
    }
  };
  const classified = await routeProgramRequest({
    message: 'Organise mieux cette partie',
    context: { blueprintId: 'bp-1' },
    promptService: agentClassifier
  });
  assert.equal(classified.scriptId, 'architecture.design');
  assert.equal(classified.source, 'agent');

  let calls = 0;
  const scriptBuilder = {
    async generateJson(_prompt, _modelOptions, options) {
      calls += 1;
      if (calls === 1) {
        const unknown = {
          intent: 'unknown',
          scriptId: null,
          confidence: 0.12,
          parameters: {}
        };
        return { success: true, data: options.validate(unknown) };
      }
      const draft = {
        id: 'documenter les risques',
        kind: 'mini',
        label: 'Documenter les risques',
        description: 'Ajoute les contraintes identifiées au blueprint.',
        steps: [
          { id: 'question', type: 'question', field: 'risks', prompt: 'Quels risques faut-il couvrir ?' },
          { id: 'record', type: 'operation', operation: 'recordDecision' },
          { id: 'approve', type: 'approval' }
        ],
        outputContract: { kind: 'decision' }
      };
      return { success: true, data: options.validate(draft) };
    }
  };
  const generated = await routeProgramRequest({
    message: 'Je veux documenter les risques réglementaires',
    context: { blueprintId: 'bp-1' },
    promptService: scriptBuilder
  });
  assert.equal(generated.source, 'script-builder');
  assert.equal(generated.scriptId, null);
  assert.ok(generated.draftScript);
  assert.equal(generated.draftScript.status, 'draft');
  assert.equal(validateProgramScript(generated.draftScript).valid, true);

  const unavailable = await routeProgramRequest({
    message: 'Une demande totalement inconnue xyz',
    context: { blueprintId: 'bp-1' }
  });
  assert.equal(unavailable.source, 'fallback');
  assert.equal(unavailable.draftScript, null);
}

run()
  .then(() => console.log('programScriptRouter.test.js ok'))
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
