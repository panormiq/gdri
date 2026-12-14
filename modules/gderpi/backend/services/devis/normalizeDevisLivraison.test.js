const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeLivraison,
  allocateHt,
  buildMarge
} = require('./normalizeDevisLivraison');

test('sans ventilation, les frais de port client restent affichés', () => {
  const liv = normalizeLivraison({
    fraisPortHt: 12.5,
    fraisPortTauxTva: 20,
    livraisonFrsHt: 8,
    ventilerLivraisonClient: false,
    ventilerLivraisonFrs: false
  });
  assert.equal(liv.fraisPortHt, 12.5);
  assert.equal(liv.fraisPortAfficheHt, 12.5);
  assert.equal(liv.livraisonFrsHt, 8);
});

test('livraison client ventilée : frais de port affichés à 0, le prix est conservé', () => {
  const liv = normalizeLivraison({
    fraisPortHt: 30,
    livraisonFrsHt: 18,
    ventilerLivraisonClient: true
  });
  assert.equal(liv.fraisPortHt, 30);
  assert.equal(liv.fraisPortAfficheHt, 0);
  assert.equal(liv.livraisonFrsHt, 18);
});

test('la répartition tombe juste au centime près', () => {
  const parts = allocateHt(10, [1, 1, 1]);
  assert.deepEqual(parts, [3.33, 3.33, 3.34]);
  assert.equal(parts.reduce((s, n) => s + n, 0), 10);
});

test('une ligne vide en fin de devis ne prend pas la livraison', () => {
  const parts = allocateHt(10, [100, 100, 100, 0]);
  assert.deepEqual(parts, [3.33, 3.33, 3.34, 0]);
  assert.equal(parts.reduce((s, n) => s + n, 0), 10);

  const { applyLivraisonFrsAuxPrix } = require('./normalizeDevisLivraison');
  const lines = applyLivraisonFrsAuxPrix([
    { libelle: 'A', quantite: 1, prixHt: 100, remisePct: 0 },
    { libelle: 'B', quantite: 1, prixHt: 100, remisePct: 0 },
    { libelle: 'C', quantite: 1, prixHt: 100, remisePct: 0 },
    { libelle: '', quantite: 1, prixHt: 0, remisePct: 0 }
  ], { livraisonFrsHt: 10, ventilerLivraisonFrs: true });
  assert.equal(lines[3].partLivraisonFrsHt, 0);
  assert.equal(lines[3].prixHt, 0);
  assert.equal(
    lines[0].partLivraisonFrsHt + lines[1].partLivraisonFrsHt + lines[2].partLivraisonFrsHt,
    10
  );
  assert.equal(lines[0].prixHt + lines[1].prixHt + lines[2].prixHt, 310);
});

test('sans ventilation, un nouvel article reprend la marge déjà intégrée avec la livraison', () => {
  const { alignerMargeLivraisonFrs } = require('./normalizeDevisLivraison');
  const options = { livraisonFrsHt: 22.16, ventilerLivraisonFrs: false };
  const once = alignerMargeLivraisonFrs([
    { libelle: 'PALIER', quantite: 1, prixHt: 18.93, prixAchatHt: 13.86, remisePct: 0, montantHt: 18.93 },
    { libelle: 'BRAS', quantite: 1, prixHt: 425.88, prixAchatHt: 327.6, remisePct: 0, montantHt: 425.88 }
  ], options);
  assert.equal(once[0].prixHt, 18.93);
  assert.ok(once[1].prixHt > 425.88);

  const { applyLivraisonFrsAuxPrix } = require('./normalizeDevisLivraison');
  const kept = applyLivraisonFrsAuxPrix(once, options);
  assert.equal(kept[0].prixHt, 18.93);
  assert.equal(kept[1].prixHt, once[1].prixHt);
  const twice = alignerMargeLivraisonFrs(kept, options);
  assert.equal(twice[0].prixHt, 18.93);
  assert.equal(twice[1].prixHt, once[1].prixHt);
});

