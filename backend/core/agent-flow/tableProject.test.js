const assert = require('assert');
const {
  projectTable,
  normalizeTableColumns,
  explodeArrayColumn,
  projectTableFromContext
} = require('./tableProject');

const items = [
  { intention: 'devis', from: 'a@x.fr', subject: 'A' },
  { intention: 'sav', from: 'b@x.fr', subject: 'B' },
  { intention: 'devis', from: 'c@x.fr', subject: 'C' },
  { intention: 'devis', from: 'a@x.fr', subject: 'D' }
];

const cols = normalizeTableColumns([
  { key: 'intention', unique: false },
  { key: 'from', unique: true }
]);
const uniqueFrom = projectTable(items, cols);
assert.equal(uniqueFrom.length, 3);

const devisOnly = projectTable(items, [
  { key: 'intention', where: 'devis' },
  { key: 'from' }
]);
assert.equal(devisOnly.length, 3);
assert.ok(devisOnly.every((r) => r.intention === 'devis'));

const mails = projectTable(items, [{ key: 'from', unique: true }]);
assert.deepEqual(mails, ['a@x.fr', 'b@x.fr', 'c@x.fr']);

const exploded = explodeArrayColumn(
  [{ name: 'devis', mail: ['com@x.fr', 'chef@x.fr'] }],
  'mail'
);
assert.equal(exploded.length, 2);
assert.equal(exploded[0].mail, 'com@x.fr');

const uniqueMails = projectTable(
  [
    { name: 'devis', mail: ['com@x.fr', 'chef@x.fr'] },
    { name: 'sav', mail: ['sav@x.fr', 'chef@x.fr'] }
  ],
  [{ key: 'mail', explode: true, unique: true }]
);
assert.deepEqual(uniqueMails, ['com@x.fr', 'chef@x.fr', 'sav@x.fr']);

const uniqueNested = projectTable(
  [
    { name: 'devis', mail: ['com@x.fr', 'chef@x.fr'] },
    { name: 'sav', mail: ['sav@x.fr', 'chef@x.fr'] },
    { name: 'copy', mail: ['com@x.fr', 'chef@x.fr'] }
  ],
  [{ key: 'mail', unique: true }]
);
assert.deepEqual(uniqueNested, ['com@x.fr', 'chef@x.fr', 'sav@x.fr']);

const nested = projectTable(
  [
    { name: 'devis', mail: ['com@x.fr', 'chef@x.fr'] },
    { name: 'sav', mail: ['sav@x.fr'] }
  ],
  [{ key: 'name' }, { key: 'mail' }]
);
assert.equal(nested.length, 2);
assert.deepEqual(nested[0].mail, ['com@x.fr', 'chef@x.fr']);

const split = projectTable(
  [
    { name: 'devis', mail: ['com@x.fr', 'chef@x.fr'] },
    { name: 'sav', mail: ['sav@x.fr'] }
  ],
  [{ key: 'name' }, { key: 'mail', explode: true }]
);
assert.equal(split.length, 3);
assert.equal(split[0].name, 'devis');
assert.equal(split[0].mail, 'com@x.fr');
assert.equal(split[1].name, 'devis');
assert.equal(split[1].mail, 'chef@x.fr');
assert.equal(split[2].name, 'sav');
assert.equal(split[2].mail, 'sav@x.fr');

const satellite = [
  { name: 'devis', mail: ['com@x.fr', 'chef@x.fr'] },
  { name: 'sav', mail: ['sav@x.fr', 'chef@x.fr'] }
];
const matched = projectTable(
  satellite,
  [
    { key: 'name', whereFrom: 'ia.intention' },
    { key: 'mail', explode: true, unique: true }
  ],
  { whereValues: { name: ['devis'] } }
);
assert.deepEqual(matched, ['com@x.fr', 'chef@x.fr']);

const pairWhere = projectTable(
  satellite,
  [{ key: 'mail', explode: true, unique: true }],
  {
    tableWhere: { key: 'name', from: 'ia.intention' },
    whereNeedles: ['devis']
  }
);
assert.deepEqual(pairWhere, ['com@x.fr', 'chef@x.fr']);

const aliasWhere = projectTable(
  [{ id: 'generic', name: 'Générique', mail: ['pro@x.fr'] }],
  [{ key: 'mail', explode: true, unique: true }],
  {
    tableWhere: { key: 'name', from: 'ia.intention' },
    whereNeedles: ['generic']
  }
);
assert.deepEqual(aliasWhere, ['pro@x.fr']);

const matchedList = projectTable(
  satellite,
  [
    { key: 'name', whereFrom: 'ia.intention' },
    { key: 'mail', explode: true, unique: true }
  ],
  { whereValues: { name: ['devis', 'sav'] } }
);
assert.deepEqual(matchedList, ['com@x.fr', 'chef@x.fr', 'sav@x.fr']);

