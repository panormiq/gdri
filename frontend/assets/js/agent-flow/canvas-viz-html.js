/**
 * RÔLE : lien vers le HTML d’app dans le moteur templates v3.
 * EXPOSE : window.AgentFlowVizHtml
 */
(function (global) {
  function hintHtml(docTemplateUrl) {
    var base = String(docTemplateUrl || '').replace(/\/index\.php$/i, '').replace(/\/$/, '');
    if (!base) return '';
    return '<p class="empty" style="margin:8px 0 0;">HTML éditable dans '
      + '<a href="' + base + '/templates" target="_blank" rel="noopener">Templates</a>'
      + ' (projet CRUD · une variante de liste, des pages, des items).</p>';
  }

  var TITLES = {
    'page-layout': { title: 'Page · projet', description: 'Pages de l’app. Rattachez les items à chaque page.' },
    'collection-tabs': { title: 'Liste · Onglets', description: 'Variante de liste : un onglet par élément.' },
    'collection-card': { title: 'Liste · Cards', description: 'Variante de liste : cartes.' },
    'collection-items': { title: 'Item · Fiche', description: 'Item insérable : formulaire d’un élément.' },
    'collection-form': { title: 'Item · Créer', description: 'Item insérable : formulaire de création.' }
  };

  function foldPicker(list) {
    return (list || []).map(function (t) {
      if (!t || !t.id || !TITLES[t.id]) return t;
      return Object.assign({}, t, TITLES[t.id]);
    });
  }

  var api = { hintHtml: hintHtml, foldPicker: foldPicker };
  global.AgentFlowVizHtml = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