test('remplacer un article au même tarif retrouve le prix envoyé', () => {
  const { alignerMargeLivraisonFrs } = require('./normalizeDevisLivraison');
  const row = (ref, q, pu, achat) => ({
    libelle: ref,
    reference: ref,
    quantite: q,
    prixHt: pu,
    prixAchatHt: achat,
    remisePct: 0,
    montantHt: Math.round(pu * q * 100) / 100
  });
  const lines = alignerMargeLivraisonFrs([
    row('23158', 1, 425.88, 327.6),
    row('23163', 1, 18.93, 13.86),
    row('23162', 1, 26.99, 19.76),
    row('23806', 1, 2555.28, 1965.6),
    row('26354', 1, 1976.13, 1520.1),
    row('25745', 1, 1010.25, 739.8),
    row('23580', 3, 30.55, 22.37),
    row('23161', 1, 183.12, 134.1),
    row('23116', 1, 208.93, 153),
    row('26957', 1, 27.66, 20.25),
    row('23579', 1, 9.12, 6.68),
    row('23159', 1, 272.84, 199.8),
    row('23160', 1, 272.84, 199.8),
    row('23112', 1, 37.09, 27.16),
    row('23113', 1, 54.56, 39.95),
    row('23114', 1, 54.56, 39.95)
  ], { livraisonFrsHt: 359, ventilerLivraisonFrs: false });
  assert.equal(lines[0].prixHt, 447.36);
  assert.equal(lines[3].prixHt, 2684.18);
  assert.equal(lines[4].prixHt, 2075.81);
  assert.equal(lines[1].prixHt, 18.93);
  const sum = Math.round(lines.reduce((total, line) => total + line.montantHt, 0) * 100) / 100;
  assert.equal(sum, 7475.89);
});

test('sans ligne déjà au prix marge + livraison, les prix catalogue restent', () => {
  const { alignerMargeLivraisonFrs } = require('./normalizeDevisLivraison');
  const lines = alignerMargeLivraisonFrs([
    { libelle: 'BRAS', quantite: 1, prixHt: 425.88, prixAchatHt: 327.6, remisePct: 0, montantHt: 425.88 }
  ], { livraisonFrsHt: 22.16, ventilerLivraisonFrs: false });
  assert.equal(lines[0].prixHt, 425.88);
});

test('un article changé reçoit aussi la part de livraison fournisseur', () => {
  const { applyLivraisonFrsAuxPrix } = require('./normalizeDevisLivraison');
  const once = applyLivraisonFrsAuxPrix([
    { libelle: 'A', quantite: 1, prixHt: 100, remisePct: 0 },
    { libelle: 'B', quantite: 1, prixHt: 50, remisePct: 0 }
  ], { livraisonFrsHt: 18, ventilerLivraisonFrs: true });
  const changed = once.map((line, index) => (index === 1
    ? { ...line, libelle: 'C', prixHt: 80, prixHtHorsFrs: 80, partLivraisonFrsHt: 0 }
    : line));
  const after = applyLivraisonFrsAuxPrix(changed, { livraisonFrsHt: 18, ventilerLivraisonFrs: true });
  assert.ok(after[1].partLivraisonFrsHt > 0);
  assert.ok(after[1].prixHt > 80);
  assert.equal(
    Math.round((after[0].partLivraisonFrsHt + after[1].partLivraisonFrsHt) * 100) / 100,
    18
  );
  const again = applyLivraisonFrsAuxPrix(after, { livraisonFrsHt: 18, ventilerLivraisonFrs: true });
  assert.equal(again[0].prixHt, after[0].prixHt);
  assert.equal(again[1].prixHt, after[1].prixHt);
});

test('la marge soustrait l\'achat et la livraison fournisseur, sans l\'imprimer', () => {
  const marge = buildMarge([
    { libelle: 'A', quantite: 1, montantHt: 100, prixAchatHt: 40 },
    { libelle: 'B', quantite: 2, montantHt: 50, prixAchatHt: 10 }
  ], {
    fraisPortHt: 30,
    livraisonFrsHt: 18,
    ventilerLivraisonFrs: true,
    ventilerLivraisonClient: true
  });
  assert.equal(marge.fraisPortAfficheHt, 0);
  assert.equal(marge.rows[0].partFrs + marge.rows[1].partFrs, 18);
  assert.equal(marge.rows[0].partClient + marge.rows[1].partClient, 30);
  assert.equal(marge.rows[0].venteHt, 100);
  assert.equal(marge.rows[0].achatHt, 40);
  // 100/150 de 18 € = 12 € sur la première ligne
  assert.equal(marge.rows[0].partFrs, 12);
  assert.equal(marge.rows[0].margeHt, 48);
  assert.equal(marge.rows[0].margePctAchat, 120);
  // vente 150 - achat 60 - livraison FRS 18, port client non facturé
  assert.equal(marge.margeTotale, 72);
});

test('ventiler la livraison fournisseur l\'ajoute au prix de vente au prorata', () => {
  const { applyLivraisonFrsAuxPrix } = require('./normalizeDevisLivraison');
  const once = applyLivraisonFrsAuxPrix([
    { libelle: 'A', quantite: 1, prixHt: 100, remisePct: 0 },
    { libelle: 'B', quantite: 1, prixHt: 50, remisePct: 0 }
  ], { livraisonFrsHt: 18, ventilerLivraisonFrs: true });
  assert.equal(once[0].partLivraisonFrsHt, 12);
  assert.equal(once[1].partLivraisonFrsHt, 6);
  assert.equal(once[0].prixHt, 112);
  assert.equal(once[1].prixHt, 56);
  assert.equal(once[0].prixHtHorsFrs, 100);
  const twice = applyLivraisonFrsAuxPrix(once, { livraisonFrsHt: 18, ventilerLivraisonFrs: true });
  assert.equal(twice[0].prixHt, 112);
  assert.equal(twice[1].prixHt, 56);
  const off = applyLivraisonFrsAuxPrix(twice, { livraisonFrsHt: 18, ventilerLivraisonFrs: false });
  assert.equal(off[0].prixHt, 100);
  assert.equal(off[1].prixHt, 50);
  assert.equal(off[0].partLivraisonFrsHt, 0);
});