const iaBag = {
  type: 'ia-result',
  intention: 'devis',
  items: [
    { intention: 'devis', resume: 'a' },
    { intention: 'devis', resume: 'b' }
  ]
};
const satBag = { items: satellite };
const ctx = {
  previous: {
    __ns: { ia: iaBag, intentions: satBag },
    __nsOrder: ['intentions', 'ia']
  }
};
const executor = {
  readDataTable(_c, slug) {
    return ctx.previous.__ns[slug] || null;
  },
  readContextField() { return undefined; }
};
const fromIa = projectTableFromContext(executor, ctx, {
  tableSource: 'intentions',
  tableWhere: { key: 'name', from: 'ia.intention' },
  tableColumns: [
    { key: 'mail', explode: true, unique: true }
  ]
});
assert.deepEqual(fromIa, ['com@x.fr', 'chef@x.fr']);

const userCfg = {
  tableSource: 'liste_d_intention',
  tableWhere: { key: 'name', from: 'ia.intention', value: '' },
  tableColumns: [{ key: 'mail', unique: true, explode: true }]
};
const userCtx = {
  previous: {
    __ns: {
      liste_d_intention: {
        items: [
          { name: 'generic', mail: ['pro@poste.fr', 'chef@poste.fr'] },
          { name: 'devis', mail: ['com@x.fr'] }
        ]
      },
      analyse: {
        type: 'ia-result',
        intention: 'generic',
        items: [{ intention: 'generic', confiance: 0.98 }]
      }
    },
    __nsOrder: ['liste_d_intention', 'analyse']
  }
};
const userExec = {
  readDataTable(_c, slug) {
    return userCtx.previous.__ns[slug] || null;
  },
  readContextField() { return undefined; }
};
assert.deepEqual(
  projectTableFromContext(userExec, userCtx, userCfg),
  ['pro@poste.fr', 'chef@poste.fr']
);

const typedPath = normalizeTableColumns([{ key: 'name', where: '{{ia.intention}}' }]);
assert.equal(typedPath[0].whereFrom, 'ia.intention');

const renamed = projectTable(
  [{ mail: ['com@x.fr', 'chef@x.fr'], subject: 'Devis', text: 'Hello' }],
  [
    { key: 'mail', as: 'to', explode: true },
    { key: 'subject', as: 'subject' },
    { key: 'text', as: 'body' }
  ]
);
assert.equal(renamed.length, 2);
assert.equal(renamed[0].to, 'com@x.fr');
assert.equal(renamed[0].subject, 'Devis');
assert.equal(renamed[0].body, 'Hello');
assert.equal(renamed[1].to, 'chef@x.fr');

{
  const destList = [{ texte: 'baratte.a@gmail.com,abaratte@gdr-innovation.fr', rendu: 'baratte.a@gmail.com,abaratte@gdr-innovation.fr' }];
  const kept = projectTable(
    destList,
    [{ key: 'texte' }],
    { tableWhere: { key: 'mail', from: 'this.destinataire' } }
  );
  assert.equal(kept.length, 1);
  assert.equal(kept[0], destList[0].texte);
}

{
  const sameListTwice = projectTable(
    [
      { name: 'technique', mail: 'baratte.a@gmail.com, abaratte@gdr-innovation.fr' },
      { name: 'sav', mail: 'baratte.a@gmail.com,abaratte@gdr-innovation.fr' }
    ],
    [{ key: 'mail', explode: true, unique: true }],
    {
      tableWhere: { key: 'name', from: 'ia.intention' },
      whereNeedles: ['technique', 'sav']
    }
  );
  assert.deepEqual(sameListTwice, ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr']);
}

{
  const tripleIa = {
    type: 'ia-result',
    intention: 'technique',
    items: [
      { intention: 'technique' },
      { intention: 'technique' },
      { intention: 'commercial' }
    ]
  };
  const catalog = {
    items: [
      { name: 'technique', mail: ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr'] },
      { name: 'commercial', mail: ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr'] },
      { name: 'sav', mail: ['sav@x.fr'] }
    ]
  };
  const ctx3 = {
    previous: {
      __ns: { ia: tripleIa, liste_d_intention: catalog },
      __nsOrder: ['liste_d_intention', 'ia']
    }
  };
  const exec3 = {
    readDataTable(_c, slug) { return ctx3.previous.__ns[slug] || null; },
    readContextField() { return undefined; }
  };
  assert.deepEqual(
    projectTableFromContext(exec3, ctx3, {
      tableSource: 'liste_d_intention',
      tableWhere: { key: 'name', from: 'ia.intention', value: '' },
      tableColumns: [{ key: 'mail', unique: true, explode: true }]
    }),
    ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr']
  );
}

console.log('tableProject.test.js ok');
