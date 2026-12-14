/**
 * FICHIER : modules/affaire/backend/services/dossiers/etapesBien.js
 * RÔLE : Étapes de vente, documents requis selon le type de bien, action pour les obtenir.
 */

const ETAPES = [
  { code: 'prospect', label: 'Prospect' },
  { code: 'avis-valeur', label: 'Avis de valeur' },
  { code: 'mandat', label: 'Mandat' },
  { code: 'publication', label: 'Publication des annonces' },
  { code: 'visite', label: 'Visite client' },
  { code: 'offre', label: 'Offre / négociation' },
  { code: 'notaire', label: 'Signature chez le notaire' }
];

const ACTIONS = [
  { code: 'relance-vendeur', label: 'Relance vendeur' },
  { code: 'relance-client', label: 'Relance client' },
  { code: 'demande-devis', label: 'Demande de devis' }
];

const REGLES = {
  photos: { action: 'relance-vendeur', etapes: { 'avis-valeur': false, publication: true, visite: false } },
  dpe: { action: 'demande-devis', etapes: { publication: true } },
  plans: { action: 'relance-vendeur', etapes: { publication: false } },
  acte: { action: 'relance-vendeur', etapes: { mandat: true, notaire: true } },
  'identite-mandant': { action: 'relance-vendeur', etapes: { mandat: true } },
  'eaux-usees': { action: 'demande-devis', etapes: { publication: true } },
  copropriete: { action: 'relance-vendeur', etapes: { publication: true, notaire: true } },
  charges: { action: 'relance-vendeur', etapes: { publication: false } },
  cadastre: { action: 'relance-vendeur', etapes: { publication: true, notaire: true } },
  urbanisme: { action: 'relance-vendeur', etapes: { publication: true } },
  'bon-visite': { action: 'relance-client', etapes: { visite: true } },
  'identite-visiteur': { action: 'relance-client', etapes: { visite: true } }
};

function actionOf(code, raw) {
  const value = String(raw || '');
  if (ACTIONS.some(function (item) { return item.code === value; })) return value;
  const rule = REGLES[code];
  return rule ? rule.action : 'relance-vendeur';
}

function actionLabel(code) {
  const found = ACTIONS.find(function (item) { return item.code === code; });
  return found ? found.label : 'Relance vendeur';
}

function obligatoireParDefaut(code) {
  const rule = REGLES[code];
  if (!rule) return false;
  const flags = Object.keys(rule.etapes).map(function (key) { return rule.etapes[key]; });
  return flags.length > 0 && flags.every(function (value) { return value === true; });
}

function etapeUnique(rule) {
  if (!rule) return '';
  const order = ETAPES.map(function (item) { return item.code; });
  return order.find(function (code) {
    return Object.prototype.hasOwnProperty.call(rule.etapes, code);
  }) || '';
}

function defaultEtapes(pieces) {
  return ETAPES.map(function (etape) {
    const documents = [];
    (pieces || []).forEach(function (piece) {
      const rule = REGLES[piece.code];
      if (!rule || etapeUnique(rule) !== etape.code) return;
      documents.push({
        code: piece.code,
        obligatoire: rule.etapes[etape.code] === true
      });
    });
    return { code: etape.code, label: etape.label, documents: documents, actions: [] };
  });
}

function canauxOf(item, brut) {
  const order = ['mail', 'tel', 'sms'];
  const given = Array.isArray(item && item.canaux) ? item.canaux : [];
  const picked = given.filter(function (value) { return order.indexOf(value) >= 0; });
  if (picked.length) return order.filter(function (value) { return picked.indexOf(value) >= 0; });
  const envoi = item && item.envoi;
  if (envoi === 'les-deux') return ['mail', 'sms'];
  if (envoi === 'sms' || brut === 'sms') return ['sms'];
  if (envoi === 'appel' || envoi === 'telephone' || brut === 'telephone') return ['tel'];
  if (envoi === 'selection') return ['mail', 'tel', 'sms'];
  return ['mail'];
}

