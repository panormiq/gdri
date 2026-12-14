import Page from '../shared/components/page/Page.js';
import ListPage from '../shared/components/listPage/ListPage.js';
import { collectionElementApi } from '../shared/api/CollectionElementApi.js';
import {
  elementIdOf,
  elementTitle,
  elementSubtitle,
  joinSatelliteRows
} from './satelliteJoin.js?v=sat-join-2';

export default class CollectionElementsPage extends Page {
  constructor(router, params = {}) {
    super(router);
    this.collection = params.collection;
    this.elements = params.elements || [];
    this.parentCollection = params.parentCollection || null;
    this.parentElements = params.parentElements || [];
    this.types = params.types || null;
    this.listHost = null;
  }

  isSatellite() {
    return !!(this.collection && this.collection.satelliteParentId);
  }

  listRows() {
    if (this.isSatellite()) {
      if (!this.parentCollection) return [];
      return joinSatelliteRows(this.parentElements, this.elements);
    }
    return (this.elements || []).map((el) => ({
      parent: null,
      satellite: el,
      parentId: ''
    }));
  }

  async render(container) {
    container.innerHTML = '';
    this.listHost = container;
    this.renderList(container, this.listRows());
  }

  renderList(container, rows) {
    const satellite = this.isSatellite();
    const parentName = this.parentCollection
      ? (this.parentCollection.name || this.parentCollection.slug)
      : '';
    const listPage = new ListPage({
      title: satellite && parentName
        ? (this.collection.name + ' · ' + parentName)
        : this.collection.name,
      items: rows,
      emptyText: satellite
        ? (this.parentCollection
          ? ('Aucune entrée sur le parent « ' + parentName + ' ».')
          : 'Collection parente introuvable.')
        : 'Aucun element disponible',
      formAction: {
        placeholder: 'Rechercher...',
        buttonText: satellite ? '' : 'Ajouter un element',
        onButtonClick: () => this.navigate(`/collections/${this.collection._id}/elements/`),
        onInput: (q) => this.filter(q)
      },
      mapItemToCard: (row) => this.mapRowCard(row)
    });
    listPage.render(container);
  }

  mapRowCard(row) {
    const collectionId = elementIdOf(this.collection);
    if (this.isSatellite()) {
      const parent = row.parent;
      const sat = row.satellite;
      const title = elementTitle(parent, (this.parentCollection && this.parentCollection.fields) || []);
      const parentSub = elementSubtitle(parent, (this.parentCollection && this.parentCollection.fields) || []);
      const satHint = sat ? 'Colonnes satellite renseignées' : 'Pas encore de colonnes satellite';
      const actions = [
        {
          label: 'Éditer',
          className: 'btn btn-outline',
          onClick: (e) => {
            e.stopPropagation();
            this.openSatelliteRow(row);
          }
        }
      ];
      if (sat) {
        actions.push({
          label: 'Supprimer',
          className: 'btn btn-outline',
          onClick: (e) => {
            e.stopPropagation();
            this.deleteSatelliteRow(row);
          }
        });
      }
      return {
        title,
        badge: sat ? 'Satellite' : '',
        subtitle: [parentSub, satHint].filter(Boolean).join(' · '),
        onClick: () => this.openSatelliteRow(row),
        actions
      };
    }

    const el = row.satellite;
    const title = elementTitle(el, this.collection.fields);
    const subtitle = elementSubtitle(el, this.collection.fields);
    const elementId = elementIdOf(el);
    return {
      title,
      subtitle,
      onClick: () => this.navigate(`/collections/${collectionId}/elements/${elementId}`),
      actions: [
        {
          label: 'Éditer',
          className: 'btn btn-outline',
          onClick: (e) => {
            e.stopPropagation();
            this.navigate(`/collections/${collectionId}/elements/${elementId}`);
          }
        },
        {
          label: 'Supprimer',
          className: 'btn btn-outline',
          onClick: (e) => {
            e.stopPropagation();
            this.deleteElement(el);
          }
        }
      ]
    };
  }

  openSatelliteRow(row) {
    const collectionId = elementIdOf(this.collection);
    if (row.satellite) {
      this.navigate(`/collections/${collectionId}/elements/${elementIdOf(row.satellite)}`);
      return;
    }
    this.navigate(`/collections/${collectionId}/elements/for/${row.parentId}`);
  }

  filter(query) {
    const q = String(query || '').toLowerCase().trim();
    const rows = this.listRows().filter((row) => {
      if (!q) return true;
      const el = this.isSatellite() ? row.parent : row.satellite;
      const fields = this.isSatellite()
        ? ((this.parentCollection && this.parentCollection.fields) || [])
        : (this.collection.fields || []);
      const title = elementTitle(el, fields).toLowerCase();
      const sub = elementSubtitle(el, fields).toLowerCase();
      return title.includes(q) || sub.includes(q);
    });
    this.renderList(this.listHost || document.querySelector('#app-content') || document.querySelector('#app'), rows);
  }

  async deleteSatelliteRow(row) {
    if (!row.satellite) {
      alert('Rien à supprimer ici : la ligne vient du parent.');
      return;
    }
    const label = elementTitle(row.parent, this.parentCollection.fields);
    if (!confirm('Supprimer les colonnes satellite de « ' + label + ' » ?')) return;
    const res = await collectionElementApi.delete(this.collection._id, row.satellite._id);
    if (res.success) {
      this.elements = this.elements.filter((e) => elementIdOf(e) !== elementIdOf(row.satellite));
      this.render(this.listHost);
    } else {
      alert(res.error || 'Erreur lors de la suppression');
    }
  }

  async deleteElement(el) {
    if (!confirm('Supprimer « ' + elementTitle(el, this.collection.fields) + ' » ?')) return;
    const res = await collectionElementApi.delete(this.collection._id, el._id);
    if (res.success) {
      this.elements = this.elements.filter((e) => elementIdOf(e) !== elementIdOf(el));
      this.render(this.listHost);
    } else {
      alert(res.error || 'Erreur lors de la suppression');
    }
  }
}
