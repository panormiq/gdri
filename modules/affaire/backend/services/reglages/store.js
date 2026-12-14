/**
 * FICHIER : modules/affaire/backend/services/reglages/store.js
 * RÔLE : Types de bien, types de dossier et types de pièce de l'entreprise.
 *        Sans enregistrement, ce sont ceux du métier agent immobilier.
 */

const { catalog } = require('../../metier');
const { text, fail } = require('../input');
const { actionOf, defaultEtapes, normalizeEtapes, obligatoireParDefaut } = require('../dossiers/etapesBien');

const DOC_ID = 'agent-immo';
const FONCTIONS = [
  'Propriétaire',
  'Client',
  'Vendeur',
  'Notaire',
  'Service des eaux',
  'Mairie',
  'Diagnostiqueur',
  'Auditeur'
];
const IMAGE = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const DOC = ['application/pdf', 'image/jpeg', 'image/png'];

function slug(label, used) {
  const base = text(label, 80)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'type';
  let code = base;
  let n = 2;
  while (used[code]) {
    code = (base + '-' + n).slice(0, 40);
    n += 1;
  }
  used[code] = true;
  return code;
}

function keepCode(code, used) {
  const clean = text(code, 40);
  if (!/^[a-z0-9-]{2,40}$/.test(clean) || used[clean]) return '';
  used[clean] = true;
  return clean;
}

function clonePiece(item) {
  const row = {
    code: item.code,
    label: item.label,
    multiple: item.multiple === true,
    photo: item.photo === true,
    biens: (item.biens || []).slice(),
    publics: (item.publics || []).slice(),
    mime: (item.mime || []).slice()
  };
  if (item.sur) row.sur = item.sur;
  row.action = actionOf(item.code, item.action);
  row.subtypes = normalizeSubtypes(item.subtypes);
  return row;
}

function normalizeSubtypes(raw) {
  const used = {};
  const rows = [];
  (Array.isArray(raw) ? raw : []).forEach(function (item) {
    const label = text(item && item.label, 80);
    if (!label) return;
    const key = label.toLocaleLowerCase('fr');
    if (rows.some(function (row) { return row.label.toLocaleLowerCase('fr') === key; })) return;
    const code = keepCode(item && item.code, used) || slug(label, used);
    rows.push({
      code: code,
      label: label,
      multiple: code === 'photos-principale' ? false : item.multiple !== false,
      filtres: normalizeFiltres(item.filtres)
    });
  });
  return rows;
}

function isLoosePhoto(item) {
  if (!item || item.code === 'photos') return false;
  if (item.photo === true) return true;
  return /^photos-/.test(item.code || '');
}

function foldLoosePhotos(pieces) {
  const loose = [];
  const kept = [];
  (pieces || []).forEach(function (item) {
    if (isLoosePhoto(item)) loose.push(item);
    else kept.push(item);
  });
  if (!loose.length) return pieces || [];
  let parent = kept.find(function (item) { return item.code === 'photos'; });
  if (!parent) {
    const sample = loose[0];
    parent = {
      code: 'photos',
      label: 'Photos',
      multiple: true,
      photo: true,
      biens: (sample.biens || []).slice(),
      publics: (sample.publics || []).slice(),
      mime: (sample.mime || IMAGE).slice(),
      subtypes: []
    };
    kept.unshift(parent);
  }
  if (!parent.subtypes) parent.subtypes = [];
  loose.forEach(function (item) {
    const subs = item.subtypes && item.subtypes.length
      ? item.subtypes
      : [{ code: item.code, label: item.label, multiple: item.multiple !== false, filtres: item.filtres || [] }];
    subs.forEach(function (sub) {
      if (parent.subtypes.some(function (row) { return row.code && row.code === sub.code; })) return;
      parent.subtypes.push({
        code: sub.code || '',
        label: sub.label,
        multiple: sub.code === 'photos-principale' ? false : sub.multiple !== false,
        filtres: normalizeFiltres(sub.filtres)
      });
    });
  });
  parent.photo = true;
  return kept;
}