function envoiOf(canaux) {
  const mail = canaux.indexOf('mail') >= 0;
  const sms = canaux.indexOf('sms') >= 0;
  const tel = canaux.indexOf('tel') >= 0;
  if (tel && !mail && !sms) return 'appel';
  if (mail && sms) return 'les-deux';
  if (sms) return 'sms';
  return mail || !canaux.length ? 'mail' : '';
}

function dureeOf(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n <= 0) return 120;
  return Math.min(480, Math.max(15, n));
}

function clip(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function slugAction(label, used) {
  const base = clip(label, 80)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'action';
  let code = base;
  let n = 2;
  while (used[code]) {
    code = (base + '-' + n).slice(0, 40);
    n += 1;
  }
  used[code] = true;
  return code;
}

function roleOf(value) {
  const code = clip(value, 40);
  return /^[a-z0-9-]{2,40}$/.test(code) ? code : '';
}

function joursOf(value, canal) {
  const n = Math.round(Number(value));
  const fallback = canal === 'depot' ? 7 : 1;
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(365, n);
}

function issuesOf(item, used) {
  const rows = [];
  (Array.isArray(item && item.issues) ? item.issues : []).forEach(function (row) {
    const label = clip(typeof row === 'string' ? row : row && row.label, 80);
    if (!label) return;
    let code = clip(row && row.code, 40);
    if (!/^[a-z0-9-]{2,40}$/.test(code) || used[code]) code = slugAction(label, used);
    else used[code] = true;
    rows.push({ code: code, label: label });
  });
  return rows;
}

function normalizeActions(raw, documents, catalog) {
  const onStep = {};
  (documents || []).forEach(function (doc) { onStep[doc.code] = true; });
  const pieces = catalog || onStep;
  const kinds = ['rendez-vous', 'etape-suivante', 'depot', 'rappel', 'validation'];
  const used = {};
  const rows = [];
  (Array.isArray(raw) ? raw : []).forEach(function (item) {
    const titre = clip(item && (item.titre || item.label), 80);
    if (!titre) return;
    const brut = item && item.canal;
    const canal = kinds.indexOf(brut) >= 0 ? brut : 'echange';
    const message = canal === 'echange' || canal === 'rappel';
    const canaux = message ? canauxOf(item, brut).filter(function (value) {
      return canal === 'echange' || value !== 'tel';
    }) : [];
    const envoi = envoiOf(canaux);
    const envoyer = canal === 'depot' && !(item && item.envoyer === false);
    const associer = canal === 'rendez-vous' && item && item.associer === true;
    const rappel = canal === 'rendez-vous' && !(item && item.rappel === false);
    const duree = canal === 'rendez-vous' ? dureeOf(item && item.duree) : 0;
    const jours = canal === 'depot' || canal === 'rappel' ? joursOf(item && item.jours, canal) : 0;
    const apres = canal === 'depot' || canal === 'rappel' ? clip(item && item.apres, 40) : '';
    const apresEtape = canal === 'depot' || canal === 'rappel' ? clip(item && item.apresEtape, 40) : '';
    const destinataire = canal === 'rappel' ? roleOf(item && item.destinataire) : '';
    let code = clip(item && item.code, 40);
    if (!/^[a-z0-9-]{2,40}$/.test(code) || used[code]) code = slugAction(titre, used);
    else used[code] = true;
    const listed = Array.isArray(item && item.documents);
    const rawDocs = listed ? item.documents.map(function (value) { return clip(value, 40); }) : [];
    const specific = rawDocs.filter(function (value) { return value !== '*' && pieces[value]; });
    let docs;
    if (canal === 'depot') docs = specific.slice(0, 1);
    else if (canal === 'echange' && !specific.length && (!listed || rawDocs.indexOf('*') >= 0)) docs = ['*'];
    else docs = specific;
    const veutMail = (canal === 'echange' || canal === 'rappel') && canaux.indexOf('mail') >= 0 || envoyer;
    const veutSms = (canal === 'echange' || canal === 'rappel') && canaux.indexOf('sms') >= 0;
    rows.push({
      code: code,
      titre: titre,
      canal: canal,
      envoi: envoi,
      canaux: canaux,
      associer: associer,
      rappel: rappel,
      duree: duree,
      jours: jours,
      apres: apres,
      apresEtape: apresEtape,
      destinataire: destinataire,
      envoyer: envoyer,
      documents: docs,
      template: veutMail ? clip(item && item.template, 80) : '',
      templateSms: veutSms ? clip((item && item.templateSms) || (canaux.indexOf('mail') < 0 ? item && item.template : ''), 80) : '',
      issues: canal === 'validation' ? issuesOf(item, used) : []
    });
  });
  return rows;
}

function normalizeEtapes(raw, pieces) {
  const known = {};
  (pieces || []).forEach(function (piece) {
    known[piece.code] = true;
    (piece.subtypes || []).forEach(function (sub) { if (sub && sub.code) known[sub.code] = true; });
  });
  if (!Array.isArray(raw) || !raw.length) return defaultEtapes(pieces);
  const used = {};
  const seen = {};
  const rows = [];
  raw.forEach(function (item) {
    const canon = ETAPES.find(function (etape) { return etape.code === clip(item && item.code, 40); });
    let label = clip(item && item.label, 80) || (canon ? canon.label : '');
    if (!label) return;
    let code = clip(item && item.code, 40);
    if (!/^[a-z0-9-]{2,40}$/.test(code) || used[code]) code = slugAction(label, used);
    else used[code] = true;
    const documents = [];
    (Array.isArray(item && item.documents) ? item.documents : []).forEach(function (doc) {
      const docCode = String((doc && doc.code) || '').trim().slice(0, 40);
      if (!known[docCode] || documents.some(function (row) { return row.code === docCode; }) || seen[docCode]) return;
      seen[docCode] = true;
      documents.push({ code: docCode, obligatoire: doc.obligatoire === true });
    });
    rows.push({
      code: code,
      label: label,
      documents: documents,
      actions: normalizeActions(item && item.actions, documents, known)
    });
  });
  if (!rows.length) return defaultEtapes(pieces);
  const knownAction = {};
  rows.forEach(function (etape) {
    (etape.actions || []).forEach(function (action) {
      knownAction[etape.code + '/' + action.code] = true;
    });
  });
  rows.forEach(function (etape) {
    (etape.actions || []).forEach(function (action) {
      if (action.canal !== 'depot' && action.canal !== 'rappel') {
        action.apres = '';
        action.apresEtape = '';
        return;
      }
      const etapeCode = action.apresEtape || etape.code;
      const key = etapeCode + '/' + action.apres;
      const self = etape.code + '/' + action.code;
      if (!action.apres || !knownAction[key] || key === self) {
        action.apres = '';
        action.apresEtape = '';
        return;
      }
      action.apresEtape = etapeCode;
    });
  });
  return rows;
}

function libellePartie(label, partie) {
  if (!partie || !partie.code) return label;
  if (partie.code === 'bien') return label + ' du bien';
  if (partie.code === 'parties-communes') return label + ' des parties communes';
  return label + ' — ' + (partie.label || partie.code);
}

function present(uploaded, code, partie, pieces) {
  return (uploaded || []).some(function (item) {
    const kindOk = item.kind === code || (pieces || []).some(function (parent) {
      return parent.code === code && (parent.subtypes || []).some(function (sub) { return sub.code === item.kind; });
    });
    if (!kindOk) return false;
    if (!partie) return true;
    const got = item.partie || 'bien';
    return got === partie;
  });
}

function partiesDuBien(live, bien) {
  const row = (live.biens || []).find(function (item) { return item.code === bien; });
  const list = row && Array.isArray(row.parties) ? row.parties.filter(function (item) { return item && item.code; }) : [];
  return list.length ? list : [{ code: 'bien', label: 'Le bien' }];
}

function repeteParPartie(choisi, code) {
  if (choisi && choisi.parPartie === false) return false;
  if (choisi && choisi.parPartie === true) return true;
  return code === 'dpe';
}

function resolvePiece(pieces, code) {
  const direct = (pieces || []).find(function (item) { return item.code === code; });
  if (direct) return { piece: direct, subtype: null };
  let found = null;
  (pieces || []).forEach(function (parent) {
    if (found) return;
    const sub = (parent.subtypes || []).find(function (item) { return item.code === code; });
    if (sub) found = { piece: parent, subtype: sub };
  });
  return found;
}

function listeDuBien(live, bien) {
  const row = (live.biens || []).find(function (item) { return item.code === bien; });
  return row && Array.isArray(row.documents) ? row.documents : null;
}

function docsFor(live, etape, dossier, uploaded) {
  const src = live || {};
  const bien = dossier && dossier.bien;
  const liste = listeDuBien(src, bien);
  return ((etape && etape.documents) || []).map(function (doc) {
    const found = resolvePiece(src.pieces, doc.code);
    if (!found) return null;
    const piece = found.piece;
    const subtype = found.subtype;
    const choisi = liste ? liste.find(function (item) { return item.code === doc.code; }) : null;
    const parentChoisi = subtype && liste ? liste.find(function (item) { return item.code === piece.code; }) : null;
    if (liste && !choisi && !parentChoisi) return null;
    if (!liste && piece.biens && piece.biens.length && bien && piece.biens.indexOf(bien) < 0) return null;
    const action = actionOf(piece.code, piece.action);
    const label = subtype ? piece.label + ' — ' + (subtype.label || subtype.code) : piece.label;
    const base = {
      code: doc.code,
      partie: '',
      obligatoire: (choisi || parentChoisi) ? (choisi || parentChoisi).obligatoire === true : doc.obligatoire === true,
      action: action,
      actionLabel: actionLabel(action),
      sur: piece.sur || '',
      etape: etape.code,
      etapeLabel: etape.label
    };
    if (subtype || !repeteParPartie(choisi, piece.code)) {
      return [Object.assign({
        label: label,
        present: subtype
          ? (uploaded || []).some(function (item) { return item.kind === subtype.code; })
          : present(uploaded, piece.code, '', src.pieces)
      }, base)];
    }
    return partiesDuBien(src, bien).map(function (partie) {
      return Object.assign({}, base, {
        partie: partie.code,
        label: libellePartie(piece.label, partie),
        present: present(uploaded, piece.code, partie.code, src.pieces)
      });
    });
  }).reduce(function (rows, item) {
    return item ? rows.concat(item) : rows;
  }, []);
}

function besoins(live, dossier, uploaded) {
  const src = live || {};
  const etapes = src.etapes && src.etapes.length ? src.etapes : defaultEtapes(src.pieces);
  const wanted = dossier && dossier.etape;
  const index = Math.max(0, etapes.findIndex(function (item) { return item.code === wanted; }));
  const current = etapes[index] || etapes[0];
  const documents = docsFor(src, current, dossier, uploaded);
  const seen = {};
  documents.forEach(function (doc) { seen[doc.code + ':' + (doc.partie || '')] = true; });
  const manquants = [];
  etapes.slice(0, index).forEach(function (etape) {
    docsFor(src, etape, dossier, uploaded).forEach(function (doc) {
      const key = doc.code + ':' + (doc.partie || '');
      if (doc.present || seen[key]) return;
      seen[key] = true;
      manquants.push(Object.assign({}, doc, { demander: false }));
    });
  });
  return {
    code: current ? current.code : '',
    label: current ? current.label : '',
    etapes: etapes.map(function (item) { return { code: item.code, label: item.label }; }),
    documents: documents,
    manquants: manquants,
    actions: (current && current.actions) || [],
    suite: []
  };
}

module.exports = {
  ETAPES,
  ACTIONS,
  actionOf,
  actionLabel,
  obligatoireParDefaut,
  libellePartie,
  defaultEtapes,
  normalizeEtapes,
  normalizeActions,
  besoins
};
