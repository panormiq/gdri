/**
 * FICHIER : modules/affaire/backend/services/dossiers/createDossier.js
 * RÔLE : Ouvre le dossier d'un bien. Le bien est le client ; les propriétaires sont ses contacts.
 */

const { METIER } = require('../../metier');
const { loadReglages, bienIn } = require('../reglages/store');
const { text, fail } = require('../input');
const { dossier } = require('../mapRow');
const { adresseOf } = require('../fiches/adresseBien');
const { contactsFromRaw } = require('../fiches/proprietaires');
const { superficieOf } = require('./ficheBien');

async function createDossier(db, userId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const titre = text(src.titre, 180);
  if (!titre) fail('Donnez un titre au dossier.');
  const live = await loadReglages(db);
  const asked = text(src.bien, 40);
  const bien = asked ? bienIn(live, asked) : (bienIn(live, 'maison') || live.biens[0]);
  if (!bien) fail('Choisissez un type de bien.');
  const contacts = contactsFromRaw(src.contacts);
  const filled = String(src.superficie == null ? '' : src.superficie).trim();
  const superficie = superficieOf(src.superficie);
  if (filled && superficie == null) fail('Superficie invalide.');
  const now = new Date();
  const doc = {
    metier: METIER,
    bien: bien.code,
    titre: titre,
    reference: text(src.reference, 80),
    adresse: adresseOf({ adresse: src.adresse }),
    superficie: superficie,
    avisValeur: '',
    mandatAt: null,
    dpeJusqu: '',
    etape: (live.etapes[0] && live.etapes[0].code) || 'prospect',
    contacts: contacts,
    statut: 'ouverte',
    createdBy: String(userId || ''),
    createdAt: now,
    updatedAt: now
  };
  const result = await db.collection('affaire_dossiers').insertOne(doc);
  return dossier(Object.assign({ _id: result.insertedId }, doc));
}

module.exports = createDossier;
