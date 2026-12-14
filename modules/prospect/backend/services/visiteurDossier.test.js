const assert = require('assert');
const { openVisiteur, envoyerDossier } = require('./visiteurDossier');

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
    find(query) {
      let list = rows.filter(function (row) {
        return Object.keys(query).every(function (key) { return row[key] === query[key]; });
      });
      const chain = {
        limit() { return chain; },
        toArray() { return Promise.resolve(list.slice()); }
      };
      return chain;
    }
  };
}

function memoryDb() {
  const tables = {
    doc_hub_projects: [{ _id: 'p1', title: 'Maison Martin', reference: 'XX' }],
    doc_hub_documents: [
      { projectId: 'p1', slotCode: 'bon-visite', filename: 'visite.pdf', audiences: ['visiteur'] },
      { projectId: 'p1', slotCode: 'acte', filename: 'acte.pdf' }
    ]
  };
  return {
    collection(name) {
      if (!tables[name]) tables[name] = [];
      return collection(tables[name]);
    }
  };
}

async function main() {
  const db = memoryDb();
  const opened = await openVisiteur(db, 'e1', {
    telephone: '06 12 34 56 78',
    prenom: 'Luc',
    nom: 'Martin',
    profil: 'visiteur',
    detail: 'Luc Martin, 06 12 34 56 78'
  });
  assert.equal(opened.fiche.profil, 'visiteur');
  assert.equal(opened.fiche.contacts[0].telephone, '0612345678');
  assert.equal(opened.envoi.kind, 'sms');

  const again = await openVisiteur(db, 'e1', {
    telephone: '0612345678',
    profil: 'visiteur'
  });
  assert.equal(again.fiche.id, opened.fiche.id);

  const sent = await envoyerDossier(db, 'e1', {
    telephone: '0612345678',
    profil: 'visiteur',
    projectId: 'p1'
  });
  assert.equal(sent.audience, 'visiteur');
  assert.equal(sent.pieces.length, 1);
  assert.equal(sent.pieces[0].fichier, 'visite.pdf');
  assert.equal(sent.envoi.kind, 'dossier');

  console.log('visiteurDossier OK');
}

main().catch(function (error) {
  console.error(error);
  process.exit(1);
});
