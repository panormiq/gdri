const assert = require('assert');
const { applyEtiquette, attachPastilles, listDevisChoices } = require('./etiquettes');

const doc = {
  etiquettes: [],
  contacts: [
    { contactId: 'c1', prenom: 'Ada', etiquettes: [] },
    { contactId: 'c2', prenom: 'Bob', etiquettes: [] }
  ]
};

const onFiche = applyEtiquette(doc, { kind: 'etat', label: 'archiver' });
assert.equal(onFiche.etiquettes[0].label, 'Archivé');
assert.equal(onFiche.etiquettes[0].tone, 'archive');

const onPeople = applyEtiquette(doc, { kind: 'devis', label: 'D-12', contactIds: ['c1', 'c2'] });
assert.equal(onPeople.contacts[0].etiquettes[0].label, 'D-12');
assert.equal(onPeople.contacts[1].etiquettes[0].label, 'D-12');
assert.notEqual(onPeople.contacts[0].etiquettes[0].id, onPeople.contacts[1].etiquettes[0].id);

const kept = applyEtiquette({
  etiquettes: [{ id: 'e1', kind: 'projet', label: 'Portail', tone: 'projet' }],
  contacts: []
}, { removeId: 'e1' });
assert.equal(kept.etiquettes.length, 0);

function collection(rows) {
  return {
    find(query) {
      const list = rows.filter(function (row) {
        return Object.keys(query).every(function (key) { return row[key] === query[key]; });
      });
      return { limit() { return this; }, toArray() { return Promise.resolve(list.slice()); } };
    }
  };
}

attachPastilles({
  collection(name) {
    if (name === 'gderpi_commandes_fournisseur') {
      return collection([
        { entrepriseId: 'e1', fournisseurId: 'g1', commandeClientId: 'cmd9', numero: 'CF-3', statut: 'envoyee', updatedAt: new Date('2026-11-04') }
      ]);
    }
    if (name === 'gderpi_commandes_client') {
      return collection([
        { entrepriseId: 'e1', clientId: 'g1', commandeClientId: 'cmd9', numero: 'C-9', statut: 'validee_client', documentClient: 'BC-44', factures: [{ id: 'fac1', numero: 'F-1' }], updatedAt: new Date('2026-11-03') },
        { entrepriseId: 'e1', clientId: 'g1', commandeClientId: 'cmd8', numero: 'C-8', documentClient: 'BC-44', updatedAt: new Date('2026-11-01') }
      ]);
    }
    return collection([
      { entrepriseId: 'e1', clientId: 'g1', devisId: 'd1', numero: 'D-12', statut: 'envoye', commandeClientId: 'cmd9', commandeClientNumero: 'C-9', documentClient: 'BC-1', contactEmail: 'Ada@Dupont.fr', contactNom: 'Ada Dupont', contactClientId: 'c1', updatedAt: new Date('2026-11-02') },
      { entrepriseId: 'e1', clientId: 'g2', devisId: 'd2', numero: 'D-20', statut: 'brouillon' }
    ]);
  }
}, 'e1', [
  { id: 'f1', gderpiId: 'g1', etiquettes: [{ id: 'e2', kind: 'devis', label: 'D-12', tone: '' }] },
  { id: 'f2', gderpiId: '', etiquettes: [] }
]).then(function (rows) {
  assert.equal(rows[0].pastilles.length, 0);
  assert.deepEqual(rows[0].dossier.devis, [{
    id: 'd1',
    numero: 'D-12',
    statut: 'envoye',
    reference: 'BC-44',
    commandeNumero: 'C-9',
    commandeStatut: 'validee_client',
    fournisseurs: [{ numero: 'CF-3', statut: 'envoyee' }],
    alerte: true,
    contactEmail: 'ada@dupont.fr',
    contactNom: 'Ada Dupont',
    contactId: 'c1'
  }]);
  assert.deepEqual(rows[0].dossier.commandes, [
    { numero: 'C-9', client: 'BC-44', contactEmail: '', contactNom: '', contactId: '' },
    { numero: 'C-8', client: 'BC-44', contactEmail: '', contactNom: '', contactId: '' }
  ]);
  assert.deepEqual(rows[0].dossier.commandesFrs, ['CF-3']);
  assert.deepEqual(rows[0].dossier.factures, [{
    id: 'fac1',
    numero: 'F-1',
    commandeId: 'cmd9',
    commandeNumero: 'C-9',
    contactEmail: '',
    contactNom: '',
    contactId: ''
  }]);
  assert.equal(rows[1].pastilles.length, 0);
  return listDevisChoices({
    collection() {
      return collection([
        { entrepriseId: 'e1', devisId: 'd1', numero: 'D-12', documentClient: 'Dupont', objet: 'Portail', statut: 'envoye', updatedAt: new Date('2026-11-02') },
        { entrepriseId: 'e1', devisId: 'd0', numero: '', objet: 'Vide' }
      ]);
    }
  }, 'e1');
}).then(function (choices) {
  assert.equal(choices.length, 1);
  assert.equal(choices[0].numero, 'D-12');
  assert.equal(choices[0].client, 'Dupont');
  assert.equal(choices[0].statut, 'envoyé');
  console.log('etiquettes OK');
}).catch(function (error) {
  console.error(error);
  process.exit(1);
});
