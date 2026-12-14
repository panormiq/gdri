const assert = require('assert');
const {
  slotSourceOf,
  driverSource,
  slotColumnsForSource,
  buildMailRowsFromMap
} = require('./mailMapRows');

const legacy = {
  table: true,
  tableSource: 'contacts',
  slotMap: { to: 'mail', subject: 'sujet', body: 'text' },
  slotFlags: { to: { explode: true } }
};
assert.equal(slotSourceOf(legacy, 'to'), 'contacts');
assert.equal(slotSourceOf(legacy, 'subject'), 'contacts');
assert.equal(driverSource(legacy), 'contacts');
assert.deepEqual(slotColumnsForSource(legacy, 'contacts').map((c) => c.as), ['to', 'subject', 'body']);

const mixed = {
  table: true,
  tableSource: 'contacts',
  slotSource: { to: 'contacts' },
  slotMap: { to: 'mail' },
  values: { subject: 'Devis', body: 'Bonjour' }
};
assert.equal(slotSourceOf(mixed, 'to'), 'contacts');
assert.equal(slotSourceOf(mixed, 'subject'), '', 'sujet reste manuel');
assert.deepEqual(slotColumnsForSource(mixed, 'contacts').map((c) => c.as), ['to']);

const rows = buildMailRowsFromMap(null, {}, mixed, {
  to: [{ to: 'a@x.fr' }, { to: 'b@x.fr' }]
});
assert.equal(rows.length, 2);
assert.equal(rows[0].to, 'a@x.fr');
assert.equal(rows[0].subject, 'Devis');
assert.equal(rows[1].body, 'Bonjour');

const manual = {
  table: true,
  slotSource: { to: '', subject: '', body: '' },
  values: { to: ['com@x.fr', 'chef@x.fr'], subject: 'S', body: 'B' }
};
const listed = buildMailRowsFromMap(null, {}, manual, {});
assert.equal(listed.length, 2);
assert.equal(listed[0].to, 'com@x.fr');
assert.equal(listed[1].subject, 'S');

{
  const exec = {
    readDataTable() {
      return {
        items: [
          { mail: 'com@x.fr', name: 'Com' },
          { mail: 'chef@x.fr', name: 'Chef' }
        ]
      };
    },
    interpolateCompose(tpl, _ctx, locals) {
      return String(tpl || '').replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, path) => {
        return path.split('.').reduce((cur, k) => (cur == null ? '' : cur[k]), locals) || '';
      });
    }
  };
  const fromList = buildMailRowsFromMap(exec, {}, {
    table: true,
    tableSource: 'destinataires',
    values: { to: '{{destinataires.mail}}', subject: 'Devis {{destinataires.name}}', body: 'Bonjour' }
  }, {});
  assert.equal(fromList.length, 2);
  assert.equal(fromList[0].to, 'com@x.fr');
  assert.equal(fromList[0].subject, 'Devis Com');
  assert.equal(fromList[1].to, 'chef@x.fr');
}

{
  const { interpolateTable } = require('./dataTable');
  const exec = {
    readDataTable() {
      return {
        items: [
          { liste_mail: 'com@x.fr', name: 'Com' },
          { liste_mail: 'chef@x.fr', name: 'Chef' }
        ]
      };
    },
    interpolateCompose(tpl, _ctx, locals) {
      return interpolateTable(tpl, (key, rowLocals) => {
        const bag = rowLocals || locals || {};
        if (bag[key] !== undefined) return bag[key];
        return undefined;
      }, locals);
    }
  };
  const indexed = buildMailRowsFromMap(exec, {}, {
    table: true,
    tableSource: 'list_mail_destinataire',
    tableVar: 'ligne',
    values: {
      to: '{{list_mail_destinataire.liste_mail[ligne]}}',
      subject: '{{ligne.name}}',
      body: 'ok'
    }
  }, {});
  assert.equal(indexed.length, 2);
  assert.equal(indexed[0].to, 'com@x.fr');
  assert.equal(indexed[0].subject, 'Com');
  assert.equal(indexed[1].to, 'chef@x.fr');
  assert.equal(indexed[1].subject, 'Chef');
}

