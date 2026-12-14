/**
 * Texte affiché au clic sur le prompt ou la réponse.
 * node frontend/assets/js/agent-flow/project-prompts.test.js
 */
const assert = require('assert');
const prompts = require('./project-prompts.js');

const turn = {
  text: 'Page déposée.',
  prompt: 'Tu es le programmeur.\nFais la page',
  response: '{"reply":"Page déposée."}'
};

assert.deepStrictEqual(prompts.viewOf(turn, 'prompt'), {
  title: 'Prompt',
  text: 'Tu es le programmeur.\nFais la page'
});
assert.deepStrictEqual(prompts.viewOf(turn, 'response'), {
  title: 'Réponse',
  text: '{"reply":"Page déposée."}'
});
assert.strictEqual(prompts.viewOf({ text: 'Court.' }, 'response').text, 'Court.');
assert.strictEqual(prompts.viewOf({}, 'prompt').text, '');

const page = prompts.pageHtml('Prompt', 'Ligne 1\n</pre><script>nope</script>');
assert.ok(page.includes('<pre>Ligne 1'));
assert.ok(page.includes('&lt;/pre&gt;'));
assert.ok(page.includes('background:#fff'));
assert.ok(page.includes('color:#111'));
assert.ok(!page.includes('<script>'));

console.log('project-prompts.test.js ok');
