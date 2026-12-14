/**
 * À l'arrivée, la discussion est celle du chef. Il ne dépose pas de fichier.
 * Fichier : backend/core/project/chefAgent.test.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createProject } = require('./projectStore');
const { postMessage, listCodeFiles, listConversations, acceptSplit } = require('./codeAgent');
const { ID, NAME } = require('./chefAgent');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-chef-'));
const entreprise = 'ent-test';
const project = createProject(root, entreprise, 'Site');

function fake(turn) {
  return async () => ({ success: true, raw: JSON.stringify(turn) });
}

(async () => {
  const opened = await postMessage(
    root,
    entreprise,
    project.id,
    '',
    'Il faut une page d\'accueil.',
    fake({
      reply: 'Le programmeur écrit la page.',
      subject: 'Accueil',
      newSubject: '',
      archive: false,
      next: 'programmeur',
      input: 'A0/A0.md',
      output: 'src/index.html',
      files: [{ path: 'index.html', content: '<h1>Non</h1>' }]
    }),
    null,
    null,
    { id: 'user-1', name: 'Ada' },
    ID
  );
  assert.strictEqual(opened.agent, ID);
  assert.strictEqual(opened.subject, 'Accueil');
  assert.strictEqual(opened.messages[1].text, 'Le programmeur écrit la page.');
  assert.ok(opened.messages[1].prompt.includes('Tu es le chef de projet'));
  assert.ok(opened.messages[1].prompt.includes('Il faut une page'));
  assert.ok(opened.messages[1].response.includes('Le programmeur écrit la page.'));
  assert.strictEqual(opened.messages[1].next, 'programmeur');
  assert.deepStrictEqual(listCodeFiles(root, entreprise, project.id), []);
  const faces = listConversations(root, entreprise, project.id).find((item) => item.id === opened.id).people;
  assert.deepStrictEqual(faces.map((item) => item.name), [NAME, 'Ada']);
  assert.strictEqual(faces[0].detail, 'Chef de projet');

  const split = await postMessage(root, entreprise, project.id, opened.id, 'Et la caisse.', fake({
    reply: 'Autre sujet.',
    subject: 'Accueil',
    newSubject: 'Caisse',
    archive: false,
    files: [{ path: 'caisse.js', content: 'nope' }]
  }), null, null, null, ID);
  assert.strictEqual(split.pendingSplit.subject, 'Caisse');
  assert.deepStrictEqual(listCodeFiles(root, entreprise, project.id), []);
  const next = acceptSplit(root, entreprise, project.id, opened.id);
  assert.strictEqual(next.agent, ID);

  console.log('chefAgent.test.js ok');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