{
  const { interpolateTable } = require('./dataTable');
  const iaItems = [
    { mail: 'com@x.fr', sujet: 'A', intention: 'devis' },
    { mail: 'chef@x.fr', sujet: 'B', intention: 'sav' },
    { mail: 'com@x.fr', sujet: 'C', intention: 'devis' }
  ];
  const catalog = [{ id: 'devis', name: 'Devis' }, { id: 'sav', name: 'SAV' }];
  const exec = {
    readDataTable(_ctx, slug) {
      if (slug === 'destinataires') {
        return { items: [{ mail: 'com@x.fr', name: 'Com' }, { mail: 'chef@x.fr', name: 'Chef' }] };
      }
      return { items: [] };
    },
    interpolateCompose(tpl, ctx, locals) {
      return interpolateTable(tpl, (key, rowLocals) => {
        const bag = rowLocals || locals || {};
        if (bag[key] !== undefined) return bag[key];
        if (key === 'ia') return iaItems;
        if (key === 'intentions') return catalog;
        return undefined;
      });
    }
  };
  const rows = buildMailRowsFromMap(exec, {}, {
    table: true,
    tableSource: 'destinataires',
    values: {
      to: '{{destinataires.mail}}',
      subject: 'S',
      body: 'Vous avez reçu {{ia.length where intention=intentions where mail=this.destinataire}}.\n{{#ia where intention=intentions where mail=this.destinataire}}[{{sujet}}]{{/ia}}'
    }
  }, {});
  assert.equal(rows.length, 2);
  assert.equal(rows[0].to, 'com@x.fr');
  assert.ok(rows[0].body.indexOf('Vous avez reçu 2.') >= 0);
  assert.ok(rows[0].body.indexOf('[A][C]') >= 0);
  assert.ok(rows[1].body.indexOf('Vous avez reçu 1.') >= 0);
  assert.ok(rows[1].body.indexOf('[B]') >= 0);
}

{
  const { interpolateTable } = require('./dataTable');
  const exec = {
    readDataTable() {
      return {
        items: [{
          texte: 'baratte.a@gmail.com,abaratte@gdr-innovation.fr',
          rendu: 'baratte.a@gmail.com,abaratte@gdr-innovation.fr'
        }]
      };
    },
    interpolateCompose(tpl, _ctx, locals) {
      return interpolateTable(tpl, (key, rowLocals) => {
        const bag = rowLocals || locals || {};
        if (bag[key] !== undefined) return bag[key];
        return undefined;
      }, locals);
    }
  };
  const fromTexte = buildMailRowsFromMap(exec, {}, {
    table: true,
    tableSource: 'list_mail_destinataire',
    tableWhere: { key: 'mail', from: 'this.destinataire' },
    values: { subject: 'Alerte', body: 'ok' }
  }, {});
  assert.equal(fromTexte.length, 2);
  assert.equal(fromTexte[0].to, 'baratte.a@gmail.com');
  assert.equal(fromTexte[1].to, 'abaratte@gdr-innovation.fr');
}

