const test = require('node:test');
const assert = require('node:assert/strict');
const renderDevisEmailHtml = require('./renderDevisEmailHtml');

test('l\'e-mail devis indique le HT, chaque taux de TVA et le TTC', () => {
  const { html, bodyText } = renderDevisEmailHtml({
    devis: {
      numero: 'D-1',
      objet: 'Pose',
      lignes: [
        { quantite: 1, prixHt: 100, remisePct: 0, montantHt: 100, tauxTva: 20 },
        { quantite: 1, prixHt: 40, remisePct: 0, montantHt: 40, tauxTva: 5.5 }
      ],
      fraisPortHt: 10,
      fraisPortTauxTva: 20
    },
    settings: { subjectTemplate: 'Devis {{numero}}', introHtml: 'Bonjour', enableAcceptLink: false }
  });

  assert.match(html, /Montant HT/);
  assert.match(html, /TVA 20 %/);
  assert.match(html, /TVA 5,5 %/);
  assert.match(html, /Montant TTC/);
  assert.match(bodyText, /TVA 20 % sur .* HT/);
  assert.match(bodyText, /TVA 5,5 % sur .* HT/);
});
