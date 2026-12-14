/**
 * FICHIER : modules/gderpi/frontend/assets/js/devis/devisLivraisonMarge.js
 * RÔLE : Répartit les livraisons fournisseur et client sur les lignes d'un devis,
 *        et calcule la marge affichée à l'écran.
 *        La livraison fournisseur ventilée est ajoutée au prix de vente.
 *        Si elle n'est pas ventilée mais que des lignes ont déjà
 *        prix = achat × marge + part fournisseur, les autres lignes
 *        du même taux de marge reçoivent la même part.
 *
 * ENTRÉES : lignes, prix livraison FRS, frais de port client, cases à cocher
 * SORTIES : parts par ligne, frais de port affichés, marge HT
 *
 * DÉPEND DE : —
 * NE PAS : persistance, HTML du devis imprimé
 *
 * APPELÉ PAR : bindDevisTab.js, normalizeDevisLivraison.js
 */

(function initGderpiDevisLivraison(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GderpiDevisLivraison = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function devisLivraisonFactory() {
  'use strict';

  function roundMoney(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0;
    return Math.round(n * 100) / 100;
  }

  function normalizeLivraison(raw) {
    const d = raw && typeof raw === 'object' ? raw : {};
    const fraisPortHt = roundMoney(Math.max(0, Number(d.fraisPortHt) || 0));
    const taux = Number(d.fraisPortTauxTva);
    const fraisPortTauxTva = Number.isFinite(taux) ? taux : 20;
    const livraisonFrsHt = roundMoney(Math.max(0, Number(d.livraisonFrsHt) || 0));
    const ventilerLivraisonFrs = d.ventilerLivraisonFrs === true;
    const ventilerLivraisonClient = d.ventilerLivraisonClient === true;
    return {
      fraisPortHt,
      fraisPortTauxTva: fraisPortHt > 0 ? fraisPortTauxTva : 0,
      livraisonFrsHt,
      ventilerLivraisonFrs,
      ventilerLivraisonClient,
      fraisPortAfficheHt: ventilerLivraisonClient ? 0 : fraisPortHt
    };
  }

  function allocateHt(amount, weights) {
    const total = roundMoney(Math.max(0, Number(amount) || 0));
    const raw = (Array.isArray(weights) ? weights : []).map((w) => {
      const n = Number(w);
      return Number.isFinite(n) && n > 0 ? n : 0;
    });
    if (!raw.length || total <= 0) return raw.map(() => 0);
    const sum = raw.reduce((acc, n) => acc + n, 0);
    const base = sum > 0 ? raw : raw.map(() => 1);
    const baseSum = base.reduce((acc, n) => acc + n, 0);
    let lastPositive = -1;
    for (let i = base.length - 1; i >= 0; i -= 1) {
      if (base[i] > 0) {
        lastPositive = i;
        break;
      }
    }
    if (lastPositive < 0) return base.map(() => 0);
    let used = 0;
    return base.map((weight, index) => {
      if (!(weight > 0)) return 0;
      if (index === lastPositive) return roundMoney(Math.max(0, total - used));
      const part = roundMoney(Math.min(Math.max(0, total - used), total * (weight / baseSum)));
      used = roundMoney(used + part);
      return part;
    });
  }

  function facteurVente(line) {
    const qty = Number(line && line.quantite);
    const q = Number.isFinite(qty) && qty > 0 ? qty : 0;
    let remise = Number(line && line.remisePct);
    if (!Number.isFinite(remise)) remise = 0;
    remise = Math.min(Math.max(remise, 0), 100);
    return q * (1 - remise / 100);
  }

  function montantHtDePrix(line, prix) {
    return roundMoney(facteurVente(line) * (Number(prix) || 0));
  }

  function prixUnitaireDepuisMontant(line, montant) {
    const factor = facteurVente(line);
    if (!(factor > 0)) return roundMoney(line && line.prixHt);
    return roundMoney((Number(montant) || 0) / factor);
  }

  function partsDejaVentilees(line) {
    return roundMoney(
      roundMoney(Math.max(0, Number(line && line.partLivraisonFrsHt) || 0))
      + roundMoney(Math.max(0, Number(line && line.partLivraisonClientHt) || 0))
    );
  }

  function montantHorsLivraisonFrs(line) {
    if (line && line.prixHtHorsFrs != null && line.prixHtHorsFrs !== '') {
      return montantHtDePrix(line, line.prixHtHorsFrs);
    }
    if (line && line.prixHt != null && line.prixHt !== '') {
      return roundMoney(Math.max(0, montantHtDePrix(line, line.prixHt) - partsDejaVentilees(line)));
    }
    return roundMoney(Math.max(0, roundMoney(line && line.montantHt) - partsDejaVentilees(line)));
  }

  function applyLivraisonFrsAuxPrix(lignes, options) {
    const liv = normalizeLivraison(options);
    const list = (Array.isArray(lignes) ? lignes : []).map((line) => ({ ...line }));
    const bases = list.map(montantHorsLivraisonFrs);
    const partsFrs = liv.ventilerLivraisonFrs
      ? allocateHt(liv.livraisonFrsHt, bases)
      : list.map(() => 0);
    const partsClient = liv.ventilerLivraisonClient
      ? allocateHt(liv.fraisPortHt, bases)
      : list.map(() => 0);
    return list.map((line, index) => {
      const hors = line.prixHtHorsFrs != null && line.prixHtHorsFrs !== ''
        ? roundMoney(line.prixHtHorsFrs)
        : prixUnitaireDepuisMontant(line, bases[index]);
      const ajout = roundMoney((partsFrs[index] || 0) + (partsClient[index] || 0));
      const cible = roundMoney(bases[index] + ajout);
      const prix = ajout > 0 ? prixUnitaireDepuisMontant(line, cible) : hors;
      return {
        ...line,
        prixHtHorsFrs: hors,
        partLivraisonFrsHt: partsFrs[index] || 0,
        partLivraisonClientHt: partsClient[index] || 0,
        prixHt: prix,
        montantHt: montantHtDePrix(line, prix)
      };
    });
  }

  function weightsForLines(lignes) {
    const list = Array.isArray(lignes) ? lignes : [];
    const amounts = list.map((line) => Math.max(0, Number(line && line.montantHt) || 0));
    if (amounts.some((n) => n > 0)) return amounts;
    const qtys = list.map((line) => Math.max(0, Number(line && line.quantite) || 0));
    if (qtys.some((n) => n > 0)) return qtys;
    return list.map(() => 1);
  }

  function fournisseurEntry(article, fournisseurId, boutiqueFournisseurId) {
    const list = Array.isArray(article && article.fournisseursArticle) ? article.fournisseursArticle : [];
    const btqId = boutiqueFournisseurId != null ? String(boutiqueFournisseurId).trim() : '';
    const frsId = fournisseurId != null ? String(fournisseurId).trim() : '';
    if (btqId) {
      const matchBtq = list.find((f) => f.sourceType === 'boutique'
        && String(f.boutiqueId || '') === btqId
        && f.actif !== false);
      if (matchBtq) return matchBtq;
    }
    if (frsId) {
      const matchFrs = list.find((f) => f.sourceType !== 'boutique'
        && String(f.fournisseurId || '') === frsId
        && f.actif !== false);
      if (matchFrs) return matchFrs;
    }
    return list.find((f) => f.principal) || list[0] || null;
  }

  function prixAchatUnitaire(line, articles) {
    const l = line && typeof line === 'object' ? line : {};
    if (l.prixAchatHt != null && l.prixAchatHt !== '') {
      const stored = Number(l.prixAchatHt);
      if (Number.isFinite(stored) && stored >= 0) return roundMoney(stored);
    }
    const id = String(l.articleId || '').trim();
    if (!id) return null;
    const article = (Array.isArray(articles) ? articles : []).find((a) =>
      String(a.articleId || a.id || '') === id);
    if (!article) return null;
    const entry = fournisseurEntry(article, l.fournisseurId, l.boutiqueFournisseurId);
    if (!entry || entry.prixAchatHt == null || entry.prixAchatHt === '') return null;
    const n = Number(entry.prixAchatHt);
    if (!Number.isFinite(n) || n < 0) return null;
    return roundMoney(n);
  }

  function prixAchatDepuisArticle(article, hints) {
    const h = hints && typeof hints === 'object' ? hints : {};
    return prixAchatUnitaire({
      prixAchatHt: null,
      articleId: article && (article.articleId || article.id),
      fournisseurId: h.fournisseurId || article?.fournisseurId || null,
      boutiqueFournisseurId: h.boutiqueFournisseurId || article?.boutiqueFournisseurId || null
    }, article ? [article] : []);
  }

  function coutLivraisonFrsLigne(lignes, livraison) {
    const list = Array.isArray(lignes) ? lignes : [];
    const liv = normalizeLivraison(livraison);
    if (!(liv.livraisonFrsHt > 0) || !list.length) return list.map(() => 0);
    const stored = list.map((line) => roundMoney(Math.max(0, Number(line && line.partLivraisonFrsHt) || 0)));
    const storedSum = roundMoney(stored.reduce((sum, n) => sum + n, 0));
    if (Math.abs(storedSum - liv.livraisonFrsHt) < 0.02) return stored;
    return allocateHt(liv.livraisonFrsHt, list.map(montantHorsLivraisonFrs));
  }

  function margeProduit(line, articles, context) {
    const l = line && typeof line === 'object' ? line : {};
    const ctx = context && typeof context === 'object' ? context : null;
    const unit = prixAchatUnitaire(l, articles);
    const qty = Number(l.quantite);
    const q = Number.isFinite(qty) && qty > 0 ? qty : 0;
    const venteHt = roundMoney(l.montantHt);
    let partFrs = roundMoney(Math.max(0, Number(l.partLivraisonFrsHt) || 0));
    if (ctx && Array.isArray(ctx.lignes)) {
      const parts = coutLivraisonFrsLigne(ctx.lignes, ctx.livraison || ctx);
      const index = Number(ctx.index);
      partFrs = parts[Number.isFinite(index) ? index : 0] || 0;
    }
    if (unit == null) {
      return { achatUnitaire: null, achatHt: null, venteHt, partFrs, margeHt: null, margePct: null };
    }
    const achatHt = roundMoney(unit * q);
    if (!(achatHt > 0)) {
      return { achatUnitaire: unit, achatHt, venteHt, partFrs, margeHt: null, margePct: null };
    }
    const margeHt = roundMoney(venteHt - achatHt - partFrs);
    return {
      achatUnitaire: unit,
      achatHt,
      venteHt,
      partFrs,
      margeHt,
      margePct: Math.round((margeHt / achatHt) * 1000) / 10
    };
  }

  function prixHorsDepuisMargeNette(line, achatUnitaire, margeSurAchat, remisePct, coutFrs) {
    const achat = Number(achatUnitaire);
    const qty = Number(line && line.quantite);
    const q = Number.isFinite(qty) && qty > 0 ? qty : 0;
    const achatHt = achat > 0 && q > 0 ? roundMoney(achat * q) : 0;
    const cible = Number(margeSurAchat);
    if (!(achatHt > 0) || !Number.isFinite(cible)) {
      return prixHtDepuisMarge(achatUnitaire, margeSurAchat, remisePct);
    }
    const frais = roundMoney(Math.max(0, Number(coutFrs) || 0));
    const partFrs = roundMoney(Math.max(0, Number(line && line.partLivraisonFrsHt) || 0));
    const partClient = roundMoney(Math.max(0, Number(line && line.partLivraisonClientHt) || 0));
    const targetSale = roundMoney(achatHt * (1 + cible / 100) + frais);
    const hors = roundMoney(Math.max(0, targetSale - partFrs - partClient));
    const avecRemise = { ...(line || {}), remisePct };
    return prixUnitaireDepuisMontant(avecRemise, hors);
  }

  function prixHtDepuisMarge(achatUnitaire, margeSurAchat, remisePct) {
    const achat = Number(achatUnitaire);
    const marge = Number(margeSurAchat);
    let remise = Number(remisePct);
    if (!Number.isFinite(remise)) remise = 0;
    remise = Math.min(Math.max(remise, 0), 100);
    if (!(achat > 0) || !Number.isFinite(marge) || marge <= -100) return null;
    const factor = 1 - remise / 100;
    if (!(factor > 0)) return null;
    return roundMoney(achat * (1 + marge / 100) / factor);
  }

  function margePct(marge, base) {
    if (marge == null || !(Number(base) > 0)) return null;
    return Math.round((marge / base) * 1000) / 10;
  }

  function buildMarge(lignes, options) {
    const opts = normalizeLivraison(options);
    const articles = Array.isArray(options && options.articles) ? options.articles : [];
    const list = Array.isArray(lignes) ? lignes : [];
    const partsFrs = coutLivraisonFrsLigne(list, opts);
    const storedClient = list.map((line) => roundMoney(Math.max(0, Number(line && line.partLivraisonClientHt) || 0)));
    const storedClientSum = roundMoney(storedClient.reduce((sum, n) => sum + n, 0));
    const partsClient = opts.ventilerLivraisonClient
      ? (storedClientSum > 0 ? storedClient : allocateHt(opts.fraisPortHt, list.map(montantHorsLivraisonFrs)))
      : list.map(() => 0);

    let vente = 0;
    let achat = 0;
    let achatIncomplet = false;
    const rows = list.map((line, index) => {
      const venteHt = roundMoney(line && line.montantHt);
      const unit = prixAchatUnitaire(line, articles);
      const achatConnu = unit != null;
      const qty = Number(line && line.quantite) || 0;
      const achatHt = achatConnu ? roundMoney(unit * qty) : null;
      const partFrs = partsFrs[index] || 0;
      const partClient = partsClient[index] || 0;
      const margeHt = achatConnu ? roundMoney(venteHt - achatHt - partFrs) : null;
      if (!achatConnu) achatIncomplet = true;
      vente = roundMoney(vente + venteHt);
      if (achatConnu) achat = roundMoney(achat + achatHt);
      return {
        reference: String(line && line.reference || '').trim(),
        libelle: String(line && line.libelle || '').trim(),
        venteHt,
        achatHt,
        partFrs,
        partClient,
        margeHt,
        margePct: margePct(margeHt, venteHt),
        margePctAchat: margePct(margeHt, achatHt)
      };
    });

    const margeLignes = achatIncomplet
      ? null
      : roundMoney(rows.reduce((sum, row) => sum + (row.margeHt || 0), 0));
    const margeTotale = margeLignes == null
      ? null
      : roundMoney(margeLignes + opts.fraisPortAfficheHt);
    const baseMarge = roundMoney(vente + opts.fraisPortAfficheHt);

    return {
      ...opts,
      rows,
      venteHt: vente,
      achatHt: achatIncomplet ? null : achat,
      achatIncomplet,
      frsRestant: 0,
      margeTotale,
      margePct: margePct(margeTotale, baseMarge),
      margePctAchat: margePct(margeTotale, achatIncomplet ? null : achat)
    };
  }

  function formatPct(value) {
    if (value == null || !Number.isFinite(Number(value))) return '—';
    return String(value).replace('.', ',') + ' %';
  }

  function margeClass(value) {
    if (value == null || !Number.isFinite(Number(value)) || Number(value) === 0) return '';
    return Number(value) < 0 ? 'gderpi-marge--neg' : 'gderpi-marge--pos';
  }

  function ligneCommercialeVide(line) {
    return !String(line && line.libelle || '').trim()
      && !String(line && line.reference || '').trim()
      && !String(line && line.description || '').trim();
  }

  function achatHtLigne(line, articles) {
    const unit = prixAchatUnitaire(line, articles);
    const qty = Number(line && line.quantite);
    const q = Number.isFinite(qty) && qty > 0 ? qty : 0;
    if (unit == null || !(q > 0)) return 0;
    return roundMoney(unit * q);
  }

  function venteHtLigne(line) {
    if (line && line.montantHt != null && line.montantHt !== '') return roundMoney(line.montantHt);
    return montantHtDePrix(line, line && line.prixHt);
  }

  function margeLaPlusProche(achatHt, vente, extra) {
    const brut = ((Number(vente) - Number(extra)) / achatHt - 1) * 100;
    if (!Number.isFinite(brut) || brut <= -100 || brut > 500) return null;
    const candidats = [Math.round(brut), Math.round(brut * 2) / 2, Math.round(brut * 10) / 10];
    let best = null;
    candidats.forEach((m) => {
      const err = Math.abs(roundMoney(achatHt * (1 + m / 100) + extra) - roundMoney(vente));
      if (err > 0.05) return;
      const score = err - (Number.isInteger(m) ? 0.051 : 0);
      if (!best || score < best.score) best = { m, score, err };
    });
    return best ? best.m : null;
  }

  function alignerMargeLivraisonFrs(lignes, options) {
    const liv = normalizeLivraison(options);
    const list = (Array.isArray(lignes) ? lignes : []).map((line) => ({ ...line }));
    if (!(liv.livraisonFrsHt > 0) || liv.ventilerLivraisonFrs) return list;
    const articles = Array.isArray(options && options.articles) ? options.articles : [];
    const infos = list.map((line) => {
      if (ligneCommercialeVide(line)) return null;
      const achatHt = achatHtLigne(line, articles);
      const vente = venteHtLigne(line);
      if (!(achatHt > 0) || !(vente > 0)) return null;
      return { achatHt, vente, sans: margeLaPlusProche(achatHt, vente, 0) };
    });
    const margesPures = new Set(infos.filter((info) => info && info.sans != null).map((info) => info.sans));
    if (!margesPures.size) return list;
    const margesIncluses = new Set();
    infos.forEach((info) => {
      if (!info) return;
      margesPures.forEach((margePct) => {
        const base = roundMoney(info.achatHt * (1 + margePct / 100));
        const extra = roundMoney(info.vente - base);
        if (extra > 0.05 && extra < liv.livraisonFrsHt) margesIncluses.add(margePct);
      });
    });
    if (!margesIncluses.size) return list;
    const weights = infos.map((info) => {
      if (!info) return 0;
      let base = 0;
      margesIncluses.forEach((margePct) => {
        const candidat = roundMoney(info.achatHt * (1 + margePct / 100));
        const extra = roundMoney(info.vente - candidat);
        const pure = info.sans === margePct;
        const inclus = extra > 0.05 && extra < liv.livraisonFrsHt;
        if ((pure || inclus) && candidat > base) base = candidat;
      });
      return base;
    });
    const parts = allocateHt(liv.livraisonFrsHt, weights);
    return list.map((line, index) => {
      const info = infos[index];
      if (!info || info.sans == null || !margesIncluses.has(info.sans)) {
        return info && weights[index] > 0
          ? { ...line, prixHtHorsFrs: line.prixHt }
          : line;
      }
      const cible = roundMoney(weights[index] + (parts[index] || 0));
      const prix = prixUnitaireDepuisMontant(line, cible);
      return {
        ...line,
        prixHtHorsFrs: prix,
        partLivraisonFrsHt: parts[index] || 0,
        prixHt: prix,
        montantHt: montantHtDePrix(line, prix)
      };
    });
  }

  function renderMargePanel(state) {
    const tbody = document.getElementById('gderpi-devis-marge-tbody');
    const tfoot = document.getElementById('gderpi-devis-marge-tfoot');
    const hint = document.getElementById('gderpi-devis-marge-status');
    if (!tbody || !tfoot) return null;
    const s = state && typeof state === 'object' ? state : {};
    const fmt = typeof s.fmt === 'function' ? s.fmt : (v) => String(v);
    const esc = typeof s.esc === 'function' ? s.esc : (v) => String(v == null ? '' : v);
    const marge = buildMarge(s.lignes, {
      ...s.livraison,
      articles: s.articles
    });

    if (!marge.rows.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-muted">Ajoutez des lignes pour voir la marge.</td></tr>';
      tfoot.innerHTML = '';
    } else {
      tbody.innerHTML = marge.rows.map((row) => {
        const label = row.reference ? (row.reference + ' — ' + row.libelle) : row.libelle;
        const partFrs = marge.livraisonFrsHt > 0 ? fmt(row.partFrs) : '—';
        const partClient = marge.ventilerLivraisonClient ? fmt(row.partClient) : '—';
        const achat = row.achatHt == null ? '—' : fmt(row.achatHt);
        const margeCell = row.margeHt == null ? '—' : fmt(row.margeHt);
        return '<tr>' +
          '<td>' + esc(label || '—') + '</td>' +
          '<td class="text-end">' + fmt(row.venteHt) + '</td>' +
          '<td class="text-end">' + achat + '</td>' +
          '<td class="text-end">' + partFrs + '</td>' +
          '<td class="text-end">' + partClient + '</td>' +
          '<td class="text-end ' + margeClass(row.margeHt) + '">' + margeCell + '</td>' +
          '<td class="text-end ' + margeClass(row.margeHt) + '">' + formatPct(row.margePct) + '</td>' +
          '<td class="text-end ' + margeClass(row.margeHt) + '">' + formatPct(row.margePctAchat) + '</td>' +
          '</tr>';
      }).join('');

      const margeLabel = marge.margeTotale == null
        ? '— (prix d\'achat manquant)'
        : fmt(marge.margeTotale);
      tfoot.innerHTML =
        '<tr><td colspan="5" class="text-end">Vente lignes HT</td><td class="text-end" colspan="3">' + fmt(marge.venteHt) + '</td></tr>' +
        '<tr><td colspan="5" class="text-end">Livraison client sur le devis</td><td class="text-end" colspan="3">' + fmt(marge.fraisPortAfficheHt) + '</td></tr>' +
        '<tr><td colspan="5" class="text-end">Achat HT</td><td class="text-end" colspan="3">' + (marge.achatHt == null ? '—' : fmt(marge.achatHt)) + '</td></tr>' +
        '<tr><td colspan="5" class="text-end">Livraison fournisseur HT' +
          (marge.ventilerLivraisonFrs ? ' (ventilée)' : '') +
          '</td><td class="text-end" colspan="3">' + fmt(marge.livraisonFrsHt) + '</td></tr>' +
        '<tr><td colspan="5" class="text-end"><strong>Marge HT</strong></td>' +
          '<td class="text-end ' + margeClass(marge.margeTotale) + '" colspan="3"><strong>' + margeLabel +
          (marge.margePct == null ? '' : ' · ' + formatPct(marge.margePct) + ' / vente') +
          (marge.margePctAchat == null ? '' : ' · ' + formatPct(marge.margePctAchat) + ' / achat') +
          '</strong></td></tr>';
    }

    if (hint) {
      const bits = [];
      if (marge.livraisonFrsHt > 0) {
        bits.push('La livraison fournisseur est déduite de la marge de chaque article.');
      }
      bits.push(marge.ventilerLivraisonClient
        ? 'Livraison client ventilée dans les prix : les frais de port du devis sont à 0.'
        : 'La livraison fournisseur n\'est pas imprimée à part sur le devis.');
      hint.textContent = bits.join(' ');
    }
    return marge;
  }

  return {
    roundMoney,
    normalizeLivraison,
    allocateHt,
    prixAchatUnitaire,
    prixAchatDepuisArticle,
    coutLivraisonFrsLigne,
    margeProduit,
    prixHtDepuisMarge,
    prixHorsDepuisMargeNette,
    applyLivraisonFrsAuxPrix,
    alignerMargeLivraisonFrs,
    montantHtDePrix,
    prixUnitaireDepuisMontant,
    buildMarge,
    renderMargePanel
  };
});
