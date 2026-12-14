const assert = require('assert');
const {
  applyFlowConsume,
  projectPrevious,
  neededPathsForNodes,
  KEEP_ALL
} = require('./flowConsume');
const { descendantBranchNodes, remainingConsumerNodes } = require('./flowGraph');

function nsPrev(mail, extra) {
  return {
    subject: mail.subject,
    body: mail.body,
    __ns: { mail: { ...mail } },
    __nsOrder: ['mail'],
    ...(extra || {})
  };
}

const mailNode = {
  id: 'm1',
  slug: 'mail',
  brickId: 'data',
  config: {}
};
const actionA = {
  id: 'a1',
  slug: 'action',
  brickId: 'action',
  config: {
    mapping: { html: 'mail.subject' },
    values: { corps: '{{mail.body}}' }
  }
};
const actionB = {
  id: 'a2',
  slug: 'actionb',
  brickId: 'action',
  config: { mapping: { html: 'mail.subject' } }
};
const unusedWriter = {
  id: 'w1',
  slug: 'ia',
  brickId: 'ia',
  config: { prompt: 'hello' }
};

{
  const afterMail = applyFlowConsume(nsPrev({ subject: 'S', body: 'B' }), { type: 'mail' }, mailNode, {}, [actionA]);
  assert.equal(afterMail.__ns.mail.subject, 'S');
  assert.equal(afterMail.__ns.mail.body, 'B', 'première lecture plus loin : body encore là');
}

{
  const afterA = applyFlowConsume(
    nsPrev({ subject: 'S', body: 'B' }),
    { html: '<p>x</p>' },
    actionA,
    { html: '<p>x</p>' },
    []
  );
  assert.ok(!afterA.__ns.mail || afterA.__ns.mail.subject == null, 'dernière conso : subject parti');
  assert.ok(!afterA.__ns.mail || afterA.__ns.mail.body == null, 'dernière conso : body parti');
}

{
  const afterUnused = applyFlowConsume(
    nsPrev({ subject: 'S', body: 'B' }),
    { intention: 'devis' },
    unusedWriter,
    { intention: 'devis' },
    [actionB]
  );
  assert.equal(afterUnused.__ns.mail.subject, 'S');
  assert.equal(afterUnused.__ns.mail.body, undefined, 'plus aucun lecteur de body');
  assert.ok(!afterUnused.intention && !(afterUnused.__ns.ia && afterUnused.__ns.ia.intention), 'écriture jamais lue : jetée');
}

{
  const prev = {
    foo: 1,
    bar: 2,
    __ns: { mail: { foo: 1, bar: 2 }, ia: { foo: 9 } },
    __nsOrder: ['mail', 'ia']
  };
  const projected = projectPrevious(prev, ['mail.foo']);
  assert.equal(projected.__ns.mail.foo, 1);
  assert.equal(projected.__ns.mail.bar, undefined);
  assert.equal(projected.__ns.ia, undefined);
}

{
  const nodes = [
    { id: 'split', nextIds: ['b', 'c'] },
    { id: 'b', nextIds: ['join'], config: { mapping: { x: 'mail.subject' } }, brickId: 'action' },
    { id: 'c', nextIds: ['join'], config: { mapping: { y: 'mail.body' } }, brickId: 'action' },
    { id: 'join', nextIds: [] }
  ];
  const branchB = descendantBranchNodes('b', nodes);
  const needed = neededPathsForNodes(branchB);
  assert.ok(needed.indexOf('mail.subject') >= 0);
  assert.ok(needed.indexOf('mail.body') < 0, 'branche B n’injecte pas body');
}

{
  const nodes = [
    { id: 'a', nextIds: ['b'] },
    { id: 'b', nextIds: ['c'] },
    { id: 'c', nextIds: [] }
  ];
  const rem = remainingConsumerNodes(nodes, [], ['b'], { a: true }, 'a');
  assert.deepEqual(rem.map((n) => n.id), ['b', 'c']);
}

{
  const sub = { brickId: 'validation', config: { subTemplateId: 'agent-design-page-web' } };
  assert.strictEqual(neededPathsForNodes([sub]), KEEP_ALL);
}

{
  const out = {
    brickId: 'output',
    config: { provider: 'flow', exportFields: ['ia.html', 'mail.subject'] }
  };
  const needed = neededPathsForNodes([out]);
  assert.ok(needed.indexOf('ia.html') >= 0);
  assert.ok(needed.indexOf('mail.subject') >= 0);
}

{
  const act = {
    brickId: 'action',
    config: { copyFrom: 'donnees.item', values: { to: 'commercial@x.fr' } }
  };
  const needed = neededPathsForNodes([act]);
  assert.ok(needed.indexOf('donnees.item') >= 0);
}

{
  const ia = {
    brickId: 'ia',
    config: { mapping: { mail: 'entrees_mail.item', preset_intentions_mail: 'liste_d_intention.items' } }
  };
  const needed = neededPathsForNodes([ia]);
  assert.ok(needed.indexOf('entrees_mail.item') >= 0);
  assert.ok(needed.indexOf('entrees_mail.items') >= 0, 'slug.item conserve le tableau entier');
  const prev = {
    __ns: {
      entrees_mail: {
        type: 'data-message',
        items: [
          { from: 'a@x.fr', subject: 'A', text: 'un' },
          { from: 'b@x.fr', subject: 'B', text: 'deux' },
          { from: 'c@x.fr', subject: 'C', text: 'trois' }
        ],
        item: { from: 'a@x.fr', subject: 'A', text: 'un' },
        itemsCount: 3
      },
      liste_d_intention: { items: [{ name: 'generic' }] }
    },
    __nsOrder: ['entrees_mail', 'liste_d_intention']
  };
  const projected = projectPrevious(prev, needed);
  assert.equal(projected.__ns.entrees_mail.items.length, 3, 'les 3 mails restent pour l’IA');
  assert.ok(projected.__ns.entrees_mail.item, 'ligne courante encore là');
}

