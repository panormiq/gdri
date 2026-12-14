/**
 * RÔLE : libellés et hints des champs de contexte du canvas.
 * EXPOSE : window.AgentFlowFieldLabels
 * NE PAS : lire state, appeler l’API.
 */
(function (global) {
  function humanizeFieldKey(key) {
    var map = {
      from: 'Expéditeur',
      to: 'Adresse destinataire',
      destinataire: 'Adresse destinataire',
      mail: 'Mail',
      name: 'Nom',
      intention: 'Intention',
      intentions: 'Liste d’intentions',
      subject: 'Sujet',
      text: 'Texte',
      body: 'Corps',
      messageId: 'Message-ID',
      sourceRef: 'UID / référence',
      attachments: 'Pièces jointes',
      channel: 'Canal',
      pageId: 'Page Facebook',
      loopIteration: 'Itération de boucle',
      loopContinue: 'Boucle en cours',
      loopDone: 'Boucle terminée',
      reponse_requise: 'Réponse requise',
      response: 'Réponse IA',
      result: 'Résultat numérique',
      confidence: 'Confiance',
      decision: 'Décision',
      title: 'Titre de revue',
      draftHtml: 'Brouillon HTML',
      editedText: 'Texte validé',
      editedHtml: 'HTML validé',
      today: 'Date du jour',
      date: 'Date / heure',
      'author.email': 'Email expéditeur',
      'author.name': 'Nom expéditeur',
      'metadata.accountRef': 'Compte mail',
      'metadata.mailbox': 'Dossier IMAP'
    };
    if (map[key]) return map[key];
    return String(key || '').replace(/\./g, ' · ');
  }

  function formatFieldExample(ex) {
    if (ex == null || ex === '') return '';
    if (typeof ex === 'object') {
      try { ex = JSON.stringify(ex); } catch (err) { return ''; }
    }
    var s = String(ex).replace(/\s+/g, ' ').trim();
    if (s.length > 72) s = s.slice(0, 70) + '…';
    return s;
  }

  function describeContextField(key, extra) {
    extra = extra || {};
    var map = {
      today: 'Date du jour au format AAAA-MM-JJ. Utile dans un prompt sans texte amont (ex. plantes à planter aujourd’hui).',
      date: 'Date et heure actuelles du serveur.',
      channel: 'Canal d’origine du message : mail, facebook, http, json…',
      from: 'Expéditeur ou auteur de la ligne courante (1re ligne si pas de boucle).',
      subject: 'Sujet de la ligne courante (e-mail, titre de post / commentaire).',
      text: 'Texte de la ligne courante (corps mail, commentaire, post). Un document simple = 1 ligne.',
      body: 'Corps du message, souvent identique à text.',
      messageId: 'Identifiant technique du message (IMAP, Graph, webhook…).',
      sourceRef: 'Référence source pour une action (UID mail, id Facebook…).',
      attachments: 'Liste des pièces jointes (nom, type, éventuellement URL).',
      timestamp: 'Horodatage du message d’origine.',
      instanceId: 'Identifiant de l’instance de connecteur utilisée.',
      'author.id': 'Identifiant de l’auteur sur le canal (Facebook, etc.).',
      'author.name': 'Nom affiché de l’auteur.',
      'author.email': 'Adresse e-mail de l’auteur, si le canal la fournit.',
      'metadata.accountRef': 'Compte mail utilisé (ex. support@entreprise.fr).',
      'metadata.mailbox': 'Dossier IMAP d’où vient le message (INBOX, etc.).',
      pageId: 'Identifiant de la page Facebook.',
      postId: 'Identifiant du post Facebook parent.',
      permalink_url: 'Lien public vers le post ou le commentaire.',
      created_time: 'Date de publication côté Facebook.',
      conversationId: 'Identifiant de la conversation Messenger.',
      type: 'Type d’élément (post, commentaire, mp, notification, payload…).',
      json: 'Objet JSON parsé depuis le bloc Entrées.',
      item: 'Item : la ligne courante (le mail / post en cours). Hors boucle, l’IA classe quand même tout le tableau. Dans une boucle : uniquement cette ligne.',
      items: 'Tableau entier (toutes les lignes). Utile pour une liste (intentions, digest), ou pour forcer l’IA à voir les N messages.',
      intention: 'Intention détectée par l’IA (contrat de sortie JSON).',
      confiance: 'Score de confiance renvoyé par l’IA (0–1).',
      resume: 'Résumé produit par l’IA.',
      itemsCount: 'Nombre de lignes du tableau (équivalent de {{donnees.length}}).',
      'items.length': 'Nombre de lignes du tableau.',
      'item.length': 'Nombre de lignes du tableau (alias de items.length).',
      itemIndex: 'Index de parcours dans la boucle (0 = première ligne). Mail 1 → 0, mail 2 → 1.',
      itemNumber: 'N° de ligne dans la boucle (1 = première). Mail 1 → 1, mail 2 → 2.',
      name: 'Nom de la ligne (auteur, titre…). Dans la boucle : {{donnees.name}}. Libellé d’un champ : {{donnees.sujet.name}}.',
      payload: 'Texte brut saisi ou reçu avant parsing.',
      intentions: 'Liste des intentions disponibles en base.',
      source: 'Origine de la liste (ex. intentions).',
      metadata: 'Métadonnées mappées depuis un appel HTTP.',
      title: 'Titre de la page de revue humaine (configuré sur le bloc Validation).',
      draftHtml: 'HTML du brouillon montré au validateur (contenu à relire / corriger).',
      decision: 'Choix humain après reprise : approve (validé) ou reject (refusé).',
      editedHtml: 'HTML éventuellement modifié par le validateur.',
      editedText: 'Texte éventuellement modifié par le validateur.',
      response: 'Texte produit par l’éditeur / l’IA (intention, réponse, synthèse…).',
      result: 'Résultat d’une formule arithmétique ({{prix}} * {{quantite}}).',
      intention_principale: 'Intention principale détectée dans le prompt IA.',
      success: 'Indique si l’étape précédente a réussi.',
      confidence: 'Score de confiance renvoyé par l’IA (0–1).',
      reponse_requise: 'Indique si une réponse doit être envoyée.',
      condition: 'Résultat du test : vrai, faux, ou le cas correspondant.',
      field: 'Nom du champ qui a été testé par la condition.',
      actual: 'Valeur trouvée dans le flux au moment du test.',
      loopIteration: 'Numéro du tour de boucle en cours (1, 2, 3…).',
      loopContinue: 'true s’il reste encore un tour à faire.',
      loopDone: 'true quand la boucle est terminée.',
      triggeredAt: 'Date et heure du déclenchement du flux.',
      entrepriseId: 'Identifiant de l’entreprise du flux.',
      flowId: 'Identifiant du flux en cours.',
      mode: 'Mode de déclenchement (manuel, cron, webhook…).',
      webhookInstanceId: 'Instance de connecteur liée au webhook.',
      provider: 'Connecteur utilisé par la sortie (mail, facebook…).',
      mailFlag: 'Flag IMAP après action (seen / unseen).',
      mailDeleted: 'true si le mail a été supprimé.',
      mailbox: 'Dossier IMAP actuel (après un déplacement).',
      folderUrl: 'Dossier local où les pièces jointes ont été téléchargées.',
      facebookHidden: 'true si le commentaire a été masqué.',
      facebookLiked: 'true si l’élément a été liké.',
      facebookDeleted: 'true si l’élément Facebook a été supprimé.'
    };
    var hint = String(extra.description || extra.hint || map[key] || '').trim();
    if (!hint && key.indexOf('item.') === 0) {
      var local = key.slice(5);
      hint = String(map[local] || '').trim();
      if (hint) hint = 'Ligne courante — ' + hint;
      else hint = 'Champ « ' + local + ' » de la ligne courante ({{item.' + local + '}}).';
    }
    if (!hint) {
      hint = 'Valeur « ' + (extra.label || humanizeFieldKey(key) || key) + ' » disponible dans le flux.';
    }
    var ex = formatFieldExample(extra.example);
    if (ex) hint += ' Ex. : ' + ex;
    return hint;
  }

  function normalizeContextField(entry) {
    if (!entry) return null;
    if (typeof entry === 'string') {
      return {
        key: entry,
        label: humanizeFieldKey(entry),
        hint: describeContextField(entry)
      };
    }
    if (typeof entry === 'object' && entry.key) {
      var key = String(entry.key);
      return {
        key: key,
        label: String(entry.label || humanizeFieldKey(key)),
        type: entry.type || '',
        example: entry.example,
        hint: describeContextField(key, entry)
      };
    }
    return null;
  }

  function extractBrickContextFields(brick) {
    var out = [];
    if (!brick) return out;
    function pushList(list) {
      (list || []).forEach(function(entry) {
        var f = normalizeContextField(entry);
        if (f) out.push(f);
      });
    }
    if (brick.trigger && brick.trigger.outputContext) {
      pushList(brick.trigger.outputContext.fields);
    }
    if (brick.operations) {
      Object.keys(brick.operations).forEach(function(opKey) {
        var op = brick.operations[opKey];
        if (op && op.outputMessage) pushList(op.outputMessage.fields);
      });
    }
    return out;
  }

  var api = {
    humanizeFieldKey: humanizeFieldKey,
    formatFieldExample: formatFieldExample,
    describeContextField: describeContextField,
    normalizeContextField: normalizeContextField,
    extractBrickContextFields: extractBrickContextFields
  };
  global.AgentFlowFieldLabels = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
