/**
 * Ajoute une collection dans l'entrée d'une étape.
 * Le texte reçoit {objet collection.slug}.
 * Fichier : frontend/assets/js/agent-flow/project-workflow-collections.js
 */

(function () {
  function slugOf(item) {
    const slug = String(item && item.slug || '').trim();
    return /^[a-z0-9_-]{1,80}$/i.test(slug) ? slug : '';
  }

  function bindProjectWorkflowCollections(bag) {
    const form = bag.form;
    const pick = form.querySelector('[data-collection-pick]');
    const insert = form.querySelector('[data-collection-insert]');
    if (!pick || !insert) return;
    const url = String(bag.api || '').replace(/\/projects\/?$/, '/doc-template/collections');

    function fill(list) {
      const options = list.map((item) => {
        const slug = slugOf(item);
        if (!slug) return '';
        const name = String(item.name || slug);
        return `<option value="${bag.escapeHtml(slug)}">${bag.escapeHtml(name)}</option>`;
      }).filter(Boolean);
      pick.innerHTML = options.length
        ? `<option value="">Choisir une collection</option>${options.join('')}`
        : '<option value="">Aucune collection</option>';
      insert.disabled = !options.length;
    }

    insert.addEventListener('click', () => {
      const slug = pick.value;
      const field = form.querySelector('[name="input"]');
      if (!slug || !field) return;
      const token = `{objet collection.${slug}}`;
      const start = field.selectionStart == null ? field.value.length : field.selectionStart;
      const end = field.selectionEnd == null ? start : field.selectionEnd;
      const before = field.value.slice(0, start);
      const gap = before && !/\n$/.test(before) ? '\n' : '';
      field.value = `${before}${gap}${token}${field.value.slice(end)}`;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      const caret = before.length + gap.length + token.length;
      field.focus();
      field.setSelectionRange(caret, caret);
    });

    fetch(url, { headers: bag.headers(false) })
      .then((response) => response.json().catch(() => ({})))
      .then((body) => fill(Array.isArray(body.data) ? body.data : []))
      .catch(() => {
        pick.innerHTML = '<option value="">Collections indisponibles</option>';
        insert.disabled = true;
      });
  }

  window.bindProjectWorkflowCollections = bindProjectWorkflowCollections;
}());
