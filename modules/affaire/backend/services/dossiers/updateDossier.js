/**
 * FICHIER : modules/affaire/backend/services/dossiers/updateDossier.js
 * RÔLE : Enregistre les champs éditables de la fiche du bien.
 */

const { loadReglages, bienIn } = require('../reglages/store');
const { text, fail } = require('../input');
const { toId } = require('../id');
const { dossier } = require('../mapRow');
const { adresseOf } = require('../fiches/adresseBien');
const { superficieOf } = require('./ficheBien');

async function updateDossier(db, rawId, raw) {
  const id = toId(rawId);
  if (!id) fail('Dossier introuvable.', 404);
  const row = await db.collection('affaire_dossiers').findOne({ _id: id });
  if (!row) fail('Dossier introuvable.', 404);
  const src = raw && typeof raw === 'object' ? raw : {};
  const titre = text(src.titre, 180);
  if (!titre) fail('Donnez un titre au dossier.');
  const live = await loadReglages(db);
  const asked = text(src.bien, 40);
  const bien = asked ? bienIn(live, asked) : bienIn(live, row.bien);
  if (!bien) fail('Choisissez un type de bien.');
  const filled = String(src.superficie == null ? '' : src.superficie).trim();
  const superficie = superficieOf(src.superficie);
  if (filled && superficie == null) fail('Superficie invalide.');
  const now = new Date();
  const patch = {
    titre: titre,
    reference: text(src.reference, 80),
    bien: bien.code,
    adresse: adresseOf({ adresse: src.adresse }),
    superficie: superficie,
    updatedAt: now
  };
  await db.collection('affaire_dossiers').updateOne({ _id: id }, { $set: patch });
  return dossier(Object.assign({}, row, patch));
}

module.exports = updateDossier;
