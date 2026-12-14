/**
 * RÔLE : ids provider ↔ connecteur, instance, labels fallback.
 * EXPOSE : window.AgentFlowConnectors
 * NE PAS : lire state.connectorTypes / instances.
 */
(function (global) {
  function providerFromConnectorId(connectorId) {
    var id = String(connectorId || '').toLowerCase();
    if (id === 'http-generic' || id === 'http') return 'http';
    if (id === 'mail-in' || id === 'mail-out' || id === 'mail') return 'mail';
    if (id === 'facebook' || id === 'facebook-out') return 'facebook';
    return id;
  }

  function connectorIdFromProvider(provider) {
    var p = String(provider || '').toLowerCase();
    if (p === 'http') return 'http-generic';
    if (p === 'mail') return 'mail-in';
    if (p === 'facebook') return 'facebook';
    return p;
  }

  function instanceIdOf(inst) {
    if (!inst) return '';
    return String(inst._id || inst.id || '');
  }

  function isLocalDataProvider(provider) {
    var p = String(provider || '').toLowerCase();
    return p === 'json' || p === 'database' || p === 'flow' || p === 'flux';
  }

  function connectorEmitsOutbound(type) {
    if (!type) return false;
    var dir = String(type.direction || '').toLowerCase();
    var caps = Array.isArray(type.capabilities) ? type.capabilities : [];
    var hasSend = caps.some(function(c) {
      var cap = String(c || '');
      return cap === 'emit.mail' || cap === 'emit.http' || cap === 'emit.reply' || cap === 'emit.publish';
    });
    if (dir === 'output') return true;
    if (dir === 'bidirectional') return hasSend;
    return false;
  }

  function outputConnectorIdForProvider(provider, hasFacebookOut) {
    var p = String(provider || '').toLowerCase();
    if (p === 'mail') return 'mail-out';
    if (p === 'facebook') return hasFacebookOut ? 'facebook-out' : 'facebook';
    if (p === 'webhook' || p === 'http') return 'http-generic';
    return p;
  }

  function dataProviderLabel(provider) {
    if (provider === 'mail') return 'Mail';
    if (provider === 'facebook') return 'Facebook';
    if (provider === 'http') return 'HTTP';
    if (provider === 'json') return 'Collection / liste';
    if (provider === 'database') return 'Base (agent)';
    if (provider === 'flow' || provider === 'flux') return 'Flux (parent)';
    return provider || 'Canal';
  }

  function outputProviderLabel(provider) {
    var p = String(provider || '').toLowerCase();
    if (p === 'mail') return 'Mail sortant';
    if (p === 'facebook') return 'Facebook (sortant)';
    if (p === 'webhook' || p === 'http') return 'HTTP générique';
    if (p === 'disk') return 'Fichier (disque)';
    if (p === 'collection') return 'Collection';
    if (p === 'flow' || p === 'flux') return 'Flux nommé';
    if (p === 'parametre' || p === 'parameter' || p === 'self') return 'Paramètres (self)';
    return provider || 'Destination';
  }

  var api = {
    providerFromConnectorId: providerFromConnectorId,
    connectorIdFromProvider: connectorIdFromProvider,
    instanceIdOf: instanceIdOf,
    isLocalDataProvider: isLocalDataProvider,
    connectorEmitsOutbound: connectorEmitsOutbound,
    outputConnectorIdForProvider: outputConnectorIdForProvider,
    dataProviderLabel: dataProviderLabel,
    outputProviderLabel: outputProviderLabel
  };
  global.AgentFlowConnectors = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