function normalizeFiltres(raw) {
  const used = {};
  const rows = [];
  (Array.isArray(raw) ? raw : []).forEach(function (item) {
    const label = text(item && item.label, 80);
    if (!label) return;
    const key = label.toLocaleLowerCase('fr');
    if (rows.some(function (row) { return row.label.toLocaleLowerCase('fr') === key; })) return;
    rows.push({ code: keepCode(item && item.code, used) || slug(label, used), label: label });
  });
  return rows;
}

function defaultParties(bienCode) {
  if (bienCode === 'appartement') {
    return [
      { code: 'bien', label: 'Le bien' },
      { code: 'parties-communes', label: 'Parties communes' }
    ];
  }
  return [{ code: 'bien', label: 'Le bien' }];
}

function normalizeParties(raw, bienCode) {
  return defaultParties(bienCode);
}

function parPartieOf(code, raw) {
  if (raw === false) return false;
  if (raw === true) return true;
  return code === 'dpe';
}

function documentsForBien(bienCode, pieces) {
  return (pieces || []).filter(function (item) {
    return (item.biens || []).indexOf(bienCode) >= 0;
  }).map(function (item) {
    return { code: item.code, obligatoire: obligatoireParDefaut(item.code), parPartie: parPartieOf(item.code, null) };
  });
}

function knownDocumentCodes(pieces) {
  const known = {};
  (pieces || []).forEach(function (item) {
    known[item.code] = true;
    (item.subtypes || []).forEach(function (sub) { if (sub && sub.code) known[sub.code] = true; });
  });
  return known;
}

function normalizeBienDocuments(raw, pieces) {
  const known = knownDocumentCodes(pieces);
  const rows = [];
  (Array.isArray(raw) ? raw : []).forEach(function (item) {
    const code = text(item && item.code, 40);
    if (!known[code] || rows.some(function (row) { return row.code === code; })) return;
    rows.push({ code: code, obligatoire: item.obligatoire === true, parPartie: parPartieOf(code, item && item.parPartie) });
  });
  return rows;
}

function applyBienDocuments(pieces, biens) {
  pieces.forEach(function (piece) {
    piece.biens = biens.filter(function (bien) {
      return (bien.documents || []).some(function (doc) {
        if (doc.code === piece.code) return true;
        return (piece.subtypes || []).some(function (sub) { return sub.code === doc.code; });
      });
    }).map(function (bien) { return bien.code; });
  });
}

function defaults() {
  const base = catalog();
  const pieces = base.pieces.map(clonePiece);
  return {
    biens: base.biens.map(function (item) {
      return {
        code: item.code,
        label: item.label,
        parties: defaultParties(item.code),
        documents: documentsForBien(item.code, pieces)
      };
    }),
    pieces: pieces,
    fonctions: FONCTIONS.map(function (label) { return { code: slug(label, {}), label: label }; }),
    publics: base.publics.map(function (item) { return { code: item.code, label: item.label }; }),
    etapes: defaultEtapes(pieces.map(clonePiece))
  };
}

function normalizeNamed(raw, fallback, emptyMessage) {
  const used = {};
  const rows = [];
  (Array.isArray(raw) ? raw : fallback).forEach(function (item) {
    const label = text(item && item.label, 80);
    if (!label) return;
    const key = label.toLocaleLowerCase('fr');
    if (rows.some(function (row) { return row.label.toLocaleLowerCase('fr') === key; })) return;
    const code = keepCode(item && item.code, used) || slug(label, used);
    rows.push({ code: code, label: label });
  });
  if (!rows.length) fail(emptyMessage);
  return rows;
}

function mimeFor(previous, isPhoto) {
  if (previous.sur) return previous.mime.slice();
  if (isPhoto) return IMAGE.slice();
  if (previous.mime && previous.mime.indexOf('application/pdf') >= 0) return previous.mime.slice();
  return DOC.slice();
}

function publicsFor(previous, isPhoto) {
  if (previous.publics && previous.publics.length) return previous.publics.slice();
  if (isPhoto) return ['technique', 'acheteur', 'investisseur'];
  return ['technique'];
}

