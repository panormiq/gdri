/**
 * FICHIER : modules/affaire/backend/services/dossiers/appliquerAction.js
 * RÔLE : Accepte l'avis de valeur, puis engage le mandat.
 */

const { text, fail } = require('../input');
const { toId } = require('../id');
const { loadReglages } = require('../reglages/store');
const { rendezVousMap } = require('../mapRow');

async function appliquerAction(db, rawId, raw) {
  const id = toId(rawId);
  if (!id) fail('Dossier introuvable.', 404);
  const row = await db.collection('affaire_dossiers').findOne({ _id: id });
  if (!row) fail('Dossier introuvable.', 404);
  const body = raw && typeof raw === 'object' ? raw : { code: raw };
  const code = text(body.code, 40);
  const now = new Date();
  if (code === 'rendez-vous') {
    const at = text(body.at, 40);
    const when = new Date(at);
    if (!at || Number.isNaN(when.getTime())) fail('Choisissez la date du rendez-vous.');
    const minutes = Math.round(Number(body.duree));
    const duree = Number.isFinite(minutes) && minutes > 0 ? Math.min(480, Math.max(15, minutes)) : 120;
    const etape = text(row.etape, 40) || 'prospect';
    const map = rendezVousMap(row.rendezVous, etape);
    const plan = rappelPlan(when, body.rappel !== false && body.rappel !== 'false');
    map[etape] = {
      at: when,
      contactId: text(body.contactId, 80),
      duree: duree,
      echangeId: text(body.echangeId, 80),
      rappel: plan.rappel,
      rappelAt: plan.rappelAt,
      rappelVu: false
    };
    await db.collection('affaire_dossiers').updateOne(
      { _id: id },
      { $set: { rendezVous: map, updatedAt: now } }
    );
    return { code: code, at: when.toISOString(), etape: etape };
  }
  if (code === 'annuler-rendez-vous') {
    const etape = text(row.etape, 40) || 'prospect';
    const map = rendezVousMap(row.rendezVous, etape);
    if (!map[etape]) fail('Aucun rendez-vous à annuler.');
    delete map[etape];
    await db.collection('affaire_dossiers').updateOne(
      { _id: id },
      { $set: { rendezVous: map, updatedAt: now } }
    );
    return { code: code, etape: etape };
  }
  if (code === 'rappel-vu') {
    const etape = text(body.etape, 40) || text(row.etape, 40) || 'prospect';
    const map = rendezVousMap(row.rendezVous, row.etape);
    if (!map[etape]) fail('Aucun rappel.');
    map[etape].rappelVu = true;
    await db.collection('affaire_dossiers').updateOne(
      { _id: id },
      { $set: { rendezVous: map, updatedAt: now } }
    );
    return { code: code, etape: etape };
  }
  if (code === 'validation') {
    const live = await loadReglages(db);
    const etape = text(row.etape, 40);
    const step = (live.etapes || []).find(function (item) { return item.code === etape; });
    const actionCode = text(body.action, 40);
    const action = step && (step.actions || []).find(function (item) {
      return item.canal === 'validation' && (!actionCode || item.code === actionCode);
    });
    const issue = text(body.issue, 40);
    const found = action && (action.issues || []).find(function (item) { return item.code === issue; });
    if (!found) fail('Choisissez un résultat.');
    const decision = { code: found.code, label: found.label, etape: etape, at: now };
    await db.collection('affaire_dossiers').updateOne(
      { _id: id },
      { $set: { decision: decision, updatedAt: now } }
    );
    return { code: code, decision: decision };
  }
  if (code === 'etape') {
    const live = await loadReglages(db);
    const wanted = text(body.etape, 40);
    const found = (live.etapes || []).find(function (item) { return item.code === wanted; });
    if (!found) fail('Étape inconnue.');
    await db.collection('affaire_dossiers').updateOne(
      { _id: id },
      { $set: { etape: found.code, updatedAt: now } }
    );
    return { code: code, etape: found.code };
  }
  if (code === 'accepter-avis') {
    await db.collection('affaire_dossiers').updateOne(
      { _id: id },
      { $set: { avisValeur: 'accepte', updatedAt: now } }
    );
    return { code: code };
  }
  if (code === 'mandat') {
    if (row.avisValeur !== 'accepte') fail("Acceptez l'avis de valeur avant le mandat.");
    if (row.mandatAt) fail('Le mandat est déjà engagé.');
    await db.collection('affaire_dossiers').updateOne(
      { _id: id },
      { $set: { mandatAt: now, updatedAt: now } }
    );
    return { code: code };
  }
  fail('Action inconnue.');
}

function rappelPlan(when, wanted) {
  if (!wanted || when.getTime() - Date.now() < 48 * 60 * 60 * 1000) return { rappel: false, rappelAt: null };
  const eve = new Date(when.getTime());
  eve.setDate(eve.getDate() - 1);
  eve.setHours(9, 0, 0, 0);
  return { rappel: true, rappelAt: eve };
}

module.exports = appliquerAction;
