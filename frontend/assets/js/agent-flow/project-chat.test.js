/**
 * Bulles et participants, sans DOM.
 * node frontend/assets/js/agent-flow/project-chat.test.js
 */
const assert = require('assert');
const chat = require('./project-chat.js');

const html = chat.thread({
  self: { id: 'u1', name: 'Ada' },
  agentName: 'Cindy Proford',
  messages: [
    { role: 'user', text: 'Salut <b>', author: { id: 'u1', name: 'Ada' }, at: '2026-10-15T14:33:33.498Z' },
    { role: 'agent', text: 'Bonjour', llm: { name: 'mistral' }, reasoning: 'Court.' },
    { role: 'user', text: 'Et moi', author: { id: 'u2', name: 'Guy' } }
  ]
});
assert.ok(html.includes('is-mine'));
assert.ok(html.includes('is-theirs'));
assert.ok(html.includes('&lt;b&gt;'));
assert.ok(html.includes('Cindy Proford'));
assert.ok(!html.includes('mistral'));
assert.ok(html.includes('Guy'));
assert.ok(html.includes('<time>'));
assert.ok(html.includes('data-ia-debug="prompt"'));
assert.ok(html.includes('data-ia-debug="response"'));
assert.ok(html.includes('data-ia-index="1"'));
assert.ok(!html.includes('data-ia-index="0"'));
assert.ok(!html.includes('data-ia-index="2"'));

const claims = chat.thread({
  self: { name: 'Ada' },
  messages: [{
    role: 'agent',
    who: 'orchestrateur',
    text: 'Oui. Workflow connu.',
    claims: [
      { id: 'demande', text: 'Vous voulez que je vous programme une app.', ok: true, note: '' },
      { id: 'deduction', text: 'Un clone du célèbre jeu Tetris.', ok: false, note: 'Pas un clone.' }
    ]
  }]
});
assert.ok(claims.includes('type="checkbox"'));
assert.ok(claims.includes('checked'));
assert.ok(claims.includes('Vous voulez que je vous programme une app.'));
assert.ok(claims.includes('En quoi cette affirmation est fausse ?'));
assert.ok(claims.includes('Pas un clone.'));
assert.ok(!claims.includes('Workflow connu'));

const pending = chat.thread({
  self: { id: 'u1', name: 'Ada' },
  messages: [],
  pending: 'yo',
  liveReasoning: 'hmm'
});
assert.ok(pending.includes('data-reasoning'));
assert.ok(pending.includes('hmm'));
assert.ok(pending.includes('is-mine'));
assert.ok(pending.includes('Cindy Proford'));

const writing = chat.thread({
  self: { name: 'Ada' },
  agentName: 'Evdakina',
  messages: [],
  pending: 'salut',
  writing: true
});
assert.ok(writing.includes('project-chat-glass'));
assert.ok(writing.includes('Evdakina'));
assert.ok(!writing.includes('data-reasoning'));

const people = chat.participants({
  messages: [
    { role: 'user', author: { id: 'u1', name: 'Ada' } },
    { role: 'user', author: { id: 'u2', name: 'Guy' } }
  ]
}, { id: 'u1', name: 'Ada' });
assert.deepStrictEqual(people.map((item) => item.name), ['Programmeur', 'Ada', 'Guy']);

const chef = chat.participants({
  agent: 'chef-de-projet',
  messages: [{ role: 'user', author: { id: 'u1', name: 'Ada' } }]
}, { id: 'u1', name: 'Ada' });
assert.deepStrictEqual(chef.map((item) => item.name), ['Cindy Proford', 'Ada']);
assert.strictEqual(chef[0].detail, 'Chef de projet');

const chefMark = chat.chips(chef);
assert.ok(chefMark.includes('>CP<'));
assert.ok(chefMark.includes('data-tip="Cindy Proford — Chef de projet"'));

const marks = chat.chips(people);
assert.ok(marks.includes('data-tip="Programmeur — Agent"'));
assert.ok(marks.includes('>PR<'));
assert.ok(marks.includes('>AD<'));
assert.ok(marks.includes('>GU<'));

const routed = chat.thread({
  self: { name: 'Ada' },
  messages: [{ role: 'agent', who: 'orchestrateur', text: 'On ouvre le projet.' }]
});
assert.ok(routed.includes('Evdakina'));
assert.ok(!routed.includes('Orchestrateur'));
assert.strictEqual(chat.assistant.name, 'Evdakina');
assert.strictEqual(chat.assistant.role, 'Assistant personnel');

const legacy = chat.thread({
  self: { id: 'u1', name: 'Ada' },
  messages: [{ role: 'user', text: 'ancien' }]
});
assert.ok(legacy.includes('is-mine'));
assert.ok(legacy.includes('Ada'));

console.log('project-chat.test.js ok');
