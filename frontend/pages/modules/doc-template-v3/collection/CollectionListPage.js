// src/modules/editor/collections/CollectionListPage.js
import Page from '../shared/components/page/Page.js';
import ListPage from '../shared/components/listPage/ListPage.js';
import { collectionApi } from '../shared/api/CollectionApi.js?v=sat-join-2';
import { docIdOf } from './satelliteJoin.js?v=sat-join-2';

export default class CollectionListPage extends Page {
  constructor(router) {
    super(router);
    this.items = [];
  }

  async render(container) {
    console.log('📄 CollectionListPage.render appelé');
    container.innerHTML = '';

    // 1️⃣ Chargement des collections
    console.log('📤 Chargement des collections...');
    const res = await collectionApi.getAll();
    console.log('📦 Réponse getAll:', res);
    
    this.items = res.success ? res.data : [];
    console.log('📦 Collections chargées:', this.items.length);

    const listPage = new ListPage({
      title: 'Collections',
      items: this.items,
      emptyText: 'Aucune collection disponible',
      formAction: {
        placeholder: 'Rechercher...',
        buttonText: 'Créer une collection',
        onButtonClick: () => this.createCollection(),
        onInput: q => this.filter(q),
      },
      mapItemToCard: col => this.mapCollectionCard(col),
    });

    listPage.render(container);
  }

  collectionId(col) {
    return docIdOf(col && col._id);
  }

  createCollection() {
    this.navigate('/collections/create');
  }

  mapCollectionCard(col) {
    const parentId = col.satelliteParentId ? String(col.satelliteParentId) : '';
    const parent = parentId
      ? this.items.find(item => String(item._id) === parentId)
      : null;
    const satelliteBit = parent
      ? 'Satellite de ' + (parent.name || parent.slug)
      : (parentId ? 'Satellite' : '');
    return {
      title: col.name,
      subtitle: [col.description, satelliteBit].filter(Boolean).join(' · ') || col.description,
      onClick: () => this.navigate(`/collections/${this.collectionId(col)}/elements/list`),
      actions: [
        {
          label: 'Éditer',
          onClick: (e) => {
            e.stopPropagation();
            this.navigate(`/collections/edit/${this.collectionId(col)}`);
          },
        },
        {
          label: 'Supprimer',
          onClick: async (e) => {
            e.stopPropagation();
            this.deleteCollection(col);
          },
        },
      ],
    };
  }

  async deleteCollection(col) {
    if (!confirm(`Supprimer "${col.name}" ?`)) return;

    const res = await collectionApi.delete(this.collectionId(col));
    if (res.success) {
      this.items = this.items.filter(item => item._id !== col._id);
      this.render(document.querySelector('#app'));
    }
  }

  filter(query) {
    const q = query.toLowerCase();
    const filtered = this.items.filter(item =>
      item.name.toLowerCase().includes(q)
    );

    const listPage = new ListPage({
      title: 'Collections',
      items: filtered,
      emptyText: 'Aucune collection disponible',
      formAction: {
        placeholder: 'Rechercher...',
        buttonText: 'Créer une collection',
        onButtonClick: () => this.createCollection(),
        onInput: q => this.filter(q),
      },
      mapItemToCard: col => this.mapCollectionCard(col),
    });

    listPage.render(document.querySelector('#app'));
  }
}
