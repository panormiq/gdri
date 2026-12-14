/**
 * FICHIER : modules/prospect/backend/controllers/ficheController.js
 * RÔLE : Fiches prospect client ou fournisseur, publication GDERPI et contacts.
 */

const { createFiches, listFiches, publishFiche, setFicheRole, addFicheContact } = require('../services/ficheStore');
const { listEnvois, createRelationItem } = require('../services/relationEnvoi');
const { searchSuivi } = require('../services/suiviProjet');
const { importCalls, listCalls, removeCall, attachCall, shareMessage, noteCall, markComputer, setCallState, proposeCall, nextProposal, consumeProposal } = require('../services/appelSync');
const { recordFicheSuivi } = require('../services/ficheSuivi');
const { setSuiviEtat, setCourrierEtat } = require('../services/contactEtat');
const { sendClientCourrier, sendOfferCampaign } = require('../services/clientMail');
const { listCampaignRecipients, enrichListedFiches } = require('../services/campaignRecipients');
const { relationParties, mergeRelationList } = require('../services/directoryFiches');
const { previewProspectMail, sendProspectMail, listMailTemplates } = require('../services/prospectMailer');
const { attachPastilles, setEtiquette, listDevisChoices, readSentMails } = require('../services/etiquettes');

function fail(res, error, fallback) {
  res.status(error.status || 500).json({
    success: false,
    message: error.message || fallback
  });
}

async function list(req, res) {
  try {
    const listed = await listFiches(req.entrepriseDb, req.entrepriseId, req.query && req.query.limit);
    const parties = await relationParties(req.entrepriseDb, req.entrepriseId);
    const data = await enrichListedFiches(
      req.entrepriseDb,
      req.entrepriseId,
      mergeRelationList(listed, parties)
    );
    const mails = await readSentMails(req.entrepriseId);
    const ready = await attachPastilles(req.entrepriseDb, req.entrepriseId, data, mails);
    res.json({ success: true, data: ready });
  } catch (error) {
    fail(res, error, 'Fiches indisponibles.');
  }
}

async function create(req, res) {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const outcome = await createFiches(req.entrepriseDb, req.entrepriseId, body.entreprises);
    if (outcome.error) {
      return res.status(400).json({ success: false, message: outcome.error });
    }
    res.json({ success: true, data: outcome.value });
  } catch (error) {
    fail(res, error, 'Enregistrement impossible.');
  }
}

async function publish(req, res) {
  try {
    const data = await publishFiche(req.entrepriseDb, req.entrepriseId, req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Publication GDERPI impossible.');
  }
}

async function setRole(req, res) {
  try {
    const data = await setFicheRole(
      req.entrepriseDb,
      req.entrepriseId,
      req.params.id,
      req.body && req.body.role
    );
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Le type de fiche n\'a pas été enregistré.');
  }
}

async function etiquette(req, res) {
  try {
    const data = await setEtiquette(req.entrepriseDb, req.entrepriseId, req.params.id, req.body);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Étiquette non enregistrée.');
  }
}

async function addContact(req, res) {
  try {
    const data = await addFicheContact(
      req.entrepriseDb,
      req.entrepriseId,
      req.params.id,
      req.body,
      req.user && req.user.user_id
    );
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Contact non ajouté.');
  }
}

async function suivi(req, res) {
  try {
    const outcome = await recordFicheSuivi(
      req.entrepriseDb,
      req.entrepriseId,
      req.params.id,
      req.body,
      req.user,
      req
    );
    res.json({ success: true, data: outcome.fiche, message: outcome.message });
  } catch (error) {
    fail(res, error, 'Suivi non enregistré.');
  }
}

async function etatSuivi(req, res) {
  try {
    const data = await setSuiviEtat(req.entrepriseDb, req.entrepriseId, req.params.id, req.params.suiviId, req.body);
    res.json({ success: true, data: data });
  } catch (error) {
    fail(res, error, 'État non enregistré.');
  }
}

async function etatCourrier(req, res) {
  try {
    const data = await setCourrierEtat(req.entrepriseDb, req.entrepriseId, req.params.id, req.body);
    res.json({ success: true, data: data });
  } catch (error) {
    fail(res, error, 'État non enregistré.');
  }
}

async function etatAppel(req, res) {
  try {
    const data = await setCallState(req.entrepriseDb, req.entrepriseId, req.params.id, req.body);
    res.json({ success: true, data: data });
  } catch (error) {
    fail(res, error, 'État non enregistré.');
  }
}

async function courrier(req, res) {
  try {
    const outcome = await sendClientCourrier(
      req.entrepriseDb,
      req.entrepriseId,
      req.params.id,
      req.body,
      req.user
    );
    res.json({ success: true, data: outcome.fiche, message: outcome.message });
  } catch (error) {
    fail(res, error, 'Envoi impossible.');
  }
}

async function devisChoices(req, res) {
  try {
    const data = await listDevisChoices(req.entrepriseDb, req.entrepriseId);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Devis indisponibles.');
  }
}

