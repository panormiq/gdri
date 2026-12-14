/**
 * Ouvre le prompt envoyé ou la réponse reçue, depuis la bulle de l'IA.
 * Fichier : frontend/assets/js/agent-flow/project-prompts.js
 */
(function (global) {
  let viewing = { title: '', text: '' };

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function pageHtml(title, text) {
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' +
      escapeHtml(title || 'Prompt') +
      '</title><style>html,body{margin:0;background:#fff;color:#111}pre{margin:0;padding:24px;white-space:pre-wrap;word-break:break-word;font:15px/1.5 ui-monospace,Consolas,monospace}</style></head><body><pre>' +
      escapeHtml(text) +
      '</pre></body></html>';
  }

  function viewOf(turn, kind) {
    if (kind === 'response') {
      return { title: 'Réponse', text: String((turn && (turn.response || turn.text)) || '') };
    }
    return { title: 'Prompt', text: String((turn && turn.prompt) || '') };
  }

  function modal() {
    let box = document.getElementById('projectPromptModal');
    if (box) return box;
    box = document.createElement('div');
    box.id = 'projectPromptModal';
    box.className = 'project-prompt-modal';
    box.hidden = true;
    box.innerHTML = '<div class="project-prompt-dialog" role="dialog" aria-modal="true" aria-labelledby="projectPromptTitle">' +
      '<header><h3 id="projectPromptTitle">Prompt</h3>' +
      '<button type="button" data-prompt-tab>Nouvel onglet</button>' +
      '<button type="button" data-prompt-close aria-label="Fermer">×</button></header>' +
      '<pre data-prompt-body></pre></div>';
    box.addEventListener('click', (event) => {
      if (event.target === box || event.target.closest('[data-prompt-close]')) {
        close();
        return;
      }
      if (event.target.closest('[data-prompt-tab]')) openTab();
    });
    document.body.appendChild(box);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !box.hidden) close();
    });
    return box;
  }

  function open(title, text) {
    viewing = { title: title || 'Prompt', text: String(text || '') };
    const box = modal();
    box.querySelector('#projectPromptTitle').textContent = viewing.title;
    box.querySelector('[data-prompt-body]').textContent = viewing.text;
    box.hidden = false;
  }

  function close() {
    const box = document.getElementById('projectPromptModal');
    if (box) box.hidden = true;
  }

  function openTab() {
    const html = pageHtml(viewing.title, viewing.text);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const tab = window.open(url, '_blank');
    if (!tab) {
      URL.revokeObjectURL(url);
      const fallback = window.open('', '_blank');
      if (!fallback) return;
      fallback.document.open();
      fallback.document.write(html);
      fallback.document.close();
      return;
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  const api = { viewOf, pageHtml, open, close };
  global.ProjectPrompts = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
