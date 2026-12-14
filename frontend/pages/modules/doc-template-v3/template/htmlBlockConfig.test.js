const assert = require('assert');

async function run() {
  const { textOf, setText, titleOf, setTitle, canEditText } = await import('./htmlBlockConfig.js');
  const btn = {
    tagName: 'BUTTON',
    textContent: 'Bouton',
    attrs: {},
    getAttribute(k) { return this.attrs[k] || ''; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    removeAttribute(k) { delete this.attrs[k]; }
  };
  assert.equal(canEditText(btn), true);
  assert.equal(textOf(btn), 'Bouton');
  setText(btn, 'Sauver');
  assert.equal(btn.textContent, 'Sauver');
  setTitle(btn, 'Enregistrer la fiche');
  assert.equal(titleOf(btn), 'Enregistrer la fiche');
  setTitle(btn, '');
  assert.equal(titleOf(btn), '');
  console.log('htmlBlockConfig.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