test('ventiler la livraison client l\'ajoute au prix et remet les frais de port affichés à 0', () => {
  const { applyLivraisonFrsAuxPrix } = require('./normalizeDevisLivraison');
  const lines = [
    { quantite: 1, prixHt: 100, remisePct: 0 },
    { quantite: 1, prixHt: 50, remisePct: 0 }
  ];
  const once = applyLivraisonFrsAuxPrix(lines, {
    fraisPortHt: 30,
    livraisonFrsHt: 18,
    ventilerLivraisonClient: true,
    ventilerLivraisonFrs: true
  });
  assert.equal(once[0].partLivraisonClientHt, 20);
  assert.equal(once[1].partLivraisonClientHt, 10);
  assert.equal(once[0].partLivraisonFrsHt, 12);
  assert.equal(once[0].prixHt, 132);
  assert.equal(once[1].prixHt, 66);
  assert.equal(once[0].prixHtHorsFrs, 100);
  const twice = applyLivraisonFrsAuxPrix(once, {
    fraisPortHt: 30,
    livraisonFrsHt: 18,
    ventilerLivraisonClient: true,
    ventilerLivraisonFrs: true
  });
  assert.equal(twice[0].prixHt, 132);
  const clientOff = applyLivraisonFrsAuxPrix(twice, {
    fraisPortHt: 30,
    livraisonFrsHt: 18,
    ventilerLivraisonClient: false,
    ventilerLivraisonFrs: true
  });
  assert.equal(clientOff[0].prixHt, 112);
  assert.equal(clientOff[0].partLivraisonClientHt, 0);
  assert.equal(clientOff[0].partLivraisonFrsHt, 12);
  const liv = normalizeLivraison({ fraisPortHt: 30, ventilerLivraisonClient: true });
  assert.equal(liv.fraisPortAfficheHt, 0);
});

test('la marge produit part de la valeur d\'achat, après remise', () => {
  const { margeProduit, prixHtDepuisMarge } = require('./normalizeDevisLivraison');
  const nette = margeProduit({ quantite: 2, prixHt: 13, remisePct: 0, montantHt: 26, prixAchatHt: 10 });
  assert.equal(nette.achatHt, 20);
  assert.equal(nette.margeHt, 6);
  assert.equal(nette.margePct, 30);

  const remise = margeProduit({ quantite: 1, montantHt: 9.1, prixAchatHt: 10 });
  assert.equal(remise.margeHt, -0.9);
  assert.ok(remise.margePct < 0);

  assert.equal(prixHtDepuisMarge(10, 30, 0), 13);
  assert.equal(prixHtDepuisMarge(10, 30, 20), 16.25);
});

test('sans ventilation, la marge ajoute le port client et retire la livraison fournisseur en global', () => {
  const marge = buildMarge([
    { libelle: 'A', quantite: 1, montantHt: 100, prixAchatHt: 40 }
  ], {
    fraisPortHt: 10,
    livraisonFrsHt: 6,
    ventilerLivraisonFrs: false,
    ventilerLivraisonClient: false
  });
  assert.equal(marge.rows[0].partFrs, 6);
  assert.equal(marge.rows[0].margeHt, 54);
  assert.equal(marge.fraisPortAfficheHt, 10);
  assert.equal(marge.margeTotale, 64);
});

test('la marge déduit la livraison fournisseur même quand elle est déjà dans le prix', () => {
  const { margeProduit } = require('./normalizeDevisLivraison');
  const marge = buildMarge([
    { libelle: 'A', quantite: 1, montantHt: 112, prixAchatHt: 40, partLivraisonFrsHt: 12, prixHtHorsFrs: 100 }
  ], { livraisonFrsHt: 12, ventilerLivraisonFrs: true });
  assert.equal(marge.rows[0].partFrs, 12);
  assert.equal(marge.rows[0].margeHt, 60);
  assert.equal(marge.margeTotale, 60);

  const ligne = margeProduit(
    { quantite: 1, montantHt: 100, prixAchatHt: 40 },
    [],
    { lignes: [{ quantite: 1, montantHt: 100, prixHt: 100 }], index: 0, livraisonFrsHt: 18 }
  );
  assert.equal(ligne.partFrs, 18);
  assert.equal(ligne.margeHt, 42);
  assert.equal(ligne.margePct, 105);
});
