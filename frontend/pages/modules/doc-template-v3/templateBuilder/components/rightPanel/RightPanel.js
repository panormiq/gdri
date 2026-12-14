// src/modules/editor/templateBuilder/components/rightPanel/RightPanel.js
import CollectionsTab from './CollectionsTab.js?v=coll-meta-4';
import SectionTab from './SectionTab.js';
import LayoutTab from './LayoutTab.js';
import ImageTab from './ImageTab.js';
import ContractTab, { rightPanelTabIds } from './ContractTab.js?v=3';

// Charger le CSS
(function loadCSS() {
  if (!document.getElementById('right-panel-styles')) {
    const link = document.createElement('link');
    link.id = 'right-panel-styles';
    link.rel = 'stylesheet';
    const baseUrl = window.BASE_URL || '/';
    link.href = baseUrl + 'pages/modules/doc-template-v3/templateBuilder/components/rightPanel/RightPanel.css';
    document.head.appendChild(link);
  }
})();

export default class RightPanel {
  constructor({ template, onTemplateChange, onFieldDrop }) {
    this.template = template;
    this.onTemplateChange = onTemplateChange;
    this.onFieldDrop = onFieldDrop;
    this.currentTab = rightPanelTabIds(template)[0] || 'collections';
    this.currentSectionId = null;
    
    this.contractTab = null;
    this.collectionsTab = null;
    this.sectionTab = null;
    this.layoutTab = null;
    this.imageTab = null;
  }

  render(container) {
    this.container = container;
    this.container.className = 'right-panel';
    this.container.innerHTML = '';

    // Container flex pour onglets verticaux + contenu
    const mainContainer = document.createElement('div');
    mainContainer.className = 'right-panel-main';

    // Onglets verticaux (à gauche)
    const tabsContainer = document.createElement('div');
    tabsContainer.className = 'right-panel-tabs';
    const labels = {
      contract: 'Contrat',
      collections: 'Collections',
      section: 'Section',
      layout: 'Mise en page',
      image: 'Image'
    };
    this.tabIds = rightPanelTabIds(this.template);
    this.tabIds.forEach((id, i) => {
      const btn = document.createElement('button');
      btn.className = 'right-panel-tab' + (i === 0 ? ' active' : '');
      btn.textContent = labels[id] || id;
      btn.onclick = () => this.switchTab(id);
      tabsContainer.appendChild(btn);
    });
    mainContainer.appendChild(tabsContainer);

    // Contenu des onglets (à droite)
    this.contentContainer = document.createElement('div');
    this.contentContainer.className = 'right-panel-content';
    mainContainer.appendChild(this.contentContainer);

    this.container.appendChild(mainContainer);

    // Initialiser les onglets
    this.contractTab = new ContractTab({
      template: this.template,
      onFieldDrop: this.onFieldDrop
    });

    this.collectionsTab = new CollectionsTab({
      template: this.template,
      onFieldDrop: this.onFieldDrop,
      onTemplateChange: (changes) => this.onTemplateChange(changes)
    });
    
    this.sectionTab = new SectionTab({
      template: this.template,
      currentSectionId: this.currentSectionId,
      onSectionChange: (changes) => this.onSectionChange(changes)
    });
    
    this.layoutTab = new LayoutTab({
      template: this.template,
      onTemplateChange: (changes) => this.onTemplateChange(changes)
    });
    
    this.imageTab = new ImageTab({
      template: this.template,
      onTemplateChange: (changes) => this.onTemplateChange(changes)
    });

    // Afficher l'onglet par défaut
    this.switchTab(this.tabIds[0] || 'collections');
  }

  switchTab(tabName) {
    this.currentTab = tabName;
    
    // Mettre à jour les boutons d'onglets
    const tabs = this.container.querySelectorAll('.right-panel-tab');
    tabs.forEach(tab => tab.classList.remove('active'));
    
    const tabButtons = this.container.querySelectorAll('.right-panel-tab');
    const ids = this.tabIds || rightPanelTabIds(this.template);
    const tabIndex = ids.indexOf(tabName);
    if (tabButtons[tabIndex]) {
      tabButtons[tabIndex].classList.add('active');
    }

    this.contentContainer.innerHTML = '';
    
    switch (tabName) {
      case 'contract':
        this.contractTab.render(this.contentContainer);
        break;
      case 'collections':
        this.collectionsTab.render(this.contentContainer);
        break;
      case 'section':
        this.sectionTab.render(this.contentContainer);
        break;
      case 'layout':
        this.layoutTab.render(this.contentContainer);
        break;
      case 'image':
        this.imageTab.render(this.contentContainer);
        break;
    }
  }

  onSectionChange(changes) {
    if (this.onTemplateChange) {
      this.onTemplateChange(changes);
    }
  }

  setCurrentSection(sectionId) {
    this.currentSectionId = sectionId;
    if (this.sectionTab) {
      this.sectionTab.setCurrentSection(sectionId);
      if (this.currentTab === 'section') {
        this.sectionTab.render(this.contentContainer);
      }
    }
  }

  setTemplate(template) {
    this.template = template;
    if (this.contractTab) {
      this.contractTab.setTemplate(template);
    }
    if (this.collectionsTab) {
      this.collectionsTab.setTemplate(template);
    }
    if (this.sectionTab) {
      this.sectionTab.setTemplate(template);
    }
    if (this.imageTab) {
      this.imageTab.setTemplate(template);
    }
  }
}

