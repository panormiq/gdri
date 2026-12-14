const assert = require('assert');
const {
  widgetOf,
  typeCatalog,
  controlHtml,
  formGroupHtml,
  formHtml,
  parseFormValues,
  looksLikeImageUrl,
  asList
} = require('./fieldDisplay');
const { renderAtelierPage, normalizeShell } = require('./atelierPage');

assert.equal(widgetOf('color').control, 'color');
assert.equal(widgetOf('boolean').widget, 'checkbox');
assert.equal(widgetOf('enum').widget, 'select');
assert.equal(widgetOf('unknown').control, 'text');
assert.ok(typeCatalog().some((t) => t.id === 'date'));

const color = controlHtml({ key: 'primary', type: 'color', label: 'Couleur' }, { primary: '#059669' });
assert.ok(color.indexOf('type="color"') >= 0);
assert.ok(color.indexOf('#059669') >= 0);

const bool = controlHtml({ key: 'ok', type: 'boolean' }, { ok: true });
assert.ok(bool.indexOf('checkbox') >= 0);
assert.ok(bool.indexOf('checked') >= 0);

const choice = controlHtml(
  { key: 'surface', type: 'enum', enum: ['tab', 'modal'] },
  { surface: 'modal' }
);
assert.ok(choice.indexOf('<select') >= 0);
assert.ok(choice.indexOf('value="modal" selected') >= 0);

assert.equal(looksLikeImageUrl('https://cdn.example/logo.png'), true);
assert.equal(looksLikeImageUrl('not-an-image'), false);
const logo = controlHtml(
  { key: 'logo', type: 'url', label: 'Logo' },
  { logo: 'https://cdn.example/logo.png' }
);
assert.ok(logo.indexOf('viz-field-thumb') >= 0);
assert.ok(logo.indexOf('https://cdn.example/logo.png') >= 0);

const table = formGroupHtml(
  { key: 'mail', label: 'mail', table: true },
  { mail: ['a@b.c'] }
);
assert.ok(table.indexOf('data-field-type="table"') >= 0);
assert.ok(table.indexOf('Ajouter un champ') >= 0);
assert.ok(table.indexOf('data-table="1"') >= 0);
assert.ok(table.indexOf('a@b.c') >= 0);
assert.ok(table.indexOf('data-table-remove') >= 0);
assert.ok(table.indexOf('<input type="text"') >= 0);
assert.ok(table.indexOf('data-array') < 0);

assert.deepEqual(asList('["baratte.a@gmail.com"]'), ['baratte.a@gmail.com']);
assert.deepEqual(asList(['baratte.a@gmail.com']), ['baratte.a@gmail.com']);
const jsonMail = formGroupHtml(
  { key: 'mail', label: 'mail', table: true },
  { mail: '["baratte.a@gmail.com"]' }
);
assert.ok(jsonMail.indexOf('[&quot;baratte.a@gmail.com&quot;]') < 0, 'pas de JSON dans le champ mail');
assert.ok(jsonMail.indexOf('["baratte.a@gmail.com"]') < 0, 'pas de JSON brut dans le champ mail');
assert.ok(jsonMail.indexOf('baratte.a@gmail.com') >= 0);

const emptyTable = controlHtml({ key: 'mail', table: true }, {});
assert.ok(emptyTable.indexOf('data-table-add="mail"') >= 0);
assert.ok(emptyTable.indexOf('class="viz-table-row"') < 0);

const form = formHtml(
  [
    { key: 'name', label: 'Nom', type: 'text', required: true },
    { key: 'tone', label: 'Ton', type: 'textarea' }
  ],
  { name: 'Hook' }
);
assert.ok(form.indexOf('data-field-type="text"') >= 0);
assert.ok(form.indexOf('data-field-type="textarea"') >= 0);
assert.ok(form.indexOf('Hook') >= 0);

const logoAsImage = controlHtml(
  { key: 'logo', type: 'url', display: 'image', label: 'Logo' },
  { logo: 'https://cdn.example/logo.png' }
);
assert.ok(logoAsImage.indexOf('viz-field-thumb') >= 0);
assert.ok(logoAsImage.indexOf('type="url"') >= 0);
const fromOption = controlHtml(
  { key: 'pic', type: 'url', options: { display: { widget: 'image' } } },
  { pic: 'https://cdn.example/x.png' }
);
assert.ok(fromOption.indexOf('viz-field-thumb') >= 0);
const imageType = controlHtml(
  { key: 'photo', type: 'Image', typeRef: 'file' },
  { photo: 'https://cdn.example/p.png' }
);
assert.ok(imageType.indexOf('viz-field-thumb') >= 0);

const parsed = parseFormValues(
  [{ key: 'n', type: 'number' }, { key: 'on', type: 'boolean' }],
  { n: '3', on: 'true' }
);
assert.equal(parsed.n, 3);
assert.equal(parsed.on, true);

const parsedTable = parseFormValues(
  [{ key: 'mail', table: true }],
  { mail: ['a@b.c', 'x@y.z'] }
);
assert.deepEqual(parsedTable.mail, ['a@b.c', 'x@y.z']);

assert.equal(normalizeShell('modal'), 'modal');
assert.equal(normalizeShell('nope'), 'page');

const tabHtml = renderAtelierPage({
  title: 'Paramétrage',
  shell: 'tab',
  fields: [{ key: 'brand', label: 'Marque', type: 'text' }],
  values: { brand: 'GDRI' }
});
assert.ok(tabHtml.indexOf('data-shell="tab"') >= 0);
assert.ok(tabHtml.indexOf('atelier-form') >= 0);
assert.ok(tabHtml.indexOf('GDRI') >= 0);

const modalHtml = renderAtelierPage({
  title: 'Validation',
  shell: 'modal',
  fields: [{ key: 'ok', type: 'boolean' }],
  values: { ok: true }
});
assert.ok(modalHtml.indexOf('atelier-modal') >= 0);
assert.ok(modalHtml.indexOf('type="checkbox"') >= 0);

console.log('fieldDisplay.test.js ok');
