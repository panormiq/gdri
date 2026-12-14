/**
 * Contrats d'affichage du blueprint, miroir léger du modèle backend.
 * Expose window.AgentProgramBlueprintContracts.
 */
(function() {
  'use strict';

  var parents = Object.freeze({
    program: [],
    surface: ['program'],
    module: ['surface', 'module'],
    folder: ['surface', 'module', 'folder'],
    file: ['surface', 'module', 'folder'],
    function: ['file'],
    class: ['file'],
    component: ['file'],
    database: ['program', 'surface', 'module'],
    'external-service': ['program', 'surface', 'module'],
    configuration: ['program', 'surface', 'module', 'folder']
  });

  var labels = Object.freeze({
    surface: 'Surface',
    module: 'Module',
    folder: 'Dossier',
    file: 'Fichier',
    function: 'Fonction',
    class: 'Classe',
    component: 'Composant',
    database: 'Base de données',
    'external-service': 'Service externe',
    configuration: 'Configuration'
  });

  function parentAllows(type, parent) {
    return !!parent && (parents[type] || []).indexOf(parent.type) !== -1;
  }

  window.AgentProgramBlueprintContracts = {
    PARENTS: parents,
    LABELS: labels,
    parentAllows: parentAllows
  };
})();
