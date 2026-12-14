/**
 * Bulles et participants d'une discussion de projet.
 * Fichier : frontend/assets/js/agent-flow/project-chat.js
 */
(function (global) {
  const COLORS = ['#67e8f9', '#c4b5fd', '#fdba74', '#86efac', '#f9a8d4', '#93c5fd', '#fde68a'];
  const assistant = { name: 'Evdakina', role: 'Assistant personnel' };

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function colorFor(name) {
    const text = String(name || '');
    let hash = 0;
    for (let i = 0; i < text.length; i += 1) hash = (hash + text.charCodeAt(i) * (i + 1)) % COLORS.length;
    return COLORS[hash];
  }

  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return String(name || '?').slice(0, 2).toUpperCase();
  }

  function avatar(name) {
    return `<span class="project-chat-avatar" style="background:${colorFor(name)}">${escapeHtml(initials(name))}</span>`;
  }

  function clock(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  function mine(turn, self) {
    if (turn.role !== 'user') return false;
    if (turn.author && turn.author.id && self.id) return turn.author.id === self.id;
    if (turn.author && turn.author.name && self.name) return turn.author.name === self.name;
    return !turn.author;
  }

  function speakerName(turn, self, agentName) {
    if (turn.role === 'user') return (turn.author && turn.author.name) || self.name || 'Toi';
    if (turn.who === 'chat') return 'Chat';
    if (turn.who === 'Evdakina' || turn.who === 'orchestrateur') return assistant.name;
    return agentName || 'Cindy Proford';
  }

  function icon(kind) {
    const paths = kind === 'prompt'
      ? '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h4"/>'
      : '<path d="M5 6h14v9H9l-4 3z"/>';
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  }

  function debugTools(turn, index) {
    if (!turn || turn.role === 'user') return '';
    return `<span class="project-chat-debug">` +
      `<button type="button" data-ia-debug="prompt" data-ia-index="${index}" aria-label="Prompt" title="Prompt">${icon('prompt')}</button>` +
      `<button type="button" data-ia-debug="response" data-ia-index="${index}" aria-label="Réponse" title="Réponse">${icon('response')}</button>` +
      `</span>`;
  }

  function claimsHtml(turn, index) {
    const claims = Array.isArray(turn.claims) ? turn.claims : [];
    if (!claims.length) return '';
    return `<ul class="project-chat-claims">${claims.map((claim) => {
      const ok = claim.ok !== false;
      const id = escapeHtml(claim.id);
      return `<li>` +
        `<label><input type="checkbox" data-claim-ok="${id}" data-ia-index="${index}"${ok ? ' checked' : ''} title="Valider">` +
        `<span>${escapeHtml(claim.text)}</span></label>` +
        (ok
          ? ''
          : `<label class="project-chat-claim-note">En quoi cette affirmation est fausse ?` +
            `<textarea data-claim-note="${id}" data-ia-index="${index}" rows="2">${escapeHtml(claim.note || '')}</textarea></label>`) +
        `</li>`;
    }).join('')}</ul>`;
  }

  function bubble(turn, self, agentName, index) {
    const own = mine(turn, self);
    const name = speakerName(turn, self, agentName);
    const files = (turn.files || []).filter(Boolean);
    const when = turn.at ? `<time>${escapeHtml(clock(turn.at))}</time>` : '';
    const tools = debugTools(turn, index);
    const foot = when || tools ? `<p class="project-chat-foot">${when}${tools}</p>` : '';
    const claims = claimsHtml(turn, index);
    const text = claims ? '' : `<p class="project-chat-text">${escapeHtml(turn.text)}</p>`;
    return `<article class="project-chat-bubble ${own ? 'is-mine' : 'is-theirs'}">` +
      `<p class="project-chat-who"${own ? '' : ` style="color:${colorFor(name)}"`}>${escapeHtml(name)}</p>` +
      (turn.reasoning
        ? `<details class="project-chat-reason"><summary>Raisonnement</summary><p>${escapeHtml(turn.reasoning)}</p></details>`
        : '') +
      claims +
      text +
      (files.length
        ? `<p class="project-chat-files">${files.map((file) => `<button type="button" class="project-code-file-link" data-open-file="${escapeHtml(file)}">${escapeHtml(file)}</button>`).join('')}</p>`
        : '') +
      foot +
      `</article>`;
  }

  function live(liveReasoning, agentName) {
    const name = agentName || 'Cindy Proford';
    return `<article class="project-chat-bubble is-theirs">` +
      `<p class="project-chat-who">${escapeHtml(name)}</p>` +
      `<p class="project-code-kicker" data-reason-kicker>Raisonnement</p>` +
      `<p class="project-code-reason" data-reasoning>${escapeHtml(liveReasoning || '')}</p>` +
      `<p class="project-chat-text">Écriture en cours…</p>` +
      `</article>`;
  }

  function writing(agentName) {
    const name = agentName || assistant.name;
    return `<article class="project-chat-bubble is-theirs is-writing">` +
      `<p class="project-chat-who">${escapeHtml(name)}</p>` +
      `<p class="project-chat-text"><span class="project-chat-glass" aria-hidden="true"></span> Écrit…</p>` +
      `</article>`;
  }

  function thread(options) {
    const self = options.self || { name: 'Toi' };
    const agentName = options.agentName || '';
    const parts = (options.messages || []).map((turn, index) => bubble(turn, self, agentName, index));
    if (options.pending) {
      parts.push(bubble({ role: 'user', text: options.pending, author: self }, self, agentName));
      if (options.writing) parts.push(writing(agentName));
      else if (options.liveReasoning) parts.push(live(options.liveReasoning, agentName));
    }
    return parts.join('') || '<p class="project-code-empty project-chat-empty">Écris un message pour lancer la discussion.</p>';
  }

  function addPerson(people, seen, name, detail) {
    const label = String(name || '').trim();
    if (!label || seen.has(label)) return;
    seen.add(label);
    people.push({ name: label, detail });
  }

  function participants(conversation, self) {
    const people = [];
    const seen = new Set();
    const chef = !conversation || conversation.agent === 'chef-de-projet';
    addPerson(people, seen, chef ? 'Cindy Proford' : 'Programmeur', chef ? 'Chef de projet' : 'Agent');
    if (self && self.name) addPerson(people, seen, self.name, 'Toi');
    ((conversation && conversation.messages) || []).forEach((turn) => {
      if (turn.role !== 'user' || !turn.author || !turn.author.name) return;
      if (self && turn.author.name === self.name) return;
      addPerson(people, seen, turn.author.name, 'Humain');
    });
    return people;
  }

  function chips(people) {
    return (people || []).map((person) => {
      const tip = `${person.name}${person.detail ? ` — ${person.detail}` : ''}`;
      return `<span class="project-chat-chip" title="${escapeHtml(tip)}" data-tip="${escapeHtml(tip)}">` +
        avatar(person.name) +
        `</span>`;
    }).join('');
  }

  const api = { assistant, avatar, participants, chips, thread };
  global.ProjectChat = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
