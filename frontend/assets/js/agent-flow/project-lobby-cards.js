/**
 * Largeur des cartes de discussion.
 * Seule, ou s'il y a la place : maximum.
 * À plusieurs : on réduit jusqu'au minimum, puis au format compact.
 * En dessous, la rangée défile.
 * Fichier : frontend/assets/js/agent-flow/project-lobby-cards.js
 */
(function (global) {
  const WIDTH = { max: 720, min: 420, compact: 260 };

  function cardSpan(count, available, gap) {
    const space = Math.max(0, available - (gap || 0) * Math.max(0, count - 1));
    if (count <= 0) return { width: 0, scroll: false, compact: false };
    if (count === 1) return { width: Math.min(WIDTH.max, space), scroll: false, compact: false };
    if (space >= count * WIDTH.max) return { width: WIDTH.max, scroll: false, compact: false };
    if (space >= count * WIDTH.min) return { width: Math.floor(space / count), scroll: false, compact: false };
    if (space >= count * WIDTH.compact) {
      return { width: Math.floor(space / count), scroll: false, compact: true };
    }
    return { width: WIDTH.compact, scroll: true, compact: true };
  }

  function fit(box) {
    if (!box) return;
    const cards = [...box.children].filter((node) => node.hasAttribute && node.hasAttribute('data-lobby-zone'));
    if (!cards.length || box.clientWidth < 80) return;
    const style = getComputedStyle(box);
    const pad = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    const gap = parseFloat(style.columnGap || style.gap) || 0;
    const next = cardSpan(cards.length, box.clientWidth - pad, gap);
    box.classList.toggle('is-scroll', next.scroll);
    const px = `${next.width}px`;
    cards.forEach((card) => {
      card.style.flex = `0 0 ${px}`;
      card.style.width = px;
      card.style.minWidth = px;
      card.style.maxWidth = px;
      card.classList.toggle('is-compact', next.compact);
    });
  }

  function clearDrag(box) {
    box.querySelectorAll('.is-dragging, .is-drop').forEach((node) => {
      node.classList.remove('is-dragging', 'is-drop');
    });
  }

  function watch(box, onMove) {
    let fromKey = '';
    box.addEventListener('dragstart', (event) => {
      const handle = event.target.closest('[data-lobby-drag]');
      const card = handle && handle.closest('[data-lobby-zone]');
      if (!handle || !card) return;
      fromKey = card.getAttribute('data-lobby-zone') || '';
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', fromKey);
      card.classList.add('is-dragging');
      if (event.dataTransfer.setDragImage) event.dataTransfer.setDragImage(card, 28, 24);
    });
    box.addEventListener('dragover', (event) => {
      if (!fromKey) return;
      const card = event.target.closest('[data-lobby-zone]');
      if (!card) return;
      event.preventDefault();
      box.querySelectorAll('.is-drop').forEach((node) => node.classList.remove('is-drop'));
      if (card.getAttribute('data-lobby-zone') !== fromKey) card.classList.add('is-drop');
    });
    box.addEventListener('drop', (event) => {
      const card = event.target.closest('[data-lobby-zone]');
      const toKey = card ? card.getAttribute('data-lobby-zone') : '';
      event.preventDefault();
      if (fromKey && toKey && fromKey !== toKey && onMove) onMove(fromKey, toKey);
      fromKey = '';
      clearDrag(box);
    });
    box.addEventListener('dragend', () => {
      fromKey = '';
      clearDrag(box);
    });
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => fit(box));
      observer.observe(box);
    }
  }

  const api = { WIDTH, cardSpan, fit, watch };
  global.ProjectLobbyCards = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
