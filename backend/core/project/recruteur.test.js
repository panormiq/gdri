/**
 * Le recruteur dépose une fiche, ou il signale que l'agent existe déjà.
 * Fichier : backend/core/project/recruteur.test.js
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');
const { createProject } = require('./projectStore');
const { recruit, answer } = require('./recruteur');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gdri-recruteur-'));
const entreprise = 'ent-test';
const project = createProject(root, entreprise, 'Maison');

const gap = {
  title: 'Plans de fondation',
  role: 'Dessine les plans de fondation à partir du cahier.',
  does: ['Dessine les plans'],
  doesNot: ['Ne coule pas le béton'],
  input: 'A0/A0.md',
  output: 'A0/plans/fondation.md'
};

const created = recruit(root, entreprise, project.id, gap);
assert.strictEqual(created.created, true);
assert.strictEqual(created.agent.id, 'plans-de-fondation');

const dir = path.join(root, entreprise, project.id, 'agents');
const card = JSON.parse(fs.readFileSync(path.join(dir, 'plans-de-fondation.json'), 'utf8'));
const markdown = fs.readFileSync(path.join(dir, 'plans-de-fondation.md'), 'utf8');
assert.strictEqual(card.title, 'Plans de fondation');
assert.deepStrictEqual(card.doesNot, ['Ne coule pas le béton']);
assert.ok(markdown.includes('## Ne fait pas'));
assert.ok(markdown.includes('A0/plans/fondation.md'));

const again = recruit(root, entreprise, project.id, gap);
assert.strictEqual(again.created, false);
assert.strictEqual(again.reason, 'fiche déjà là');
assert.strictEqual(fs.readdirSync(dir).filter((name) => name.endsWith('.json')).length, 1);

const known = recruit(root, entreprise, project.id, {
  title: 'Codeur frontend',
  role: 'Écrit le JavaScript visible.',
  does: ['Écrit le frontend'],
  doesNot: ['N\'écrit pas l\'API'],
  input: 'A0/A00/A00.md',
  output: 'src/index.html'
});
assert.strictEqual(known.created, false);
assert.strictEqual(known.reason, 'déjà au pool');
assert.strictEqual(known.agent.folder, 'front/js');
assert.strictEqual(known.agent.id, 'codeur-frontend');
assert.strictEqual(fs.existsSync(path.join(dir, 'codeur-frontend.json')), false);

assert.throws(
  () => recruit(root, entreprise, project.id, {
    title: 'Maçon',
    role: 'Monte les murs.',
    does: ['Monte les murs'],
    input: 'A0/A0.md',
    output: 'A0/murs.md'
  }),
  /Ne fait pas requis/
);

const catalog = fs.readFileSync(path.join(__dirname, 'agents.json'), 'utf8');
assert.ok(catalog.includes('recruteur'));
assert.ok(catalog.includes('redacteur-spec'));
assert.ok(!catalog.includes('plans-de-fondation'));

async function spoken() {
const suivi = {
  title: 'Suiveur de chantier',
  role: 'Dit où en est le chantier.',
  does: ['Lit les comptes rendus'],
  doesNot: ['Ne construit pas'],
  input: 'A0/A0.md',
  output: 'A0/etat.md'
};
const spoken = await answer(root, entreprise, project.id, 'Il manque un suiveur de chantier.', async () => ({
  success: true,
  raw: `Je dépose la première fiche.\n---FICHE---\n${JSON.stringify(suivi)}`
}));
assert.strictEqual(spoken.created, true);
assert.strictEqual(spoken.reply, 'Fiche déposée : Suiveur de chantier.');
assert.ok(fs.existsSync(path.join(dir, 'suiveur-de-chantier.md')));

const kept = fs.readFileSync(path.join(dir, 'plans-de-fondation.md'), 'utf8');
const rewrite = await answer(root, entreprise, project.id, 'Affine la spec des plans de fondation.', async () => ({
  success: true,
  raw: `Je mets à jour.\n---FICHE---\n${JSON.stringify({ ...gap, role: 'Spec réécrite.' })}`
}));
assert.strictEqual(rewrite.created, false);
assert.ok(rewrite.reply.includes('rédacteur de spec'));
assert.strictEqual(fs.readFileSync(path.join(dir, 'plans-de-fondation.md'), 'utf8'), kept);

let called = false;
const team = await answer(
  root,
  entreprise,
  project.id,
  'Crée tous les agents nécessaires au travail de développement informatique.',
  async () => {
    called = true;
    return { success: false };
  }
);
assert.strictEqual(called, false);
assert.strictEqual(team.created, false);
assert.strictEqual(team.reason, 'déjà au pool');
assert.strictEqual(team.reply, 'L\'équipe de développement est dans le pool.');
assert.ok(team.agents.some((agent) => agent.id === 'architecte' && agent.folder === 'architecture'));
assert.ok(team.agents.some((agent) => agent.id === 'css' && agent.folder === 'front/css'));
assert.strictEqual(fs.existsSync(path.join(dir, 'architecte.json')), false);
assert.strictEqual(fs.existsSync(path.join(root, entreprise, project.id, 'A0', 'equipe')), false);
assert.strictEqual(fs.readFileSync(path.join(__dirname, 'agents.json'), 'utf8'), catalog);
}

spoken().then(() => {
  console.log('recruteur.test.js ok');
}).catch((error) => {
  console.error(error);
  process.exit(1);
});
