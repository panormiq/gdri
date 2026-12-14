const assert = require('assert');
const { interpolateTable } = require('./dataTable');

const ia = [
  { mail: 'com@x.fr', sujet: 'Devis A', intention: 'devis' },
  { mail: 'chef@x.fr', sujet: 'SAV', intention: 'sav' },
  { mail: 'com@x.fr', sujet: 'Devis B', intention: 'devis' },
  { mail: 'com@x.fr', sujet: 'Autre', intention: 'hors-catalogue' }
];
const intentions = [
  { id: 'devis', name: 'Devis' },
  { id: 'sav', name: 'SAV' }
];

function interp(tpl, locals) {
  return interpolateTable(tpl, (key, rowLocals) => {
    if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
    if (locals && locals[key] !== undefined) return locals[key];
    if (key === 'ia') return ia;
    if (key === 'intentions') return intentions;
    return undefined;
  });
}

assert.equal(
  interp('Vous avez reçu {{ia.length where mail=to}} nouveau(s) message(s).', { to: 'com@x.fr' }),
  'Vous avez reçu 3 nouveau(s) message(s).'
);
assert.equal(
  interp('Vous avez reçu {{ia where mail={adressmail destinataire}}} nouveau(s) message(s).', {
    mail: 'chef@x.fr'
  }),
  'Vous avez reçu 1 nouveau(s) message(s).'
);
assert.equal(
  interp('{{ia.length where mail=this.destinataire}}', { to: 'com@x.fr' }),
  '3'
);
assert.equal(
  interp('{{ia.length where intention=intentions where mail=this.destinataire}}', { to: 'com@x.fr' }),
  '2'
);
assert.equal(
  interp('{{ia.length where intention=.intentions where mail=this.destinataire}}', { destinataire: 'chef@x.fr' }),
  '1'
);

const listed = interp(
  'N={{ia.length where intention=intentions where mail=this.destinataire}}\n{{#ia where intention=intentions where mail=this.destinataire}}[{{sujet}}]{{/ia}}',
  { to: 'com@x.fr' }
);
assert.equal(listed, 'N=2\n[Devis A][Devis B]');

{
  const names = interp(
    '{{ia.intention where intention=intentions where mail=this.destinataire}}',
    { to: 'com@x.fr' }
  );
  assert.equal(names, 'devis');
  const loopNames = interp(
    '{{#ia where intention=intentions where mail=this.destinataire}}-{{name}}{{/ia}}',
    { to: 'com@x.fr' }
  );
  assert.equal(loopNames, '-devis-devis');
}

assert.equal(interp('{{ia.length where mail="chef@x.fr"}}', {}), '1');

const perIntention = interp(
  '{{#intentions}}{{name}}:{{ia.length where intention=this where mail=this.destinataire}} {{/intentions}}',
  { to: 'com@x.fr' }
);
assert.equal(perIntention.replace(/\s+/g, ' ').trim(), 'Devis:2 SAV:0');

const fromAlias = interpolateTable(
  '{{#ia where mail=this.destinataire}}-{{from}}-{{/ia}}',
  (key, locals) => {
    if (locals && locals[key] !== undefined) return locals[key];
    if (key === 'to' || key === 'destinataire') return 'a@x.fr';
    if (key === 'ia') {
      return [
        { from: 'a@x.fr', text: '1' },
        { from: 'b@x.fr', text: '2' },
        { from: 'a@x.fr', text: '3' }
      ];
    }
    return undefined;
  }
);
assert.equal(fromAlias.split('-a@x.fr-').length - 1, 2);
assert.ok(fromAlias.indexOf('b@x.fr') < 0);

{
  const iaMailTable = [
    { intention: 'devis', sujet: 'A', mail: ['com@x.fr', 'chef@x.fr'] },
    { intention: 'devis', sujet: 'B', mail: { items: [{ email: 'sav@x.fr' }] } },
    { intention: 'sav', sujet: 'C', mail: ['com@x.fr'] }
  ];
  const body = interpolateTable(
    '{{ia.length where intention=intentions where mail=this.destinataire}} {{#ia where mail=this.destinataire}}[{{sujet}}]{{/ia}}',
    (key, rowLocals) => {
      if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
      if (key === 'to') return 'com@x.fr';
      if (key === 'ia') return iaMailTable;
      if (key === 'intentions') return intentions;
      return undefined;
    }
  );
  assert.equal(body, '2 [A][C]');
}

{
  const iaViaCatalog = [
    { intention: 'devis', sujet: 'A' },
    { intention: 'sav', sujet: 'B' }
  ];
  const catalogMail = [
    { id: 'devis', name: 'Devis', mail: ['com@x.fr', 'chef@x.fr'] },
    { id: 'sav', name: 'SAV', mail: ['sav@x.fr'] }
  ];
  const n = interpolateTable(
    '{{ia.length where intention=intentions where mail=this.destinataire}}',
    (key, rowLocals) => {
      if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
      if (key === 'to' || key === 'destinataire') return 'chef@x.fr';
      if (key === 'ia') return iaViaCatalog;
      if (key === 'intentions') return catalogMail;
      return undefined;
    }
  );
  assert.equal(n, '1');
  const nField = interpolateTable(
    '{{ia.length where intention=intentions.intention where mail=this.destinataire}}',
    (key, rowLocals) => {
      if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
      if (key === 'to' || key === 'destinataire') return 'chef@x.fr';
      if (key === 'ia') return iaViaCatalog;
      if (key === 'intentions') return catalogMail;
      return undefined;
    }
  );
  assert.equal(nField, '1');
}