{
  const tableAct = {
    brickId: 'action',
    config: {
      variables: [{
        key: 'liste_mail',
        table: true,
        tableSource: 'liste_d_intention',
        tableWhere: { key: 'name', from: 'ia.intention' },
        tableColumns: [{ key: 'mail', explode: true, unique: true }]
      }]
    }
  };
  const needed = neededPathsForNodes([tableAct]);
  assert.ok(needed.indexOf('liste_d_intention') >= 0, 'source tableau conservée');
  assert.ok(needed.indexOf('ia') >= 0, 'cible where conservée');
  assert.ok(needed.indexOf('intention') >= 0, 'champ intention conservé');
  const prev = {
    __ns: {
      liste_d_intention: { items: [{ name: 'generic', mail: ['a@x.fr'] }] },
      ia: { intention: 'generic', items: [{ intention: 'generic' }] }
    },
    __nsOrder: ['liste_d_intention', 'ia']
  };
  const projected = projectPrevious(prev, needed);
  assert.ok(projected.__ns.liste_d_intention, 'liste d’intention encore là');
  assert.ok(projected.__ns.ia, 'sortie IA encore là');
}

{
  const kept = applyFlowConsume({ secret: 1, __ns: {}, __nsOrder: [] }, {}, mailNode, {}, undefined);
  assert.equal(kept.secret, 1, 'sans remainingNodes : on ne touche pas');
}

{
  const mappedOut = {
    brickId: 'action',
    config: {
      outputMaps: {
        'node-mail': {
          fields: {
            to: {
              table: true,
              tableSource: 'liste_d_intention',
              tableWhere: { key: 'name', from: 'ia.intention' },
              tableColumns: [{ key: 'mail', explode: true, unique: true }]
            }
          }
        }
      }
    }
  };
  const needed = neededPathsForNodes([mappedOut]);
  assert.ok(needed.indexOf('liste_d_intention') >= 0, 'outputMap tableSource conservée');
  assert.ok(needed.indexOf('ia') >= 0, 'outputMap where conservée');
}

{
  const mappedTable = {
    brickId: 'action',
    config: {
      outputMaps: {
        'node-mail': {
          table: true,
          tableSource: 'contacts',
          tableWhere: { key: 'name', from: 'ia.intention' },
          slotMap: { to: 'mail', subject: 'subject', body: 'text' }
        }
      }
    }
  };
  const needed = neededPathsForNodes([mappedTable]);
  assert.ok(needed.indexOf('contacts') >= 0, 'outputMap.table tableSource conservée');
  assert.ok(needed.indexOf('ia') >= 0, 'outputMap.table where conservée');
}

{
  const bodyAct = {
    brickId: 'action',
    config: {
      outputMaps: {
        'node-mail': {
          table: true,
          tableSource: 'list_mail_destinataire',
          values: {
            to: '{{list_mail_destinataire.liste_mail[ligne]}}',
            body: '{{ia.length where intention=liste_d_intention.name where mail=this.to}}'
          }
        }
      }
    }
  };
  const needed = neededPathsForNodes([bodyAct]);
  assert.ok(needed.indexOf('list_mail_destinataire') >= 0);
  assert.ok(needed.indexOf('ia') >= 0, 'where ia.length conserve l’IA');
  assert.ok(needed.indexOf('liste_d_intention') >= 0, 'where catalogue conservé');
}

{
  const viz = {
    brickId: 'visualization',
    config: {
      map: { title: 'clients.name', collection: 'clients' },
      labelField: 'clients.name'
    }
  };
  const needed = neededPathsForNodes([viz]);
  assert.ok(needed.indexOf('clients') >= 0, 'collection mappée conservée');
  assert.ok(needed.indexOf('clients.name') >= 0, 'titre mappé conservé');
  assert.ok(needed.indexOf('affichage') >= 0, 'le texte affiché reste jusqu’à la vue');
}

{
  const cards = {
    brickId: 'visualization',
    config: {
      visualizationId: 'collection-card',
      map: { title: 'name' }
    }
  };
  const needed = neededPathsForNodes([cards]);
  assert.ok(needed.indexOf('modelFields') >= 0, 'le formulaire créer garde le schéma collection');
  assert.ok(needed.indexOf('items') >= 0, 'la liste garde les lignes');
}

{
  const { scopePreviousToSlugs } = require('./nodeNamespace');
  const prev = {
    __vizOp: 'save',
    values: { name: 'Alpha', note: 'x' },
    item: { name: 'Alpha' },
    name: 'Alpha',
    __ns: { collection: { items: [] } },
    __nsOrder: ['collection']
  };
  const scoped = scopePreviousToSlugs(prev, ['creer']);
  assert.equal(scoped.name, 'Alpha');
  assert.equal(scoped.values.name, 'Alpha');
  assert.equal(scoped.__vizOp, 'save');
  assert.equal(scoped.note, 'x');
  const projected = projectPrevious(scoped, ['fiche.name']);
  assert.equal(projected.values.name, 'Alpha', 'values survit au project');
  assert.equal(projected.__vizOp, 'save');
}

console.log('flowConsume ok');