{
  const { interpolateTable, collectItems } = require('./dataTable');
  const destBag = {
    type: 'compose-result',
    liste_mail: ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr']
  };
  const catalog = [
    { id: 'technique', name: 'technique', mail: ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr'] }
  ];
  const iaItems = [{ intention: 'technique', resume: 'Alerte', confiance: 0.95 }];
  const exec = {
    readDataTable(_ctx, slug) {
      if (slug === 'list_mail_destinataire') return destBag;
      if (slug === 'liste_d_intention') return { items: catalog, resourceType: 'intentions', intentions: catalog };
      return { items: [] };
    },
    interpolateCompose(tpl, _ctx, locals) {
      return interpolateTable(tpl, (key, rowLocals) => {
        const bag = rowLocals || locals || {};
        if (bag[key] !== undefined) return bag[key];
        if (key === 'ia') return iaItems;
        if (key === 'intentions' || key === 'liste_d_intention' || key === 'liste_d_intention.name') return catalog;
        return undefined;
      }, locals);
    }
  };
  const rows = buildMailRowsFromMap(exec, {}, {
    table: true,
    tableSource: 'list_mail_destinataire',
    tableVar: 'ligne',
    values: {
      to: '{{list_mail_destinataire.liste_mail[ligne]}} ',
      body: 'vous avez recu x nouveau message {{ia.length where intention=liste_d_intention.name where mail=this.to}} '
    }
  }, {});
  assert.equal(collectItems(destBag).length, 2);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].to, 'baratte.a@gmail.com');
  assert.equal(rows[1].to, 'abaratte@gdr-innovation.fr');
  assert.ok(rows[0].body.indexOf('1') >= 0);
  assert.ok(rows[1].body.indexOf('1') >= 0);
}

{
  const { tableFromCompose } = require('./families/FamilyDispatch');
  const { interpolateTable } = require('./dataTable');
  const prepared = {
    type: 'compose-result',
    mode: 'prompt',
    rendered: '',
    zones: { liste_mail: ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr'] },
    liste_mail: ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr'],
    items: [
      { liste_mail: 'baratte.a@gmail.com', mail: 'baratte.a@gmail.com', to: 'baratte.a@gmail.com' },
      { liste_mail: 'abaratte@gdr-innovation.fr', mail: 'abaratte@gdr-innovation.fr', to: 'abaratte@gdr-innovation.fr' }
    ]
  };
  const bag = tableFromCompose(prepared);
  assert.equal(bag.items.length, 2);
  const exec = {
    readDataTable() { return bag; },
    interpolateCompose(tpl, _ctx, locals) {
      return interpolateTable(tpl, (key, rowLocals) => {
        const b = rowLocals || locals || {};
        if (b[key] !== undefined) return b[key];
        return undefined;
      }, locals);
    }
  };
  const mails = buildMailRowsFromMap(exec, {}, {
    table: true,
    tableSource: 'list_mail_destinataire',
    tableVar: 'ligne',
    values: { to: '{{list_mail_destinataire.liste_mail[ligne]}} ', body: 'ok' }
  }, {});
  assert.equal(mails.length, 2);
  assert.equal(mails[0].to, 'baratte.a@gmail.com');
  assert.equal(mails[1].to, 'abaratte@gdr-innovation.fr');
}

{
  const { tableFromCompose } = require('./families/FamilyDispatch');
  const { collectMailEmitRows } = require('./mailEmitRows');
  const prepared = {
    type: 'compose-result',
    mode: 'prompt',
    rendered: '',
    to: [
      { to: 'baratte.a@gmail.com', body: 'vous avez recu x nouveau message 1' },
      { to: 'abaratte@gdr-innovation.fr', body: 'vous avez recu x nouveau message 1' }
    ],
    items: [
      { to: 'baratte.a@gmail.com', body: 'vous avez recu x nouveau message 1' },
      { to: 'abaratte@gdr-innovation.fr', body: 'vous avez recu x nouveau message 1' }
    ]
  };
  const bag = tableFromCompose(prepared);
  assert.ok(Array.isArray(bag.to), 'to reste un tableau de mails');
  assert.equal(bag.to[0].body, 'vous avez recu x nouveau message 1');
  const sent = collectMailEmitRows({
    extractEmail(v) {
      const m = String(v || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
      return m ? m[0] : '';
    }
  }, bag.to, { subject: 'Sans objet', body: '' });
  assert.equal(sent.length, 2);
  assert.ok(sent[0].body.indexOf('vous avez recu') >= 0);
  assert.ok(sent[1].body.indexOf('vous avez recu') >= 0);
}

console.log('mailMapRows.test.js ok');
