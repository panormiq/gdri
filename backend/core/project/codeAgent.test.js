/**
 * Le programmeur écrit dans src/. Un autre sujet se propose, il ne s'écrit pas.
 * Fichier : backend/core/project/codeAgent.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { createProject } = require('./projectStore');
const {
  postMessage,
  acceptSplit,
  listCodeFiles,
  readCodeFile,
  chooseFolder,
  folderState,
  createConversation,
  listConversations,
  readConversation,
  setConversationLlm,
  archiveConversation,
  reopenConversation,
  renameConversation,
  deleteConversation
} = require('./codeAgent');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-code-'));
const entreprise = 'ent-test';
const project = createProject(root, entreprise, 'Site');

function fake(turn) {
  return async () => ({ success: true, raw: JSON.stringify(turn) });
}

(async () => {
  const first = await postMessage(root, entreprise, project.id, '', 'Fais la page d\'accueil.', fake({
    reply: 'Page déposée.',
    subject: 'Page d\'accueil',
    newSubject: '',
    archive: false,
    files: [{ path: 'index.html', content: '<h1>Accueil</h1>' }]
  }));
  assert.strictEqual(first.subject, 'Page d\'accueil');
  assert.deepStrictEqual(listCodeFiles(root, entreprise, project.id), ['index.html']);
  assert.strictEqual(readCodeFile(root, entreprise, project.id, 'index.html'), '<h1>Accueil</h1>');

  const split = await postMessage(root, entreprise, project.id, first.id, 'Et maintenant la caisse.', fake({
    reply: 'Ce n\'est plus la page d\'accueil.',
    subject: 'Page d\'accueil',
    newSubject: 'Caisse',
    archive: false,
    files: [{ path: 'caisse.js', content: 'nope' }]
  }));
  assert.strictEqual(split.pendingSplit.subject, 'Caisse');
  assert.deepStrictEqual(listCodeFiles(root, entreprise, project.id), ['index.html']);

  const next = acceptSplit(root, entreprise, project.id, first.id);
  assert.strictEqual(next.subject, 'Caisse');
  assert.strictEqual(readConversationStatus(root, entreprise, project.id, first.id), null);

  await assert.rejects(
    () => postMessage(root, entreprise, project.id, first.id, 'Écris ailleurs.', fake({
      reply: 'Non.',
      subject: 'Page d\'accueil',
      files: [{ path: '../secret.js', content: 'x' }]
    })),
    /Chemin refusé/
  );

  const aimed = chooseFolder(root, entreprise, project.id, 'pages');
  assert.strictEqual(aimed.current.path, 'pages');
  assert.ok(aimed.folders.some((item) => item.path === 'pages' && item.selected));
  await postMessage(root, entreprise, project.id, '', 'La page contact.', fake({
    reply: 'Contact déposé.',
    subject: 'Contact',
    newSubject: '',
    archive: false,
    files: [{ path: 'contact.html', content: '<h1>Contact</h1>' }]
  }));
  assert.strictEqual(readCodeFile(root, entreprise, project.id, 'pages/contact.html'), '<h1>Contact</h1>');
  assert.ok(listCodeFiles(root, entreprise, project.id).includes('pages/contact.html'));
  assert.throws(() => chooseFolder(root, entreprise, project.id, '../secret'), /refusé/);
  assert.strictEqual(folderState(root, entreprise, project.id).current.name, 'pages');

  setConversationLlm(root, entreprise, project.id, first.id, {
    id: 'srv:aaaaaaaaaaaaaaaaaaaaaaaa:qwen2.5-coder',
    name: 'qwen2.5-coder',
    specialties: [{ id: 'code', label: 'Code' }]
  });
  assert.strictEqual(readConversation(root, entreprise, project.id, first.id).llm.name, 'qwen2.5-coder');
  assert.strictEqual(
    listConversations(root, entreprise, project.id).find((item) => item.id === first.id).llmName,
    'qwen2.5-coder'
  );

  const named = renameConversation(root, entreprise, project.id, first.id, '  Accueil public  ');
  assert.strictEqual(named.title, 'Accueil public');
  assert.strictEqual(named.subject, 'Accueil public');
  const kept = await postMessage(root, entreprise, project.id, first.id, 'Change le titre.', fake({
    reply: 'Ok.',
    subject: 'Autre',
    newSubject: '',
    archive: false,
    files: []
  }));
  assert.strictEqual(kept.title, 'Accueil public');
  assert.strictEqual(kept.subject, 'Autre');
  assert.throws(() => renameConversation(root, entreprise, project.id, first.id, '   '), /refusé/);

  const closed = archiveConversation(root, entreprise, project.id, first.id);
  assert.strictEqual(closed.status, 'archived');
  assert.strictEqual(listConversations(root, entreprise, project.id).find((item) => item.id === first.id).status, 'archived');
  await assert.rejects(
    () => postMessage(root, entreprise, project.id, first.id, 'Encore.', fake({
      reply: 'Non.',
      subject: 'Autre',
      archive: false,
      files: []
    })),
    /archivée/
  );
  const again = reopenConversation(root, entreprise, project.id, first.id);
  assert.strictEqual(again.status, 'open');

  deleteConversation(root, entreprise, project.id, first.id);
  assert.ok(!listConversations(root, entreprise, project.id).some((item) => item.id === first.id));
  assert.throws(() => readConversation(root, entreprise, project.id, first.id), /introuvable/);

  const talked = await postMessage(root, entreprise, project.id, '', 'Qui écrit ?', fake({
    reply: 'Noté.',
    subject: 'Présentation',
    newSubject: '',
    archive: false,
    files: []
  }), null, null, { id: 'user-1', name: '  Ada  ' });
  assert.strictEqual(talked.messages[0].author.name, 'Ada');
  assert.strictEqual(talked.messages[0].author.id, 'user-1');
  assert.ok(talked.messages[1].prompt.includes('Tu es le programmeur'));
  assert.ok(talked.messages[1].prompt.includes('Qui écrit ?'));
  assert.ok(talked.messages[1].response.includes('Noté.'));
  const faces = listConversations(root, entreprise, project.id).find((item) => item.id === talked.id).people;
  assert.deepStrictEqual(faces.map((item) => item.name), ['Programmeur', 'Ada']);

  const opening = createConversation(root, entreprise, project.id);
  assert.strictEqual(opening.title, 'Définition du projet');
  assert.strictEqual(opening.subject, 'Définition du projet');
  assert.strictEqual(opening.agent, 'chef-de-projet');
  assert.strictEqual(opening.status, 'open');
  assert.strictEqual(opening.messages.length, 0);
  assert.ok(listConversations(root, entreprise, project.id).some((item) => item.id === opening.id));

  console.log('codeAgent.test.js ok');
})().catch((error) => {
  console.error(error);
  process.exit(1);
});

function readConversationStatus(rootDir, entrepriseId, projectId, id) {
  const { readConversation } = require('./codeAgent');
  return readConversation(rootDir, entrepriseId, projectId, id).pendingSplit;
}
