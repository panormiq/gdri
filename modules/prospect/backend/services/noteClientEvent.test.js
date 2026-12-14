const assert = require('assert');
const { noteClientEvent, matchCourriers } = require('./noteClientEvent');

const matched = matchCourriers(
  [{ contactId: 'c1', prenom: 'Ada', nom: 'Dupont', email: 'ada@dupont.fr' }],
  [
    { id: 'm1', to: 'Ada <ada@dupont.fr>', subject: 'Devis D-12', documentNumero: 'D-12', sentAt: '2026-11-02' },
    { id: 'm2', to: 'autre@exemple.fr', subject: 'Autre' }
  ]
);
assert.equal(matched.length, 1);
assert.equal(matched[0].contactId, 'c1');
assert.equal(matched[0].mailId, 'm1');

const fiches = [];
const envois = [];
function store(rows) {
  return {
    findOne(query) {
      const found = rows.find(function (row) {
        return Object.keys(query).every(function (key) { return row[key] === query[key]; });
      });
      return Promise.resolve(found || null);
    },
    updateOne(query, update) {
      const found = rows.find(function (row) {
        return Object.keys(query).every(function (key) { return row[key] === query[key]; });
      });
      if (found && update.$set) Object.assign(found, update.$set);
      return Promise.resolve();
    },
    insertOne(doc) {
      rows.push(doc);
      return Promise.resolve();
    },
    find(query) {
      const list = rows.filter(function (row) {
        return Object.keys(query).every(function (key) { return row[key] === query[key]; });
      });
      return { sort() { return this; }, limit() { return this; }, toArray() { return Promise.resolve(list.slice()); } };
    }
  };
}
const db = {
  collection(name) {
    return store(name === 'relation_envois' ? envois : fiches);
  }
};
fiches.push({
  ficheId: 'f1',
  entrepriseId: 'e1',
  gderpiClientId: 'g1',
  role: 'client',
  contacts: [{ contactId: 'c1', prenom: 'Ada', nom: 'Dupont', email: 'ada@dupont.fr' }],
  suivis: []
});

noteClientEvent(db, 'e1', {
  clientId: 'g1',
  email: 'ada@dupont.fr',
  kind: 'devis',
  titre: 'Devis D-12',
  resume: 'Devis D-12 marqué envoyé',
  sourceId: 'devis-statut:d1'
}).then(function (linked) {
  assert.equal(linked.ficheId, 'f1');
  assert.equal(linked.contactId, 'c1');
  assert.equal(fiches[0].suivis.length, 1);
  assert.equal(fiches[0].suivis[0].contactId, 'c1');
  assert.equal(envois.length, 1);
  return noteClientEvent(db, 'e1', {
    clientId: 'g1',
    email: 'ada@dupont.fr',
    kind: 'devis',
    titre: 'Devis D-12',
    resume: 'Devis D-12 marqué envoyé',
    sourceId: 'devis-statut:d1'
  });
}).then(function () {
  assert.equal(fiches[0].suivis.length, 1);
  console.log('noteClientEvent OK');
}).catch(function (error) {
  console.error(error);
  process.exit(1);
});
