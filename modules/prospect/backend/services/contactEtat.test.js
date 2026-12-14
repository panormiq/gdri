const assert = require('assert');
const { setSuiviEtat, setCourrierEtat } = require('./contactEtat');

const fiches = [{
  ficheId: 'f1',
  entrepriseId: 'e1',
  raisonSociale: 'Dupont',
  contacts: [{ contactId: 'c1', prenom: 'Ada', nom: 'Dupont' }],
  suivis: [
    { suiviId: 's1', canal: 'mail', statut: '', action: '', at: new Date('2026-11-01'), mailId: '' },
    { suiviId: 's2', canal: 'sms', statut: '', action: '', at: new Date('2026-11-02'), mailId: '' }
  ]
}];

function db() {
  return {
    collection() {
      return {
        findOne(query) {
          const row = fiches.find(function (item) {
            return Object.keys(query).every(function (key) { return item[key] === query[key]; });
          });
          return Promise.resolve(row || null);
        },
        updateOne(query, update) {
          const row = fiches.find(function (item) {
            return Object.keys(query).every(function (key) { return item[key] === query[key]; });
          });
          if (row && update.$set) Object.assign(row, update.$set);
          return Promise.resolve({ matchedCount: row ? 1 : 0 });
        }
      };
    }
  };
}

setSuiviEtat(db(), 'e1', 'f1', 's1', { statut: 'incertain', action: 'perdu' }).then(function (fiche) {
  assert.equal(fiches[0].suivis[0].statut, 'incertain');
  assert.equal(fiches[0].suivis[0].action, 'perdu');
  assert.equal(fiches[0].statut || '', '');
  assert.equal(fiche.suivis.some(function (item) { return item.id === 's1' && item.statut === 'incertain'; }), true);
  return setSuiviEtat(db(), 'e1', 'f1', 's2', { statut: 'interesse', action: 'attente_ref' });
}).then(function (fiche) {
  assert.equal(fiches[0].statut, 'interesse');
  assert.equal(fiches[0].action, 'attente_ref');
  assert.ok(fiches[0].relanceAt);
  assert.equal(fiche.statut, 'interesse');
  return setCourrierEtat(db(), 'e1', 'f1', {
    mailId: 'm9',
    contactId: 'c1',
    resume: 'Devis envoyé',
    statut: 'interesse',
    action: ''
  });
}).then(function () {
  const added = fiches[0].suivis.find(function (item) { return item.mailId === 'm9'; });
  assert.equal(added.statut, 'interesse');
  assert.equal(added.canal, 'mail');
  assert.equal(fiches[0].statut, 'interesse');
  console.log('contactEtat OK');
}).catch(function (error) {
  console.error(error);
  process.exit(1);
});
