import Page from '../shared/components/page/Page.js';
import { collectionElementApi } from '../shared/api/CollectionElementApi.js';
import FieldRenderer from '../shared/components/fieldBuilder/FieldRenderer.js';
import {
  elementIdOf,
  parentElementIdOf,
  elementFieldValue,
  formatElementValue,
  elementTitle
} from './satelliteJoin.js?v=sat-join-2';

export default class CollectionElementManagePage extends Page {
  constructor(router, params = {}) {
    super();
    this.router = router;

    this.collectionData = params.collection || null;
    this.collectionId = this.collectionData?._id || null;
    this.fields = this.collectionData?.fields || [];
    this.parentCollection = params.parentCollection || null;
    this.parentElement = params.parentElement || null;

    const elementFromParams = (params.elements && params.elements.length > 0)
      ? params.elements[0]
      : null;

    this.dataId = elementFromParams?._id ? String(elementFromParams._id) : null;
    this.parentElementId = String(
      params.parentElementId
      || parentElementIdOf(elementFromParams)
      || elementIdOf(this.parentElement)
      || ''
    );

    if (this.dataId && elementFromParams) {
      const { _id, ...elementDataWithoutId } = elementFromParams;
      this.elementData = { ...elementDataWithoutId };
    } else {
      this.elementData = {};
    }
  }

  isSatellite() {
    return !!(this.collectionData && this.collectionData.satelliteParentId && this.parentCollection);
  }

  payload() {
    const values = this.elementData.values || this.elementData;
    const data = { ...(values && typeof values === 'object' ? values : {}) };
    delete data._id;
    delete data.createdAt;
    delete data.updatedAt;
    if (this.parentElementId) data.parentElementId = this.parentElementId;
    return data;
  }

  async render(container) {
    container.innerHTML = '';
    this.loadStyles();

    const pageContainer = document.createElement('div');
    pageContainer.className = 'collection-element-manage-page';
    container.appendChild(pageContainer);

    const title = document.createElement('h1');
    if (this.isSatellite() && this.parentElement) {
      title.textContent = (this.dataId ? 'Colonnes satellite — ' : 'Renseigner le satellite — ')
        + elementTitle(this.parentElement, this.parentCollection.fields);
    } else {
      title.textContent = this.dataId ? "Modifier l'élément" : "Créer un élément";
    }
    pageContainer.appendChild(title);

    this.renderParentValues(pageContainer);

    for (const field of this.fields) {
      const fieldContainer = document.createElement('div');
      fieldContainer.className = 'field-container';
      pageContainer.appendChild(fieldContainer);

      let fieldValue = null;
      if (this.elementData.values && this.elementData.values[field.name] !== undefined) {
        fieldValue = this.elementData.values[field.name];
      } else if (this.elementData[field.name] !== undefined) {
        fieldValue = this.elementData[field.name];
      } else {
        fieldValue = field.defaultValue ?? null;
      }

      const renderer = new FieldRenderer({
        field,
        value: fieldValue,
        onChange: (val) => {
          if (!this.elementData.values) {
            this.elementData.values = {};
          }
          this.elementData.values[field.name] = val;
        },
        collectionId: this.collectionId
      });

      await renderer.render(fieldContainer);
    }

    const saveBtn = document.createElement('button');
    saveBtn.textContent = this.dataId ? 'Mettre à jour' : 'Créer';
    saveBtn.classList.add('btn', 'btn-primary');
    saveBtn.addEventListener('click', async () => {
      try {
        let res;
        const data = this.payload();
        if (this.dataId) {
          res = await collectionElementApi.update(
            String(this.collectionId),
            String(this.dataId),
            data
          );
        } else {
          res = await collectionElementApi.create(this.collectionId, data);
        }

        if (res.success) {
          alert('Élément enregistré avec succès !');
          this.router.navigate(`/collections/${this.collectionId}/elements/list`);
        } else {
          alert("Erreur lors de l'enregistrement : " + res.error);
        }
      } catch (err) {
        console.error(err);
        alert('Erreur inattendue !');
      }
    });

    pageContainer.appendChild(saveBtn);
  }

  renderParentValues(pageContainer) {
    if (!this.parentCollection || !this.parentElement) return;

    const parentName = this.parentCollection.name || this.parentCollection.slug || 'parent';
    const group = document.createElement('fieldset');
    group.className = 'collection-parent-group';

    const legend = document.createElement('legend');
    legend.textContent = 'Parent — ' + parentName;
    group.appendChild(legend);

    const hint = document.createElement('p');
    hint.className = 'collection-satellite-hint';
    hint.textContent = 'Valeurs de la fiche parente. Elles ne sont pas éditables ici.';
    group.appendChild(hint);

    const fields = Array.isArray(this.parentCollection.fields) ? this.parentCollection.fields : [];
    if (!fields.length) {
      const empty = document.createElement('p');
      empty.className = 'collection-parent-empty';
      empty.textContent = 'Aucun champ sur le parent.';
      group.appendChild(empty);
      pageContainer.appendChild(group);
      return;
    }

    const dl = document.createElement('dl');
    dl.className = 'collection-parent-values';
    fields.forEach((field) => {
      const dt = document.createElement('dt');
      dt.textContent = field.label || field.name || field.key || '';
      const dd = document.createElement('dd');
      const raw = elementFieldValue(this.parentElement, field.name || field.key);
      dd.textContent = formatElementValue(raw) || '—';
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
    group.appendChild(dl);
    pageContainer.appendChild(group);
  }

  loadStyles() {
    if (!document.getElementById('collection-element-manage-page-styles')) {
      const link = document.createElement('link');
      link.id = 'collection-element-manage-page-styles';
      link.rel = 'stylesheet';
      const baseUrl = window.BASE_URL || '/';
      link.href = baseUrl + 'pages/modules/doc-template-v3/collection/CollectionElementManagePage.css?v=sat-join-1';
      document.head.appendChild(link);
    }
  }
}