function normalize(raw) {
  const base = defaults();
  const src = raw && typeof raw === 'object' ? raw : {};
  const bienUsed = {};
  const biens = [];
  (Array.isArray(src.biens) ? src.biens : []).forEach(function (item) {
    const label = text(item && item.label, 80);
    if (!label) return;
    const code = keepCode(item && item.code, bienUsed) || slug(label, bienUsed);
    biens.push({
      code: code,
      label: label,
      parties: Array.isArray(item && item.parties) ? item.parties : null,
      documents: Array.isArray(item && item.documents) ? item.documents : null
    });
  });
  if (!biens.length) fail('Gardez au moins un type de bien.');
  const known = biens.map(function (item) { return item.code; });

  const pieceUsed = {};
  const pieces = [];
  (Array.isArray(src.pieces) ? src.pieces : []).forEach(function (item) {
    const label = text(item && item.label, 120);
    if (!label) return;
    const code = keepCode(item && item.code, pieceUsed) || slug(label, pieceUsed);
    const previous = base.pieces.find(function (row) { return row.code === code; }) || {};
    const isPhoto = previous.sur ? false : item && item.photo === true;
    const asked = Array.isArray(item && item.biens) ? item.biens : (previous.biens || known);
    const linked = asked.map(function (value) { return text(value, 40); }).filter(function (value) {
      return known.indexOf(value) >= 0;
    });
    const row = {
      code: code,
      label: label,
      multiple: code === 'photos-principale' ? false : (previous.code ? previous.multiple === true : isPhoto),
      photo: previous.sur ? false : isPhoto,
      biens: linked.length ? linked : known.slice(),
      publics: publicsFor(previous, isPhoto),
      mime: mimeFor(previous, isPhoto)
    };
    if (previous.sur) row.sur = previous.sur;
    row.action = actionOf(code, item && item.action);
    row.subtypes = normalizeSubtypes(item.subtypes || previous.subtypes);
    pieces.push(row);
  });

  base.pieces.filter(function (item) { return item.sur; }).forEach(function (item) {
    if (pieceUsed[item.code]) return;
    pieces.push(clonePiece(item));
  });
  if (!pieces.length) fail('Gardez au moins un type de pièce.');
  const fonctions = normalizeNamed(src.fonctions, base.fonctions, 'Gardez au moins une fonction.');
  const publics = normalizePublics(src.publics, base.publics, pieces);
  const drive = Array.isArray(src.publics) && src.publics.some(function (item) {
    return item && Array.isArray(item.documents);
  });
  if (drive) applyDocuments(pieces, publics);
  const folded = foldLoosePhotos(pieces);
  biens.forEach(function (bien) {
    bien.parties = normalizeParties(bien.parties, bien.code);
    bien.documents = Array.isArray(bien.documents)
      ? normalizeBienDocuments(bien.documents, folded)
      : documentsForBien(bien.code, folded);
  });
  applyBienDocuments(folded, biens);
  return {
    biens: biens,
    pieces: folded,
    fonctions: fonctions,
    publics: publics,
    etapes: normalizeEtapes(src.etapes, folded)
  };
}

function normalizeDocuments(raw, pieces) {
  const knownMap = knownDocumentCodes(pieces.filter(function (item) { return !item.sur; }));
  const known = Object.keys(knownMap);
  const rows = [];
  (Array.isArray(raw) ? raw : []).forEach(function (item) {
    const code = text(item && item.code, 40);
    if (known.indexOf(code) < 0 || rows.some(function (row) { return row.code === code; })) return;
    rows.push({ code: code, obligatoire: item.obligatoire === true });
  });
  return rows;
}

function documentsOf(publicCode, pieces) {
  return pieces.filter(function (item) {
    return !item.sur && (item.publics || []).indexOf(publicCode) >= 0;
  }).map(function (item) { return { code: item.code, obligatoire: false }; });
}

