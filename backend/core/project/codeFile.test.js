/**
 * L'afficheur peut lire une page, du code et une image. Le reste est refusé.
 * Fichier : backend/core/project/codeFile.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const express = require('express');
const { createProject } = require('./projectStore');
const { openCodeFile, readText } = require('./codeFile');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-file-'));
const entreprise = 'ent-test';
const project = createProject(root, entreprise, 'Site');
const src = path.join(root, entreprise, project.id, 'src');
fs.mkdirSync(src, { recursive: true });
fs.writeFileSync(path.join(src, 'index.html'), '<h1>Accueil</h1><img src="photo.png">');
fs.writeFileSync(path.join(src, 'app.js'), 'console.log(1)\n');
fs.writeFileSync(path.join(src, 'photo.png'), Buffer.from([137, 80, 78, 71]));

const page = openCodeFile(root, entreprise, project.id, 'index.html');
assert.strictEqual(page.kind, 'page');
assert.strictEqual(page.text, true);
assert.strictEqual(readText(root, entreprise, project.id, 'index.html'), '<h1>Accueil</h1><img src="photo.png">');

const code = openCodeFile(root, entreprise, project.id, 'app.js');
assert.strictEqual(code.kind, 'code');

const image = openCodeFile(root, entreprise, project.id, 'photo.png');
assert.strictEqual(image.kind, 'image');
assert.strictEqual(image.text, false);
assert.throws(() => readText(root, entreprise, project.id, 'photo.png'), /aperçu/);
assert.throws(() => openCodeFile(root, entreprise, project.id, '../project.json'), /refusé/);
assert.throws(() => openCodeFile(root, entreprise, project.id, 'secret.php'), /refusée/);

const app = express();
app.get('/:id/code/preview/*file', (req, res) => {
  const parts = req.params.file;
  const rel = (Array.isArray(parts) ? parts : String(parts || '').split('/')).join('/');
  res.json({ rel });
});

const server = app.listen(0, async () => {
  const port = server.address().port;
  const response = await fetch(`http://127.0.0.1:${port}/site/code/preview/pages/contact.html`);
  const body = await response.json();
  assert.strictEqual(body.rel, 'pages/contact.html');
  server.close();
  console.log('codeFile.test.js ok');
});
