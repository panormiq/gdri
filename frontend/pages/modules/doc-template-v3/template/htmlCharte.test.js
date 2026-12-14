const assert = require('assert');

async function run() {
  const {
    CHARTE_KIND,
    defaultCharte,
    normalizeCharte,
    applyPreset,
    packCharte,
    unpackCharte,
    charteOfProject,
    setProjectCharte,
    charteOfTemplate,
    extraPresets,
    saveExtraPreset,
    allPresets,
    importIdOf
  } = await import('./htmlCharte.js');

  const fresh = defaultCharte();
  assert.equal(fresh.presetId, 'sombre');
  assert.ok(fresh.theme.primary);

  const n = normalizeCharte({ presetId: 'clair', theme: { primary: '#123' } });
  assert.equal(n.presetId, 'clair');
  assert.equal(n.theme.primary, '#112233');

  const applied = applyPreset(fresh, 'clair');
  assert.equal(applied.presetId, 'clair');
  assert.notEqual(applied.theme.background, fresh.theme.background);

  const packed = packCharte(applied, 'Mon clair');
  assert.equal(packed.kind, CHARTE_KIND);
  assert.equal(packed.version, 1);
  assert.equal(packed.name, 'Mon clair');
  const back = unpackCharte(JSON.stringify(packed));
  assert.equal(back.ok, true);
  assert.equal(back.charte.theme.primary, applied.theme.primary);

  const rawTheme = unpackCharte({ primary: '#00ff00', background: '#ffffff' });
  assert.equal(rawTheme.ok, true);
  assert.equal(rawTheme.charte.theme.primary, '#00ff00');

  const bad = unpackCharte('{');
  assert.equal(bad.ok, false);
  const wrong = unpackCharte({ kind: 'other', theme: {} });
  assert.equal(wrong.ok, false);

  const proj = setProjectCharte({ variant: 'tabs' }, applied);
  assert.equal(charteOfProject(proj).presetId, 'clair');
  const tpl = { generalStyles: { crudProject: proj } };
  assert.equal(charteOfTemplate(tpl).presetId, 'clair');
  const lone = { generalStyles: { htmlCharte: applied } };
  assert.equal(charteOfTemplate(lone).presetId, 'clair');

  const mem = {
    data: {},
    getItem(k) { return this.data[k] || null; },
    setItem(k, v) { this.data[k] = v; }
  };
  assert.equal(extraPresets(mem).length, 0);
  saveExtraPreset({ id: importIdOf('Studio'), label: 'Studio', theme: applied.theme }, mem);
  assert.equal(extraPresets(mem).length, 1);
  assert.equal(allPresets(mem).length, 4);
  assert.equal(importIdOf('Mon Studio!'), 'import-mon-studio');
  console.log('htmlCharte.test.js ok');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