{
  const { expandIndexTokens } = require('./dataTable');
  const locals = {
    __rowVar: 'ligne',
    __rowSlug: 'list_mail_destinataire',
    __rowIndex: 1,
    itemIndex: 1
  };
  assert.equal(
    expandIndexTokens('list_mail_destinataire.liste_mail[ligne]', 1, locals),
    'list_mail_destinataire.items.1.liste_mail'
  );
  assert.equal(
    expandIndexTokens('list_mail_destinataire[ligne].liste_mail', 1, locals),
    'list_mail_destinataire.items.1.liste_mail'
  );
}

{
  const dests = [
    { liste_mail: 'com@x.fr', name: 'Com' },
    { liste_mail: 'chef@x.fr', name: 'Chef' }
  ];
  const seed = {
    __rowVar: 'ligne',
    __rowSlug: 'list_mail_destinataire',
    __rowIndex: 1,
    itemIndex: 1,
    list_mail_destinataire: dests[1],
    ligne: dests[1],
    liste_mail: 'chef@x.fr'
  };
  const got = interpolateTable(
    '{{list_mail_destinataire.liste_mail[ligne]}}',
    (key, rowLocals) => {
      const bag = rowLocals || seed;
      if (bag[key] !== undefined) return bag[key];
      return undefined;
    },
    seed
  );
  assert.equal(got, 'chef@x.fr');
}

{
  const iaNoMail = [{ intention: 'technique', resume: 'Alerte', confiance: 0.95 }];
  const catalogNoMail = [
    { id: 'technique', name: 'technique', definition: 'Question technique' },
    { id: 'sav', name: 'sav' }
  ];
  const n = interpolateTable(
    '{{ia.length where intention=intentions where mail=this.destinataire}}',
    (key, rowLocals) => {
      if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
      if (key === 'to' || key === 'destinataire') return 'baratte.a@gmail.com';
      if (key === 'ia') return iaNoMail;
      if (key === 'intentions') return catalogNoMail;
      return undefined;
    }
  );
  assert.equal(n, '1');
}

{
  const { rowsFromComposeResult, collectItems, itemsFromTableFields } = require('./dataTable');
  const fromZone = rowsFromComposeResult({
    type: 'compose-result',
    zones: { liste_mail: ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr'] },
    liste_mail: ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr']
  });
  assert.equal(fromZone.length, 2);
  assert.equal(fromZone[0].liste_mail, 'baratte.a@gmail.com');
  const destBag = {
    type: 'compose-result',
    liste_mail: ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr']
  };
  const rows = collectItems(destBag);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].liste_mail, 'baratte.a@gmail.com');
  assert.equal(rows[1].liste_mail, 'abaratte@gdr-innovation.fr');
  const fromVars = itemsFromTableFields(
    [{ key: 'liste_mail', table: true }],
    { liste_mail: destBag.liste_mail }
  );
  assert.equal(fromVars.length, 2);
  assert.equal(fromVars[0].liste_mail, 'baratte.a@gmail.com');
}

{
  const catalog = [
    { id: 'technique', name: 'technique', mail: ['baratte.a@gmail.com', 'abaratte@gdr-innovation.fr'] },
    { id: 'sav', name: 'sav', mail: ['abaratte@gdr-innovation.fr'] }
  ];
  const iaNoMail = [{ intention: 'technique', resume: 'Alerte', confiance: 0.95 }];
  const nGmail = interpolateTable(
    '{{ia.length where intention=liste_d_intention.name where mail=this.to}}',
    (key, rowLocals) => {
      if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
      if (key === 'to' || key === 'this.to') return 'baratte.a@gmail.com';
      if (key === 'ia') return iaNoMail;
      if (key === 'intentions' || key === 'liste_d_intention' || key === 'liste_d_intention.name') return catalog;
      return undefined;
    }
  );
  assert.equal(nGmail, '1');
}

{
  const { tableSlugFromMappingPath } = require('./dataTable');
  assert.equal(tableSlugFromMappingPath('entrees_mail.item'), 'entrees_mail');
  assert.equal(tableSlugFromMappingPath('entrees_mail.items'), 'entrees_mail');
  assert.equal(tableSlugFromMappingPath('entrees_mail'), 'entrees_mail');
  assert.equal(tableSlugFromMappingPath('entrees_mail.subject'), '');
  assert.equal(tableSlugFromMappingPath('__literal__'), '');
}

