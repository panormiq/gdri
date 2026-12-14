/**
 * FICHIER : modules/affaire/backend/metier.js
 * RÔLE : Métier agent immobilier — pièces, publics, lecture d'un texto.
 *        Pur : aucun accès base. Un autre métier sera un fichier à côté.
 */

const METIER = 'agent-immo';

const PUBLICS = [
  { code: 'technique', label: 'Dossier technique' },
  { code: 'acheteur', label: 'Client classique' },
  { code: 'investisseur', label: 'Investisseur' },
  { code: 'notaire', label: 'Notaire' },
  { code: 'visiteur', label: 'Visiteur' }
];

const MIME_DOC = ['application/pdf', 'image/jpeg', 'image/png'];
const MIME_IMG = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const TOUS = ['maison', 'appartement', 'terrain'];

const PIECES = [
  {
    code: 'photos',
    label: 'Photos',
    multiple: true,
    photo: true,
    biens: TOUS,
    publics: ['technique', 'acheteur', 'investisseur'],
    mime: MIME_IMG,
    subtypes: [
      { code: 'photos-dossier', label: 'Sélection par dossier', multiple: true, filtres: [] },
      { code: 'photos-annonce', label: 'Pour l\'annonce', multiple: true, filtres: [] },
      { code: 'photos-principale', label: 'Principale', multiple: false, filtres: [] }
    ]
  },
  { code: 'dpe', label: 'DPE', multiple: false, biens: ['maison', 'appartement'], publics: ['technique', 'acheteur', 'investisseur'], mime: MIME_DOC },
  { code: 'plans', label: 'Plans', multiple: true, biens: ['maison', 'appartement'], publics: ['technique'], mime: MIME_DOC },
  { code: 'acte', label: 'Acte de propriété', multiple: false, biens: TOUS, publics: ['technique', 'notaire'], mime: MIME_DOC },
  { code: 'identite-mandant', label: "Pièce d'identité du mandant", multiple: false, biens: TOUS, publics: ['technique'], mime: MIME_DOC },
  { code: 'eaux-usees', label: 'Eaux usées', multiple: false, biens: ['maison', 'terrain'], publics: ['technique'], mime: MIME_DOC },
  { code: 'copropriete', label: 'Règlement de copropriété', multiple: false, biens: ['appartement'], publics: ['technique', 'acheteur', 'notaire'], mime: MIME_DOC },
  { code: 'charges', label: 'Charges de copropriété', multiple: false, biens: ['appartement'], publics: ['technique', 'acheteur', 'investisseur'], mime: MIME_DOC },
  { code: 'cadastre', label: 'Plan cadastral', multiple: false, biens: ['terrain'], publics: ['technique', 'acheteur', 'notaire'], mime: MIME_DOC },
  { code: 'urbanisme', label: "Certificat d'urbanisme", multiple: false, biens: ['terrain'], publics: ['technique', 'acheteur', 'notaire'], mime: MIME_DOC },
  { code: 'bon-visite', label: 'Bon de visite', multiple: false, sur: 'personne', biens: TOUS, publics: ['technique', 'visiteur'], mime: MIME_DOC },
  { code: 'identite-visiteur', label: "Pièce d'identité du visiteur", multiple: false, sur: 'personne', biens: TOUS, publics: ['technique', 'visiteur'], mime: MIME_DOC }
];

const PROFILS = [
  { code: 'visiteur', label: 'Visiteur' },
  { code: 'acheteur', label: 'Client classique' },
  { code: 'investisseur', label: 'Investisseur' },
  { code: 'notaire', label: 'Notaire' }
];

const BIENS = [
  { code: 'maison', label: 'Maison' },
  { code: 'appartement', label: 'Appartement' },
  { code: 'terrain', label: 'Terrain' }
];

function catalog() {
  return {
    code: METIER,
    label: 'Agent immobilier',
    publics: PUBLICS,
    pieces: PIECES,
    profils: PROFILS,
    biens: BIENS
  };
}

function pieceKind(code) {
  return PIECES.find(function (item) { return item.code === code; }) || null;
}

function bienOf(code) {
  return BIENS.find(function (item) { return item.code === code; }) || null;
}

function piecesForBien(bien) {
  const code = bienOf(bien) ? bien : 'maison';
  return PIECES.filter(function (item) {
    return !item.biens || item.biens.indexOf(code) >= 0;
  });
}

function profilOf(code) {
  return PROFILS.find(function (item) { return item.code === code; }) || null;
}

function publicOf(code) {
  return PUBLICS.find(function (item) { return item.code === code; }) || null;
}

/**
 * Coupe envoyée. Un visiteur reçoit la présentation acheteur.
 * Son bon de visite et sa pièce d'identité restent sur sa fiche.
 */
function envoiPublic(profil) {
  if (profil === 'investisseur') return 'investisseur';
  if (profil === 'notaire') return 'notaire';
  if (profil === 'acheteur' || profil === 'visiteur') return 'acheteur';
  return '';
}

function piecesForPublic(pieces, publicCode) {
  return (pieces || []).filter(function (piece) {
    return (piece.publics || []).indexOf(publicCode) >= 0;
  });
}

function phoneDigits(value) {
  return String(value == null ? '' : value).replace(/\D/g, '');
}

function isNameWord(word) {
  return /^[\p{Lu}][\p{L}'-]{1,39}$/u.test(word);
}

function splitName(phrase) {
  const parts = String(phrase || '').split(/\s+/).filter(Boolean);
  return { prenom: parts[0] || '', nom: parts.slice(1).join(' ') };
}

/**
 * Lit un texto libre : email, « je m'appelle … », ou un nom en tête.
 * Le numéro arrive à part (l'appel).
 */
function parseSms(texte) {
  const raw = String(texte == null ? '' : texte).trim();
  const flat = raw.replace(/\s+/g, ' ').trim();
  const emailMatch = flat.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const email = emailMatch ? emailMatch[0] : '';
  let body = email ? flat.replace(email, ' ') : flat;
  body = body.replace(/\d[\d .\-]{6,}/g, ' ').replace(/[,;|/]+/g, ' ').replace(/\s+/g, ' ').trim();

  let prenom = '';
  let nom = '';
  let message = body;
  const called = body.match(/je m['’]appelle\s+([\p{L}'-]+(?:\s+[\p{L}'-]+){0,2})/iu);
  if (called) {
    const name = splitName(called[1]);
    prenom = name.prenom;
    nom = name.nom;
    message = body.replace(called[0], ' ').replace(/\s+/g, ' ').trim();
  } else {
    const words = body.split(' ').filter(Boolean);
    const nameWords = [];
    for (let i = 0; i < words.length && nameWords.length < 3; i += 1) {
      if (!isNameWord(words[i])) break;
      nameWords.push(words[i]);
    }
    const named = nameWords.length >= 2 && (nameWords.length === words.length || words.length > nameWords.length);
    if (named) {
      prenom = nameWords[0];
      nom = nameWords.slice(1).join(' ');
      message = words.slice(nameWords.length).join(' ');
    }
  }

  return { prenom: prenom, nom: nom, email: email, message: message, texte: raw };
}

module.exports = {
  METIER,
  catalog,
  pieceKind,
  bienOf,
  piecesForBien,
  profilOf,
  publicOf,
  envoiPublic,
  piecesForPublic,
  phoneDigits,
  parseSms
};
