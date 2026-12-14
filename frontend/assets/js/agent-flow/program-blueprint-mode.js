/**
 * Bascule entre l'éditeur d'agent et le mode program-blueprint.
 * Expose window.AgentProgramBlueprintMode.
 */
(function() {
  'use strict';

  var bound = false;

  function bind() {
    if (bound) return;
    var select = document.getElementById('editorWorkspaceMode');
    if (!select) return;
    bound = true;
    select.addEventListener('change', function() {
      var url = new URL(window.location.href);
      if (select.value === 'program') {
        url.searchParams.set('mode', 'program');
        url.searchParams.delete('flowId');
      } else {
        url.searchParams.delete('mode');
        url.searchParams.delete('blueprintId');
      }
      window.location.href = url.toString();
    });
  }

  window.AgentProgramBlueprintMode = { bind: bind };
})();