{
  const catalog = [
    { id: 'administratif', name: 'administratif', mail: ['baratte.a@gmail.com'] },
    { id: 'commercial', name: 'commercial', mail: ['baratte.a@gmail.com'] },
    { id: 'generic', name: 'generic', mail: ['baratte.a@gmail.com'] }
  ];
  const iaWithFrom = [
    { from: 'ne-pas-repondre@dgfip.finances.gouv.fr', intention: 'administratif', resume: 'DGFIP' },
    { from: 'abaratte@gdr-innovation.fr', intention: 'commercial', resume: 'FB' },
    { from: 'app@gdr-innovation.fr', intention: 'generic', resume: 'Alerte' }
  ];
  const n = interpolateTable(
    '{{ia.length where intention=liste_d_intention.name where mail=this.to}}',
    (key, rowLocals) => {
      if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
      if (key === 'to' || key === 'this.to' || key === 'liste_mail') return 'baratte.a@gmail.com';
      if (key === 'ia') return iaWithFrom;
      if (key === 'intentions' || key === 'liste_d_intention' || key === 'liste_d_intention.name') return catalog;
      return undefined;
    },
    { to: 'baratte.a@gmail.com', liste_mail: 'baratte.a@gmail.com' }
  );
  assert.equal(n, '3', 'from expéditeur ne masque pas le mail catalogue');
  const names = interpolateTable(
    '{{ia.intention where intention=liste_d_intention.name where mail=this.to}}',
    (key, rowLocals) => {
      if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
      if (key === 'to' || key === 'this.to' || key === 'liste_mail') return 'baratte.a@gmail.com';
      if (key === 'ia') return iaWithFrom;
      if (key === 'intentions' || key === 'liste_d_intention' || key === 'liste_d_intention.name') return catalog;
      return undefined;
    },
    { to: 'baratte.a@gmail.com', liste_mail: 'baratte.a@gmail.com' }
  );
  assert.equal(names, 'administratif, commercial, generic');
  const loopNames = interpolateTable(
    '{{#ia where intention=liste_d_intention.name where mail=this.to}}- {{intention}}\n{{/ia}}',
    (key, rowLocals) => {
      if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
      if (key === 'to' || key === 'this.to' || key === 'liste_mail') return 'baratte.a@gmail.com';
      if (key === 'ia') return iaWithFrom;
      if (key === 'intentions' || key === 'liste_d_intention' || key === 'liste_d_intention.name') return catalog;
      return undefined;
    },
    { to: 'baratte.a@gmail.com', liste_mail: 'baratte.a@gmail.com' }
  );
  assert.ok(loopNames.indexOf('administratif') >= 0);
  assert.ok(loopNames.indexOf('commercial') >= 0);
  assert.ok(loopNames.indexOf('generic') >= 0);
  const itemLoopNames = interpolateTable(
    '{{item where intention=liste_d_intention.name where mail=this.to}}- {{intention}}\n{{/item}}',
    (key, rowLocals) => {
      if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
      if (key === 'to' || key === 'this.to' || key === 'liste_mail') return 'baratte.a@gmail.com';
      if (key === 'ia') return iaWithFrom;
      if (key === 'intentions' || key === 'liste_d_intention' || key === 'liste_d_intention.name') return catalog;
      return undefined;
    },
    {
      to: 'baratte.a@gmail.com',
      liste_mail: 'baratte.a@gmail.com',
      item: { to: 'baratte.a@gmail.com', liste_mail: 'baratte.a@gmail.com' }
    }
  );
  assert.ok(itemLoopNames.indexOf('administratif') >= 0);
  assert.ok(itemLoopNames.indexOf('commercial') >= 0);
  assert.ok(itemLoopNames.indexOf('generic') >= 0);
  const itemLoopField = interpolateTable(
    '{{item where intention=liste_d_intention.name where mail=this.to}}- {{ia.intention}}\n{{/item}}',
    (key, rowLocals) => {
      if (rowLocals && rowLocals[key] !== undefined) return rowLocals[key];
      if (key === 'to' || key === 'this.to' || key === 'liste_mail') return 'baratte.a@gmail.com';
      if (key === 'ia') return iaWithFrom;
      if (key === 'intentions' || key === 'liste_d_intention' || key === 'liste_d_intention.name') return catalog;
      return undefined;
    },
    {
      to: 'baratte.a@gmail.com',
      liste_mail: 'baratte.a@gmail.com',
      item: { to: 'baratte.a@gmail.com', liste_mail: 'baratte.a@gmail.com' }
    }
  );
  assert.ok(itemLoopField.indexOf('administratif') >= 0);
  assert.ok(itemLoopField.indexOf('commercial') >= 0);
  assert.ok(itemLoopField.indexOf('generic') >= 0);
}

{
  const { formatScalar } = require('./dataTable');
  assert.equal(formatScalar({ type: 'gdri-agent-nodes', v: 1, nodes: [] }), '');
  assert.equal(formatScalar('{"type":"gdri-agent-nodes","v":1,"nodes":[]}'), '');
  assert.equal(formatScalar('ok'), 'ok');
  assert.equal(formatScalar(['baratte.a@gmail.com']), 'baratte.a@gmail.com');
}

console.log('dataTable.interpolate.test.js ok');