async function modeles(req, res) {
  try {
    const data = await listMailTemplates(req.entrepriseDb, req.entrepriseId);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Modèles indisponibles.');
  }
}

async function modele(req, res) {
  try {
    const data = await previewProspectMail(req.entrepriseDb, req.entrepriseId, req.user);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Modèle indisponible.');
  }
}

async function envoyerModele(req, res) {
  try {
    const to = req.user && req.user.email;
    if (!to) {
      return res.status(400).json({ success: false, message: 'Votre compte n\'a pas d\'adresse e-mail.' });
    }
    const data = await sendProspectMail(req.entrepriseDb, req.entrepriseId, req.user, to, {});
    res.json({ success: true, data, message: 'Modèle envoyé à ' + data.to + '.' });
  } catch (error) {
    fail(res, error, 'Envoi du modèle impossible.');
  }
}

async function destinataires(req, res) {
  try {
    const data = await listCampaignRecipients(req.entrepriseDb, req.entrepriseId);
    res.json({ success: true, data: data });
  } catch (error) {
    fail(res, error, 'Contacts indisponibles.');
  }
}

async function campagne(req, res) {
  try {
    const data = await sendOfferCampaign(req.entrepriseDb, req.entrepriseId, req.user, req.body);
    res.json({ success: true, data: data, message: data.message });
  } catch (error) {
    fail(res, error, 'Campagne non envoyée.');
  }
}

async function creerEnvoi(req, res) {
  try {
    const data = await createRelationItem(req.entrepriseDb, req.entrepriseId, req.body);
    const message = data.kind === 'note' ? 'Note enregistrée.' : 'Offre créée.';
    res.json({ success: true, data: data, message: message });
  } catch (error) {
    fail(res, error, 'Enregistrement impossible.');
  }
}

async function envois(req, res) {
  try {
    const data = await listEnvois(req.entrepriseDb, req.entrepriseId, req.query);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Journal indisponible.');
  }
}

async function proposerAppel(req, res) {
  try {
    const data = await proposeCall(req.entrepriseDb, req.entrepriseId, req.user, req.body);
    res.json({ success: true, data: data, message: 'Appel proposé sur le téléphone.' });
  } catch (error) {
    fail(res, error, 'Appel non proposé.');
  }
}

async function appelEnAttente(req, res) {
  try {
    const data = await nextProposal(req.entrepriseDb, req.entrepriseId, req.user);
    res.json({ success: true, data: data });
  } catch (error) {
    fail(res, error, 'Aucun appel en attente.');
  }
}

async function consommerAppel(req, res) {
  try {
    const data = await consumeProposal(req.entrepriseDb, req.entrepriseId, req.params.id);
    res.json({ success: true, data: data });
  } catch (error) {
    fail(res, error, 'Appel non clos.');
  }
}

async function appels(req, res) {
  try {
    const data = await listCalls(req.entrepriseDb, req.entrepriseId);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Appels indisponibles.');
  }
}

async function supprimerAppel(req, res) {
  try {
    const data = await removeCall(req.entrepriseDb, req.entrepriseId, req.params.id);
    res.json({ success: true, data, message: 'Appel supprimé.' });
  } catch (error) {
    fail(res, error, 'Suppression impossible.');
  }
}

async function importerAppels(req, res) {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const data = await importCalls(
      req.entrepriseDb,
      req.entrepriseId,
      req.user && req.user.user_id,
      body.appels || body.calls
    );
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Import des appels impossible.');
  }
}

async function associerAppel(req, res) {
  try {
    const data = await attachCall(req.entrepriseDb, req.entrepriseId, req.params.id, req.body);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Association impossible.');
  }
}

async function ordinateurAppel(req, res) {
  try {
    const data = await markComputer(req.entrepriseDb, req.entrepriseId, req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Marquage impossible.');
  }
}

async function noterAppel(req, res) {
  try {
    const data = await noteCall(
      req.entrepriseDb,
      req.entrepriseId,
      req.params.id,
      req.body && (req.body.resume || req.body.texte)
    );
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Note impossible.');
  }
}

async function suiviProjet(req, res) {
  try {
    const data = await searchSuivi(req.entrepriseDb, req.entrepriseId, req.query);
    res.json({ success: true, data: data });
  } catch (error) {
    fail(res, error, 'Suivi indisponible.');
  }
}

async function partage(req, res) {
  try {
    const data = await shareMessage(req.entrepriseDb, req.entrepriseId, req.body);
    res.json({ success: true, data });
  } catch (error) {
    fail(res, error, 'Partage impossible.');
  }
}

module.exports = {
  list, create, publish, setRole, etiquette, addContact, suivi, courrier, envois, creerEnvoi, destinataires, campagne,
  appels, proposerAppel, appelEnAttente, consommerAppel, importerAppels, supprimerAppel, associerAppel, noterAppel, ordinateurAppel, etatAppel, etatSuivi, etatCourrier, suiviProjet, partage,
  devisChoices, modeles, modele, envoyerModele
};
