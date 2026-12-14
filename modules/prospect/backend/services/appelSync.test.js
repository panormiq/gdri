const assert = require('assert');
const { importCalls, attachCall, shareMessage, noteCall, matchPhone, removeCall, listCalls } = require('./appelSync');

function collection(rows) {
  return {
    async createIndex() {},
    async insertOne(doc) { rows.push({ ...doc }); },
    async findOne(query) {
      return rows.find(function (row) {
        return Object.keys(query).every(function (key) { return row[key] === query[key]; });
      }) || null;
    },
    async updateOne(query, update) {
      const row = rows.find(function (item) {
        return Object.keys(query).every(function (key) { return item[key] === query[key]; });
      });
      if (row && update.$set) Object.assign(row, update.$set);
    },
    async deleteOne(query) {
      const index = rows.findIndex(function (row) {
        return Object.keys(query).every(function (key) { return row[key] === query[key]; });
      });
      if (index < 0) return { deletedCount: 0 };
      rows.splice(index, 1);
      return { deletedCount: 1 };
    },
    find(query) {
      let list = rows.filter(function (row) {
        return Object.keys(query).every(function (key) { return row[key] === query[key]; });
      });
      const chain = {
        sort(spec) {
          const key = Object.keys(spec)[0];
          const dir = spec[key];
          list = list.slice().sort(function (a, b) {
            if (a[key] === b[key]) return 0;
            return (a[key] > b[key] ? 1 : -1) * dir;
          });
          return chain;
        },
        limit(count) { list = list.slice(0, count); return chain; },
        toArray() { return Promise.resolve(list.slice()); }
      };
      return chain;
    }
  };
}

function memoryDb() {
  const tables = {};
  return {
    collection(name) {
      if (!tables[name]) tables[name] = [];
      return collection(tables[name]);
    }
  };
}

async function main() {
  const db = memoryDb();
  await db.collection('prospect_fiches').insertOne({
    ficheId: 'f1',
    entrepriseId: 'e1',
    raisonSociale: 'Dupont SAS',
    role: 'client',
    siren: '812809234',
    contacts: [{ contactId: 'c1', prenom: 'Ada', nom: 'Dupont', telephone: '0612345678', email: 'ada@dupont.fr' }],
    suivis: []
  });
  await db.collection('gderpi_devis').insertOne({
    entrepriseId: 'e1',
    devisId: 'd1',
    numero: 'D-12',
    objet: 'Portail',
    statut: 'envoye',
    contactTelephone: '06 12 34 56 78',
    pmCardId: 'pm-1'
  });
  await db.collection('doc_hub_projects').insertOne({
    _id: 'p1',
    title: 'Dupont maison',
    reference: 'M-1'
  });

  const hits = matchPhone([{ contacts: [{ telephone: '+33612345678' }] }], '0612345678');
  assert.equal(hits.length, 1);

  const imported = await importCalls(db, 'e1', 'u1', [{
    number: '06 12 34 56 78',
    at: '2026-11-19T10:00:00.000Z',
    direction: 'entrant',
    durationSec: 40
  }]);
  assert.equal(imported.length, 1);
  assert.equal(imported[0].clientNom, 'Dupont SAS');
  assert.equal(imported[0].devis[0].numero, 'D-12');
  assert.equal(imported[0].dossiers[0].title, 'Dupont maison');

  const again = await importCalls(db, 'e1', 'u1', [{
    number: '0612345678',
    at: '2026-11-19T10:00:00.000Z',
    direction: 'entrant'
  }]);
  assert.equal(again.length, 1);
  assert.equal(again[0].id, imported[0].id);

  const unknown = await importCalls(db, 'e1', 'u1', [{
    number: '0699999999',
    at: '2026-11-19T11:00:00.000Z',
    direction: 'entrant'
  }]);
  assert.equal(unknown[0].ficheId, '');

  const linked = await attachCall(db, 'e1', unknown[0].id, {
    entreprise: 'Martin SARL',
    prenom: 'Luc',
    nom: 'Martin'
  });
  assert.equal(linked.clientNom, 'Martin SARL');
  assert.ok(linked.ficheId);

  const shared = await shareMessage(db, 'e1', {
    canal: 'mail',
    email: 'ada@dupont.fr',
    texte: 'Bonjour, je confirme le rendez-vous.'
  });
  assert.equal(shared.matched, true);
  assert.equal(shared.clientNom, 'Dupont SAS');

  const noted = await noteCall(db, 'e1', imported[0].id, 'Il rappelle jeudi.');
  assert.equal(noted.noted, true);
  assert.equal(noted.note, 'Il rappelle jeudi.');

  const fiches = await db.collection('prospect_fiches').find({ entrepriseId: 'e1' }).toArray();
  const dupont = fiches.find(function (row) { return row.ficheId === 'f1'; });
  assert.ok(!dupont.suivis.some(function (row) { return row.resume === 'Appel entrant.'; }));
  assert.ok(dupont.suivis.some(function (row) { return row.canal === 'mail'; }));

  const removed = await removeCall(db, 'e1', imported[0].id);
  assert.equal(removed.id, imported[0].id);
  assert.equal(removed.fiche.id, 'f1');
  const left = await listCalls(db, 'e1');
  assert.ok(left.every(function (row) { return row.id !== imported[0].id; }));
  const after = (await db.collection('prospect_fiches').find({ entrepriseId: 'e1' }).toArray())
    .find(function (row) { return row.ficheId === 'f1'; });
  assert.ok(after.suivis.some(function (row) { return row.canal === 'mail'; }));
  const traces = await db.collection('relation_envois').find({ entrepriseId: 'e1' }).toArray();
  assert.ok(!traces.some(function (row) { return String(row.sourceId || '').indexOf('appel:') === 0 && row.ficheId === 'f1'; }));
  assert.ok(traces.some(function (row) { return row.kind === 'mail'; }));

  const replay = await importCalls(db, 'e1', 'u1', [{
    number: '06 12 34 56 78',
    at: '2026-11-19T10:00:00.000Z',
    direction: 'entrant'
  }]);
  assert.equal(replay.length, 0);

  console.log('appelSync OK');
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
