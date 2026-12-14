/**
 * RÔLE : reconnaissance des nœuds canal (mail / Facebook) et ids d’onglet.
 * EXPOSE : window.AgentFlowChannelKind
 * NE PAS : lire state, toucher le DOM.
 */
(function (global) {
  function isFacebookListenNode(n) {
    if (!n) return false;
    if (n.brickId === 'facebook') return true;
    return n.brickId === 'data' && String((n.config && n.config.provider) || '') === 'facebook';
  }

  function isMailDataNode(n) {
    return !!(n && n.brickId === 'data' && String((n.config && n.config.provider) || '') === 'mail');
  }

  function isChannelDataNode(n) {
    return isFacebookListenNode(n) || isMailDataNode(n);
  }

  function channelTabId(node) {
    return node ? ('channel:' + node.id) : '';
  }

  function nodeFromChannelTab(nodes, tab) {
    var raw = String(tab || '');
    if (raw.indexOf('channel:') !== 0) return null;
    var id = raw.slice('channel:'.length);
    return (nodes || []).find(function(n) { return n && n.id === id; }) || null;
  }

  function channelTabLabel(node, slug) {
    var s = String(slug || '');
    if (isFacebookListenNode(node)) return 'Facebook · ' + s;
    if (isMailDataNode(node)) return 'Mail · ' + s;
    return s;
  }

  var api = {
    isFacebookListenNode: isFacebookListenNode,
    isMailDataNode: isMailDataNode,
    isChannelDataNode: isChannelDataNode,
    channelTabId: channelTabId,
    nodeFromChannelTab: nodeFromChannelTab,
    channelTabLabel: channelTabLabel
  };
  global.AgentFlowChannelKind = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
