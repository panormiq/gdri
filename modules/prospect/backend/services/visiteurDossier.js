/**
 * FICHIER : modules/prospect/backend/services/visiteurDossier.js
 * RÔLE : Crée une fiche visiteur depuis un numéro, et relie l'envoi d'un dossier DocHub.
 */

const { createAppelFiche } = require('./ficheStore');
const { recordEnvoi } = require('./relationEnvoi');
const { assembleChaine } = require('./chainePieces');

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function fail(message, status) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function profilOf(value) {
  if (value === 'investisseur' || value === 'client' || value === 'visiteur') return value;
  return 'visiteur';
}

function audienceOf(profil) {
  if (profil === 'investisseur') return 'investisseur';
  if (profil === 'client') return 'acheteur';
  return 'visiteur';
}

function contactNom(contact) {
  return [contact && contact.prenom, contact && contact.nom].filter(Boolean).join(' ');
}

async function readRows(db, name) {
  try {
    const found = db.collection(name).find({});
    const limited = found && typeof found.limit === 'function' ? found.limit(400) : found;
    if (!limited || typeof limited.toArray !== 'function') return [];
    return (await limited.toArray()) || [];
  } catch (error) {
    return [];
  }
}

async function openVisiteur(db, entrepriseId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const phone = String(src.telephone || '').replace(/\D/g, '');
  if (phone.length < 9) fail('Numéro trop court.', 400);
  const profil = profilOf(src.profil);
  const fiche = await createAppelFiche(db, entrepriseId, {
    telephone: phone,
    prenom: src.prenom,
    nom: src.nom,
    email: src.email,
    raisonSociale: src.raisonSociale,
    profil: profil
  });
  const contact = (fiche.contacts || [])[0] || {};
  const detail = text(src.detail, 2000);
  const projectId = text(src.projectId, 80);
  const reference = text(src.reference, 80);
  let envoi = null;
  if (detail) {
    const liens = reference
      ? [{ kind: 'dochub', numero: reference, cote: audienceOf(profil) }]
      : [];
    envoi = await recordEnvoi(db, entrepriseId, {
      kind: 'sms',
      titre: 'Coordonnées',
      detail: detail,
      canal: 'sms',
      ficheId: fiche.id,
      contactId: contact.contactId || '',
      contactNom: contactNom(contact),
      clientNom: fiche.raisonSociale || '',
      projectId: projectId,
      liens: liens,
      source: 'relation'
    });
  }
  return { fiche: fiche, envoi: envoi, profil: profil };
}

async function envoyerDossier(db, entrepriseId, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const projects = await readRows(db, 'doc_hub_projects');
  const wantedId = text(src.projectId, 80);
  const wantedRef = text(src.reference, 80).toUpperCase();
  const project = projects.find(function (row) {
    const id = String(row._id || row.id || '');
    const reference = text(row.reference, 80).toUpperCase();
    const title = text(row.title, 180).toUpperCase();
    return (wantedId && id === wantedId) || (wantedRef && (reference === wantedRef || title === wantedRef));
  });
  if (!project) fail('Choisissez un dossier DocHub.', 400);
  const opened = await openVisiteur(db, entrepriseId, src);
  const projectId = String(project._id || project.id || '');
  const reference = text(project.reference, 80) || text(project.title, 180);
  const audience = audienceOf(opened.profil);
  const contact = (opened.fiche.contacts || [])[0] || {};
  const envoi = await recordEnvoi(db, entrepriseId, {
    kind: 'dossier',
    titre: 'Dossier ' + (project.title || reference),
    detail: 'Dossier ' + audience + ' à envoyer.',
    canal: 'dochub',
    ficheId: opened.fiche.id,
    contactId: contact.contactId || '',
    contactNom: contactNom(contact),
    clientNom: opened.fiche.raisonSociale || '',
    projectId: projectId,
    liens: [{ kind: 'dochub', numero: reference, cote: audience }],
    source: 'relation'
  });
  let pieces = [];
  try {
    const config = require('../../../doc-hub/backend/config.json');
    const documents = await readRows(db, 'doc_hub_documents');
    const chain = assembleChaine(reference, {
      projects: [project],
      documents: documents,
      slotAudiences: config.slotAudiences || {},
      audiences: config.audiences || [],
      envois: [{ envoiId: envoi.id, kind: 'dossier', liens: envoi.liens, projectId: projectId }]
    });
    const group = (chain.dochub.audiences || []).find(function (item) { return item.code === audience; });
    pieces = group ? group.pieces : [];
  } catch (error) {
    pieces = [];
  }
  const count = pieces.length;
  return {
    fiche: opened.fiche,
    envoi: envoi,
    profil: opened.profil,
    audience: audience,
    project: { id: projectId, title: project.title || '', reference: text(project.reference, 80) },
    pieces: pieces,
    message: count
      ? 'Dossier associé. ' + count + ' pièce' + (count > 1 ? 's' : '') + ' pour ' + audience + '. L\'envoi des fichiers se fait dans DocHub.'
      : 'Dossier associé. Aucune pièce « ' + audience + ' » pour l\'instant : DocHub les classera.'
  };
}

module.exports = { openVisiteur, envoyerDossier };
