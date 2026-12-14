/**
 * RÔLE : bouton « Voir les mails » du bloc Entrées mail, sans liste de champs.
 * EXPOSE : window.AgentFlowMailRead
 * DÉPEND DE : window.AgentFlowChannelKind
 * NE PAS : afficher l’introspection, ouvrir le panneau IMAP, lancer la lecture.
 */
(function (global) {
  function isMail(node) {
    var kind = global.AgentFlowChannelKind;
    return !!(kind && kind.isMailDataNode(node));
  }

  function readingHtml() {
    return '<div class="agent-mail-read">'
      + '<button type="button" class="btn-agent" data-test-data="1" data-idle-label="Voir les mails">Voir les mails</button>'
      + '</div>';
  }

  var api = {
    isMail: isMail,
    readingHtml: readingHtml
  };
  global.AgentFlowMailRead = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
