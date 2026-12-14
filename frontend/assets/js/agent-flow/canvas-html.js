/**
 * RÔLE : utilitaires HTML / id / clone du canvas agent.
 * EXPOSE : window.AgentFlowHtml
 * NE PAS : lire state, toucher le DOM éditeur.
 */
(function (global) {
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function parseJson(res) {
    var ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.indexOf('application/json') === -1) {
      return res.text().then(function() { throw new Error('Réponse non-JSON (' + res.status + ')'); });
    }
    return res.json();
  }

  function createId() {
    return 'node-' + Math.random().toString(36).slice(2, 9);
  }

  function clonePlain(value) {
    try { return JSON.parse(JSON.stringify(value == null ? null : value)); }
    catch (err) { return value; }
  }

  function sameNodeId(a, b) {
    return String(a == null ? '' : a) === String(b == null ? '' : b);
  }

  function asIdList(primaryArray, legacySingle) {
    var out = [];
    var seen = {};
    function push(id) {
      var s = id == null ? '' : String(id).trim();
      if (!s || seen[s]) return;
      seen[s] = true;
      out.push(s);
    }
    if (Array.isArray(primaryArray)) primaryArray.forEach(push);
    push(legacySingle);
    return out;
  }

  function slugifyNodeName(raw, fallback) {
    var s = String(raw || '');
    try {
      s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    } catch (err) { /* ignore */ }
    s = s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
    return s || fallback || 'bloc';
  }

  var api = {
    escapeHtml: escapeHtml,
    parseJson: parseJson,
    createId: createId,
    clonePlain: clonePlain,
    sameNodeId: sameNodeId,
    asIdList: asIdList,
    slugifyNodeName: slugifyNodeName
  };
  global.AgentFlowHtml = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
