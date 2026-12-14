const assert = require('assert');
const computeFactureSettlement = require('./computeFactureSettlement');
const enrichFactureSettlement = require('./enrichFactureSettlement');
const { normalizeArticlePlans } = require('../articles/normalizeArticlePlan');
const { attachmentName } = require('../commande-fournisseur/collectCommandeFournisseurPlanAttachments');

const partial = computeFactureSettlement({
  totaux: { totalTtc: 1000 },
  payee: false,
  paiements: [{ montantTtc: 400, mode: 'virement', date: '2026-03-01' }]
});
assert.equal(partial.totalPayeTtc, 400);
assert.equal(partial.resteAPayerTtc, 600);

const partialStatus = enrichFactureSettlement({
  totaux: { totalTtc: 1000 },
  payee: false,
  paiements: [{ montantTtc: 400, mode: 'virement' }]
});
assert.equal(partialStatus.statutPaiement, 'partiellement_payee');
assert.equal(partialStatus.payee, false);

const full = enrichFactureSettlement({
  totaux: { totalTtc: 1000 },
  payee: false,
  paiements: [{ montantTtc: 1000, mode: 'cheque' }]
});
assert.equal(full.statutPaiement, 'payee');
assert.equal(full.resteAPayerTtc, 0);

const legacy = enrichFactureSettlement({
  totaux: { totalTtc: 250 },
  payee: true,
  paiements: []
});
assert.equal(legacy.statutPaiement, 'payee');
assert.equal(legacy.resteAPayerTtc, 0);
assert.equal(legacy.totalPayeTtc, 250);

const unpaid = enrichFactureSettlement({
  totaux: { totalTtc: 80 },
  payee: false
});
assert.equal(unpaid.statutPaiement, 'non_payee');
assert.equal(unpaid.resteAPayerTtc, 80);

const plans = normalizeArticlePlans([
  { filename: 'a.pdf', originalName: 'plan.pdf', format: 'pdf' },
  { filename: 'b.txt', originalName: 'note.txt' }
]);
assert.equal(plans.length, 1);
assert.equal(plans[0].format, 'pdf');
assert.equal(plans[0].scope, 'article-plan');

assert.equal(attachmentName({ originalName: 'détail.dwg' }, 'P/01'), 'P_01_détail.dwg');

console.log('gderpi plans et paiements partiels: ok');
