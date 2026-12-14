const assert = require('assert');
const {
  collectMailEmitRows,
  listFromToValue,
  MAX_MAIL_ROWS
} = require('./mailEmitRows');

function executor() {
  return {
    extractEmail(value) {
      if (value == null || value === '') return '';
      if (Array.isArray(value)) {
        for (let i = 0; i < value.length; i += 1) {
          const found = this.extractEmail(value[i]);
          if (found) return found;
        }
        return '';
      }
      if (typeof value === 'object') {
        return this.extractEmail(value.email || value.address || value.mail || value.from || '');
      }
      const text = String(value).trim();
      const m = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      return m ? m[0] : '';
    }
  };
}

assert.equal(listFromToValue('a@x.fr'), null);
assert.deepEqual(listFromToValue(['a@x.fr', 'b@x.fr']), ['a@x.fr', 'b@x.fr']);
assert.deepEqual(listFromToValue({ items: ['a@x.fr'] }), ['a@x.fr']);

const shared = { subject: 'S', body: 'B', attachments: [] };
const fromMails = collectMailEmitRows(executor(), ['com@x.fr', 'chef@x.fr'], shared);
assert.equal(fromMails.length, 2);
assert.equal(fromMails[0].to, 'com@x.fr');
assert.equal(fromMails[0].subject, 'S');
assert.equal(fromMails[1].to, 'chef@x.fr');
assert.equal(fromMails[1].body, 'B');

const fromRows = collectMailEmitRows(executor(), [
  { mail: 'a@x.fr', subject: 'Devis', body: 'Hello A' },
  { to: 'b@x.fr', sujet: 'Sav', text: 'Hello B' }
], shared);
assert.equal(fromRows.length, 2);
assert.equal(fromRows[0].to, 'a@x.fr');
assert.equal(fromRows[0].subject, 'Devis');
assert.equal(fromRows[0].body, 'Hello A');
assert.equal(fromRows[1].to, 'b@x.fr');
assert.equal(fromRows[1].subject, 'Sav');
assert.equal(fromRows[1].body, 'Hello B');

const couples = collectMailEmitRows(executor(), [
  { name: 'devis', mail: ['com@x.fr', 'chef@x.fr'], subject: 'Devis' },
  { name: 'sav', mail: ['sav@x.fr', 'chef@x.fr'], subject: 'Sav' }
], shared);
assert.equal(couples.length, 4, 'pas 2 lignes : 4 couples email');
assert.deepEqual(couples.map((r) => r.to), ['com@x.fr', 'chef@x.fr', 'sav@x.fr', 'chef@x.fr']);
assert.equal(couples[0].subject, 'Devis');
assert.equal(couples[1].subject, 'Devis');
assert.equal(couples[2].subject, 'Sav');
assert.equal(couples[3].to, 'chef@x.fr');
assert.equal(couples[3].subject, 'Sav');

const joined = collectMailEmitRows(executor(), [
  { to: 'com@x.fr, chef@x.fr', subject: 'Devis' }
], shared);
assert.equal(joined.length, 2);
assert.deepEqual(joined.map((r) => r.to), ['com@x.fr', 'chef@x.fr']);

assert.deepEqual(collectMailEmitRows(executor(), 'seul@x.fr', shared), []);
assert.deepEqual(collectMailEmitRows(executor(), [], shared), []);
assert.equal(
  collectMailEmitRows(executor(), new Array(MAX_MAIL_ROWS + 5).fill('z@x.fr'), shared).length,
  MAX_MAIL_ROWS
);

const { migrateComposeConfig } = require('./zoneContracts');
const folded = migrateComposeConfig({
  outputMaps: {
    out1: {
      fields: {
        to: {
          table: true,
          tableSource: 'liste_d_intention',
          tableColumns: [{ key: 'mail', explode: true, unique: true }]
        }
      },
      values: {}
    }
  }
});
const toVar = folded.variables.find((v) => v && v.key === 'to');
assert.ok(toVar && toVar.table, 'outputMap tableau plié dans les variables');
assert.equal(toVar.tableSource, 'liste_d_intention');
assert.equal(toVar.tableColumns[0].key, 'mail');
assert.equal(toVar.tableColumns[0].explode, true);

const foldedFlag = migrateComposeConfig({
  outputMaps: {
    out2: {
      table: true,
      tableSource: 'liste_d_intention',
      tableColumns: [{ key: 'mail', explode: true }],
      fields: {},
      values: { to: ['a@x.fr'] }
    }
  }
});
const toFromFlag = foldedFlag.variables.find((v) => v && v.key === 'to');
assert.ok(toFromFlag && toFromFlag.table, 'map.table en haut plié vers to');
assert.equal(toFromFlag.tableSource, 'liste_d_intention');
assert.deepEqual(foldedFlag.values.to, ['a@x.fr']);

console.log('mailEmitRows.test.js ok');
