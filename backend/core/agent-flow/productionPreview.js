/**
 * Aperçu catalogue des templates de production (données d’exemple, pas un run).
 */

const { getProductionTemplate, renderProductionTemplate } = require('./productionTemplates');
const {
  buildCardsHtml,
  buildTabsHtml,
  buildItemsListHtml,
  buildItemFormHtml
} = require('./vizMount');

const SAMPLE_FIELDS = [
  { key: 'name', label: 'Titre', type: 'text' },
  { key: 'logo', label: 'Logo', type: 'url' },
  { key: 'note', label: 'Note', type: 'textarea' }
];

const SAMPLE_ITEMS = [
  { _id: 'demo-a', name: 'Alpha', note: 'Premier élément' },
  { _id: 'demo-b', name: 'Beta', note: 'Deuxième élément' },
  { _id: 'demo-c', name: 'Gamma', note: 'Troisième élément' }
];

const SAMPLE_CONFIG = {
  visualizationId: 'collection-card',
  labelField: 'name',
  logoField: 'logo',
  collectionId: 'demo',
  _fields: SAMPLE_FIELDS
};

function sampleLocals(id) {
  const hook = 'data';
  const cards = buildCardsHtml(SAMPLE_ITEMS, SAMPLE_CONFIG, hook);
  const items = buildItemsListHtml(SAMPLE_ITEMS, SAMPLE_FIELDS, SAMPLE_CONFIG, hook);
  const tabs = buildTabsHtml(
    SAMPLE_ITEMS,
    Object.assign({}, SAMPLE_CONFIG, { visualizationId: 'collection-tabs' }),
    hook
  );
  const form = buildItemFormHtml(null, SAMPLE_FIELDS, SAMPLE_CONFIG, hook, 0);
  switch (String(id || '')) {
    case 'page-layout':
      return { page_title: 'Titre de la page', data_html: cards };
    case 'collection-card':
      return { page_title: 'Titre de la page', zone_title: 'Titre de la zone', cards_html: cards };
    case 'collection-items':
      return { page_title: 'Titre de la page', zone_title: 'Titre de la zone', items_html: items };
    case 'collection-tabs':
      return { page_title: 'Titre de la page', zone_title: 'Titre de la zone', tabs_html: tabs };
    case 'collection-form':
      return { page_title: 'Titre de la page', zone_title: 'Titre de la zone', form_html: form };
    case 'palette-button':
      return { name: 'Ouvrir', color: '#7c3aed', iconEmoji: '▣', description: 'ss-action' };
    case 'page-web':
      return {
        page_title: 'Suivi dossier',
        kicker: 'Agent',
        lead: 'Aperçu du gabarit page web.',
        cta: 'Continuer',
        aside: 'Contexte de démo.',
        from: 'agent@gdri',
        subject: 'Exemple',
        date: '15/09/2026',
        stats: [{ label: 'Éléments', value: '3' }],
        sections: [{ title: 'Contenu', body: 'Données d’exemple pour le catalogue.' }]
      };
    default:
      return {
        from: 'alice@exemple.test',
        subject: 'Message d’exemple',
        text: 'Corps du message pour l’aperçu catalogue.',
        intention: 'demande',
        resume: 'Résumé d’exemple.',
        confiance: 0.82,
        page_title: 'Aperçu',
        itemsCount: 3
      };
  }
}

function previewProductionTemplate(idOrDoc) {
  const doc = typeof idOrDoc === 'string' ? getProductionTemplate(idOrDoc) : idOrDoc;
  if (!doc || doc.kind !== 'html') return '';
  return renderProductionTemplate(doc, sampleLocals(doc.id));
}

module.exports = {
  sampleLocals,
  previewProductionTemplate
};