function normalizePublics(raw, fallback, pieces) {
  const used = {};
  const rows = [];
  (Array.isArray(raw) ? raw : fallback).forEach(function (item) {
    const label = text(item && item.label, 80);
    if (!label) return;
    const key = label.toLocaleLowerCase('fr');
    if (rows.some(function (row) { return row.label.toLocaleLowerCase('fr') === key; })) return;
    const code = keepCode(item && item.code, used) || slug(label, used);
    const documents = Array.isArray(item && item.documents)
      ? normalizeDocuments(item.documents, pieces)
      : documentsOf(code, pieces);
    rows.push({ code: code, label: label, documents: documents });
  });
  if (!rows.length) fail('Gardez au moins un type de dossier.');
  return rows;
}

function applyDocuments(pieces, publics) {
  pieces.forEach(function (piece) {
    if (piece.sur) return;
    piece.publics = publics.filter(function (item) {
      return (item.documents || []).some(function (doc) { return doc.code === piece.code; });
    }).map(function (item) { return item.code; });
  });
}

async function loadReglages(db) {
  const stored = await db.collection('affaire_reglages').findOne({ _id: DOC_ID });
  if (!stored || !Array.isArray(stored.biens) || !stored.biens.length) return defaults();
  const base = defaults();
  const pieces = foldLoosePhotos(stored.pieces || []).map(function (item) {
    const row = Object.assign({}, item);
    delete row.champ;
    if (!row.action) row.action = actionOf(row.code, '');
    if (Array.isArray(row.mime) && row.mime.length === 1 && row.mime[0] === 'image/*') row.mime = IMAGE.slice();
    else if (Array.isArray(row.mime) && row.mime.length === 1 && row.mime[0] === 'application/pdf') row.mime = DOC.slice();
    return row;
  });
  const biens = (stored.biens || []).map(function (item) {
    return {
      code: item.code,
      label: item.label,
      parties: normalizeParties(item.parties, item.code),
      documents: Array.isArray(item.documents)
        ? normalizeBienDocuments(item.documents, pieces)
        : documentsForBien(item.code, pieces)
    };
  });
  applyBienDocuments(pieces, biens);
  return {
    biens: biens,
    pieces: pieces,
    fonctions: Array.isArray(stored.fonctions) && stored.fonctions.length ? stored.fonctions : base.fonctions,
    publics: hydratePublics(
      Array.isArray(stored.publics) && stored.publics.length ? stored.publics : base.publics,
      pieces
    ),
    etapes: normalizeEtapes(stored.etapes, pieces.length ? pieces : base.pieces)
  };
}

async function saveReglages(db, raw) {
  const next = normalize(raw);
  await db.collection('affaire_reglages').updateOne(
    { _id: DOC_ID },
    { $set: { biens: next.biens, pieces: next.pieces, fonctions: next.fonctions, publics: next.publics, etapes: next.etapes, updatedAt: new Date() } },
    { upsert: true }
  );
  return next;
}

function pieceOf(live, code) {
  const pieces = live.pieces || [];
  const direct = pieces.find(function (item) { return item.code === code; });
  if (direct) return direct;
  let found = null;
  pieces.forEach(function (parent) {
    if (found) return;
    const sub = (parent.subtypes || []).find(function (item) { return item.code === code; });
    if (!sub) return;
    found = {
      code: sub.code,
      label: sub.label,
      multiple: sub.multiple === true,
      photo: parent.photo === true,
      biens: parent.biens || [],
      publics: parent.publics || [],
      mime: parent.mime || [],
      filtres: sub.filtres || []
    };
    if (parent.sur) found.sur = parent.sur;
  });
  return found;
}

function bienIn(live, code) {
  return (live.biens || []).find(function (item) { return item.code === code; }) || null;
}

function hydratePublics(publics, pieces) {
  return (publics || []).map(function (item) {
    return {
      code: item.code,
      label: item.label,
      documents: Array.isArray(item.documents) ? item.documents : documentsOf(item.code, pieces)
    };
  });
}

module.exports = { defaults, normalize, loadReglages, saveReglages, pieceOf, bienIn };
