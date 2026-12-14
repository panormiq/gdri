// src/modules/shared/components/listPage/ListPage.js
// ⚡ Charger le CSS pour ListPage sans bundler
(function loadCSS() {
  if (!document.getElementById('listpage-styles')) {
    const link = document.createElement('link');
    link.id = 'listpage-styles';
    link.rel = 'stylesheet';
    const baseUrl = window.BASE_URL || '/';
    link.href = baseUrl + 'pages/modules/doc-template-v3/shared/components/ListPage/ListPage.css?v=badge-1';
    document.head.appendChild(link);
  }
})();
export default class ListPage {
  constructor({ title = '', items = [], sections = null, emptyText = 'Aucune donnée', mapItemToCard = null, formAction = null }) {
    this.title = title;
    this.items = items;
    this.sections = sections;
    this.emptyText = emptyText;
    this.mapItemToCard = mapItemToCard;
    this.formAction = formAction;
    this.container = null;
  }

  render(container) {
    this.container = container;

    // ⚠️ Réinitialiser le container passé
    container.innerHTML = '';

    // --- Container principal ---
    const mainDiv = document.createElement('div');
    mainDiv.className = 'listpage-container';
    container.appendChild(mainDiv);

    // --- Titre ---
    if (this.title) {
      const h1 = document.createElement('h1');
      h1.textContent = this.title;
      mainDiv.appendChild(h1);
    }

    // --- Formulaire / actions ---
    if (this.formAction) {
      const formContainer = document.createElement('div');
      formContainer.className = 'listpage-form';

      if (this.formAction.placeholder) {
        const input = document.createElement('input');
        input.placeholder = this.formAction.placeholder;
        input.oninput = e => this.formAction.onInput && this.formAction.onInput(e.target.value);
        formContainer.appendChild(input);
      }

      if (this.formAction.buttonText) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = this.formAction.buttonClass || 'btn btn-primary';
        btn.textContent = this.formAction.buttonText;
        btn.onclick = () => this.formAction.onButtonClick && this.formAction.onButtonClick();
        formContainer.appendChild(btn);
      }

      mainDiv.appendChild(formContainer);
    }

    if (Array.isArray(this.sections) && this.sections.length) {
      this.sections.forEach((section) => this.renderSection(mainDiv, section));
      return;
    }

    // --- Liste des items ---
    if (!this.items || this.items.length === 0) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'listpage-empty';
      emptyDiv.textContent = this.emptyText;
      mainDiv.appendChild(emptyDiv);
      return;
    }

    // --- Grille des cartes ---
    const grid = document.createElement('div');
    grid.className = 'listpage-grid';
    mainDiv.appendChild(grid);

    this.cardsOf(this.items).forEach((card) => grid.appendChild(card));
  }

  renderSection(mainDiv, section) {
    const block = document.createElement('section');
    block.className = 'listpage-section';
    const title = document.createElement('h2');
    title.textContent = section.title || '';
    block.appendChild(title);
    const items = section.items || [];
    if (!items.length) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'listpage-empty';
      emptyDiv.textContent = section.emptyText || this.emptyText;
      block.appendChild(emptyDiv);
      mainDiv.appendChild(block);
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'listpage-grid';
    this.cardsOf(items).forEach((card) => grid.appendChild(card));
    block.appendChild(grid);
    mainDiv.appendChild(block);
  }

  cardsOf(items) {
    const cards = [];
    (items || []).forEach(item => {
      const cardData = this.mapItemToCard ? this.mapItemToCard(item) : { title: item.name };

      const card = document.createElement('div');
      card.className = 'listpage-card';

      // ⚡ Gestion du clic sur la carte
      if (cardData.onClick) {
        card.onclick = cardData.onClick;
      }

      // Titre
      if (cardData.cardClass) card.classList.add(cardData.cardClass);

      const cardTitle = document.createElement('strong');
      cardTitle.textContent = cardData.title || '';
      card.appendChild(cardTitle);

      if (cardData.badge) {
        const badge = document.createElement('span');
        badge.className = 'listpage-card-badge';
        badge.textContent = cardData.badge;
        card.appendChild(badge);
      }

      // Subtitle
      if (cardData.subtitle) {
        const sub = document.createElement('div');
        sub.textContent = cardData.subtitle;
        card.appendChild(sub);
      }

      // Content
      if (cardData.content) {
        const contentDiv = document.createElement('pre');
        contentDiv.textContent = cardData.content;
        card.appendChild(contentDiv);
      }

      // Actions
      if (cardData.actions) {
        const actionsDiv = document.createElement('div');
        actionsDiv.className = 'listpage-card-actions';
        cardData.actions.forEach(a => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = a.className || 'btn btn-outline';
          btn.textContent = a.label;
          btn.onclick = a.onClick;
          actionsDiv.appendChild(btn);
        });
        card.appendChild(actionsDiv);
      }

      cards.push(card);
    });
    return cards;
  }
}
