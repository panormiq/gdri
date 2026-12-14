/**
 * RÔLE : listes next / ports d’un nœud (graphe canvas).
 * EXPOSE : window.AgentFlowGraphNext
 * DÉPEND DE : window.AgentFlowHtml.asIdList
 * NE PAS : lire state, dessiner le canvas.
 */
(function (global) {
  function asIdList(primaryArray, legacySingle) {
    return global.AgentFlowHtml.asIdList(primaryArray, legacySingle);
  }

  function nodeNextIds(node) {
    return node ? asIdList(node.nextIds, node.nextId) : [];
  }

  function nodeNextFalseIds(node) {
    return node ? asIdList(node.nextFalseIds, node.nextFalseId) : [];
  }

  function nodeNextPortMap(node) {
    if (!node || !node.nextPortIds || typeof node.nextPortIds !== 'object' || Array.isArray(node.nextPortIds)) {
      return {};
    }
    var out = {};
    Object.keys(node.nextPortIds).forEach(function(port) {
      var ids = asIdList(node.nextPortIds[port], null);
      if (ids.length) out[port] = ids;
    });
    return out;
  }

  function nodeNextPortIds(node, port) {
    if (!port) return [];
    return asIdList(nodeNextPortMap(node)[port], null);
  }

  function allOutgoingIds(node) {
    var seen = {};
    var out = [];
    function push(id) {
      var s = id == null ? '' : String(id).trim();
      if (!s || seen[s]) return;
      seen[s] = true;
      out.push(s);
    }
    nodeNextIds(node).forEach(push);
    nodeNextFalseIds(node).forEach(push);
    var map = nodeNextPortMap(node);
    Object.keys(map).forEach(function(port) { map[port].forEach(push); });
    return out;
  }

  function syncNextAliases(node) {
    if (!node) return node;
    var ids = asIdList(node.nextIds, null);
    var falses = asIdList(node.nextFalseIds, null);
    node.nextIds = ids;
    node.nextFalseIds = falses;
    node.nextId = ids[0] || null;
    node.nextFalseId = falses[0] || null;
    node.nextPortIds = nodeNextPortMap(node);
    return node;
  }

  function nodeTargetsId(node, targetId) {
    return allOutgoingIds(node).indexOf(targetId) !== -1;
  }

  var api = {
    nodeNextIds: nodeNextIds,
    nodeNextFalseIds: nodeNextFalseIds,
    nodeNextPortMap: nodeNextPortMap,
    nodeNextPortIds: nodeNextPortIds,
    allOutgoingIds: allOutgoingIds,
    syncNextAliases: syncNextAliases,
    nodeTargetsId: nodeTargetsId
  };
  global.AgentFlowGraphNext = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
