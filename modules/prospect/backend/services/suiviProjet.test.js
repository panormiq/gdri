const assert = require('assert');
const { searchSuivi } = require('./suiviProjet');

function collection(rows) {
  return {
    find(query) {
      const list = rows.filter(function (row) {
        return Object.keys(query).every(function (key) { return row[key] === query[key]; });
      });
      return {
        limit() { return this; },
        toArray() { return Promise.resolve(list.slice()); }
      };
    }
  };
}

function memoryDb() {
  const tables = {
    doc_hub_projects: [
      { _id: 'p1', title: 'Dupont maison', reference: 'M-1', status: 'active', updatedAt: new Date('2026-11-01') },
      { _id: 'p2', title: 'Atelier Martin', reference: 'A-2', status: 'active', updatedAt: new Date('2026-10-01') },
      { _id: 'p3', title: 'Ancien chantier', reference: 'C-1', status: 'closed', closedAt: new Date('2026-09-01'), updatedAt: new Date('2026-12-01') },
      { _id: 'p4', title: 'Chantier clos', reference: 'C-2', status: 'closed', closedAt: new Date('2026-11-10'), updatedAt: new Date('2026-08-01') }
    ],
    gderpi_devis: [
      {
        entrepriseId: 'e1', devisId: 'd1', numero: 'D-12', objet: 'Portail Dupont',
        statut: 'envoye', documentClient: 'Dupont SAS', pmCardId: 'card-9',
        contactTelephone: '0600000000', contactEmail: 'ada@dupont.fr',
        historique: [{ statut: 'envoye', date: new Date('2026-10-20T08:00:00.000Z') }],
        updatedAt: new Date('2026-11-02')
      },
      {
        entrepriseId: 'e1', devisId: 'd2', numero: 'D-20', objet: 'Toiture Martin',
        statut: 'brouillon', documentClient: 'Martin SARL', updatedAt: new Date('2026-11-03')
      },
      {
        entrepriseId: 'e2', devisId: 'd3', numero: 'D-12', objet: 'Autre',
        documentClient: 'Dupont SAS'
      }
    ],
    relation_envois: [
      {
        entrepriseId: 'e1', envoiId: 'n1', kind: 'note', titre: 'Il rappelle jeudi',
        clientNom: 'Dupont SAS', projectId: 'p1', at: new Date('2026-11-04')
      },
      {
        entrepriseId: 'e1', envoiId: 'm1', kind: 'mail', titre: 'Bonjour Martin',
        clientNom: 'Martin SARL', at: new Date('2026-11-05')
      },
      {
        entrepriseId: 'e1', envoiId: 'o1', kind: 'offre', titre: 'Offre Dupont',
        clientNom: 'Dupont SAS', at: new Date('2026-11-06')
      }
    ],
    pm_cards: [
      {
        entrepriseId: 'e1', cardId: 'card-mail', columnId: 'inbox', status: 'open',
        title: 'Question portail', contactName: 'Ada Dupont',
        sourceEmail: { subject: 'Question portail', from: 'ada@dupont.fr', receivedAt: new Date('2026-11-18') },
        updatedAt: new Date('2026-11-18')
      },
      {
        entrepriseId: 'e1', cardId: 'card-done', columnId: 'termine', status: 'done',
        title: 'Déjà traité', contactName: 'Dupont',
        sourceEmail: { subject: 'Ancien', receivedAt: new Date('2026-11-19') }
      }
    ]
  };
  return {
    collection(name) { return collection(tables[name] || []); }
  };
}

async function main() {
  const db = memoryDb();
  const byName = await searchSuivi(db, 'e1', { q: 'dupont' });
  assert.equal(byName.dossiers.length, 1);
  assert.equal(byName.dossiers[0].reference, 'M-1');
  assert.equal(byName.devis.length, 1);
  assert.equal(byName.devis[0].pmCardId, 'card-9');
  assert.equal(byName.contacts.length, 1);
  assert.equal(byName.contacts[0].kind, 'note');

  const byRef = await searchSuivi(db, 'e1', { q: 'M-1' });
  assert.equal(byRef.dossiers[0].id, 'p1');
  assert.equal(byRef.devis.length, 0);

  const byNumero = await searchSuivi(db, 'e1', { q: 'D-12' });
  assert.equal(byNumero.devis.length, 1);
  assert.equal(byNumero.devis[0].id, 'd1');
  assert.ok(byNumero.devis[0].envoyeAt.startsWith('2026-10-20'));
  assert.equal(byNumero.devis[0].telephone, '0600000000');
  assert.equal(byNumero.devis[0].email, 'ada@dupont.fr');

  const scoped = await searchSuivi(db, 'e1', { projectId: 'p1' });
  assert.equal(scoped.dossier.title, 'Dupont maison');
  assert.equal(scoped.devis.length, 1);
  assert.equal(scoped.devis[0].numero, 'D-12');
  assert.ok(scoped.contacts.every(function (row) { return row.clientNom === 'Dupont SAS'; }));
  assert.deepEqual(scoped.dossiers.map(function (row) { return row.id; }), ['p1', 'p2', 'p4', 'p3']);

  const open = await searchSuivi(db, 'e1', {});
  assert.equal(open.priorites[0].kind, 'mail');
  assert.equal(open.priorites[0].id, 'card-mail');
  assert.ok(open.priorites.some(function (row) { return row.kind === 'devis' && row.id === 'd2'; }));
  assert.ok(open.priorites.some(function (row) { return row.kind === 'devis' && row.id === 'd1'; }));
  assert.ok(open.priorites.every(function (row) { return row.id !== 'card-done'; }));
  assert.deepEqual(open.devis.map(function (row) { return row.id; }), ['d2', 'd1']);
  assert.equal(open.devis[0].enCours, true);
  assert.equal(open.devis.find(function (row) { return row.id === 'd2'; }).envoyeAt, '');

  const dupont = await searchSuivi(db, 'e1', { q: 'dupont' });
  assert.equal(dupont.priorites[0].kind, 'mail');
  assert.ok(dupont.priorites.some(function (row) { return row.devisId === 'd1'; }));
  assert.ok(dupont.priorites.every(function (row) { return row.id !== 'd2'; }));

  console.log('suiviProjet OK');
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
