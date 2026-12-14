/**
 * FICHIER : modules/prospect/backend/services/ficheFromEntreprise.js
 * RÔLE : Transforme une entreprise Sirene en fiche prospect client ou fournisseur.
 */

const crypto = require('crypto');

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function digits(value, max) {
  return text(value, max).replace(/\D/g, '').slice(0, max);
}

function contactsFromPersonnes(personnes) {
  const list = Array.isArray(personnes) ? personnes : [];
  return list.slice(0, 5).map((person, index) => ({
    prenom: text(person && person.prenom, 80),
    nom: text(person && person.nom, 120),
    fonction: text(person && person.fonction, 120),
    service: 'Direction',
    email: '',
    telephone: '',
    contactId: crypto.randomUUID(),
    principal: index === 0
  })).filter((person) => person.nom || person.prenom);
}

function ficheRole(role) {
  return role === 'fournisseur' || role === 'client' ? role : '';
}

function ficheFromEntreprise(row, role) {
  const src = row && typeof row === 'object' ? row : {};
  const raisonSociale = text(src.nom || src.raisonSociale, 180);
  const siret = digits(src.siret, 14);
  const siren = digits(src.siren, 9) || siret.slice(0, 9);
  if (!raisonSociale) return { error: 'Entreprise sans nom.' };
  if (siren.length !== 9) return { error: 'SIREN manquant pour ' + raisonSociale + '.' };

  return {
    value: {
      role: ficheRole(role),
      siren,
      siret,
      raisonSociale,
      enseigne: text(src.enseigne, 180),
      adresse: text(src.adresse, 240),
      codePostal: text(src.code_postal || src.codePostal, 12),
      ville: text(src.ville, 80),
      activite: text(src.activite, 180),
      activiteCode: text(src.activite_code || src.activiteCode, 12),
      effectif: text(src.effectif, 80),
      etat: src.etat === 'cesse' ? 'cesse' : 'actif',
      ficheUrl: text(src.fiche_url || src.ficheUrl, 240),
      prospectionCommerciale: src.prospection_commerciale !== false && src.prospectionCommerciale !== false,
      contacts: contactsFromPersonnes(src.personnes || src.contacts)
    }
  };
}

const SERVICES = {
  dirigeant: 'Direction',
  rh: 'RH',
  acheteur: 'Achats',
  autre: 'Autre'
};

function extraContact(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const key = text(src.service, 40).toLowerCase();
  const contact = {
    prenom: text(src.prenom, 80),
    nom: text(src.nom, 120),
    fonction: text(src.fonction, 120),
    service: SERVICES[key] || text(src.service, 40),
    email: text(src.email, 160),
    telephone: text(src.telephone, 30),
    principal: false
  };
  if (!contact.nom && !contact.prenom && !contact.email && !contact.telephone) {
    return { error: 'Indiquez au moins un nom, un e-mail ou un téléphone.' };
  }
  if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
    return { error: 'E-mail invalide.' };
  }
  return { value: contact };
}

function toTierPayload(fiche) {
  const notes = ['Importé depuis Prospect.'];
  if (fiche.siren) notes.push('SIREN ' + fiche.siren + '.');
  if (fiche.activite) notes.push(fiche.activite + '.');
  if (fiche.ficheUrl) notes.push(fiche.ficheUrl);
  if (fiche.prospectionCommerciale === false) {
    notes.push('Opposition à la prospection commerciale dans le registre officiel.');
  }
  return {
    type: 'entreprise',
    raisonSociale: fiche.raisonSociale,
    siret: fiche.siret,
    adresse: fiche.adresse,
    codePostal: fiche.codePostal,
    ville: fiche.ville,
    pays: 'France',
    notes: notes.join(' '),
    contacts: Array.isArray(fiche.contacts) ? fiche.contacts : []
  };
}

module.exports = { ficheFromEntreprise, extraContact, toTierPayload };
