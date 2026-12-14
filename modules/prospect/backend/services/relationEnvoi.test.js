const assert = require('assert');
const { recordEnvoi, listEnvois, visibleForDossier } = require('./relationEnvoi');

function memoryDb() {
  const rows = [];
  return {
    collection: function () {
      return {
        async insertOne(doc) { rows.push({ ...doc }); },
        async findOne(query) {
          return rows.find(function (row) {
            return Object.keys(query).every(function (key) { return row[key] === query[key]; });
          }) || null;
        },
        find: function (query) {
          let list = rows.filter(function (row) {
            return Object.keys(query).every(function (key) { return row[key] === query[key]; });
          });
          const chain = {
            sort: function (spec) {
              const key = Object.keys(spec)[0];
              const dir = spec[key];
              list = list.slice().sort(function (a, b) {
                if (a[key] === b[key]) return 0;
                return (a[key] > b[key] ? 1 : -1) * dir;
              });
              return chain;
            },
            limit: function (count) {
              list = list.slice(0, count);
              return chain;
            },
            toArray: function () { return Promise.resolve(list.slice()); }
          };
          return chain;
        }
      };
    }
  };
}

async function main() {
  const db = memoryDb();
  const first = await recordEnvoi(db, 'e1', {
    kind: 'devis',
    titre: 'Devis D-12',
    clientNom: 'Dupont SAS',
    source: 'gderpi',
    sourceId: 'devis:1',
    pmCardId: 'card-9',
    statut: 'envoye'
  });
  const again = await recordEnvoi(db, 'e1', {
    kind: 'devis',
    titre: 'autre',
    clientNom: 'Dupont SAS',
    source: 'gderpi',
    sourceId: 'devis:1'
  });
  assert.equal(again.id, first.id);
  assert.equal(first.pmCardId, 'card-9');

  await recordEnvoi(db, 'e1', {
    kind: 'note',
    titre: 'Rappelle jeudi',
    clientNom: 'Martin',
    projectId: 'proj-1',
    ficheId: 'f1',
    source: 'relation',
    sourceId: 'suivi-1'
  });
  await recordEnvoi(db, 'e1', {
    kind: 'offre',
    titre: 'Présentation',
    clientNom: 'Autre société',
    source: 'relation',
    sourceId: 'suivi-2'
  });

  const byProject = await listEnvois(db, 'e1', { projectId: 'proj-1' });
  assert.equal(byProject.length, 1);
  assert.equal(byProject[0].kind, 'note');

  const byName = await listEnvois(db, 'e1', { dossier: 'Dupont' });
  assert.equal(byName.length, 1);
  assert.equal(byName[0].kind, 'devis');

  const notes = await listEnvois(db, 'e1', { kind: 'offre' });
  assert.equal(notes.length, 1);

  assert.equal(visibleForDossier({ projectId: 'a', clientNom: 'X' }, 'a', ''), true);
  assert.equal(visibleForDossier({ projectId: '', clientNom: 'Du' }, '', 'Du'), false);

  console.log('relationEnvoi OK');
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
