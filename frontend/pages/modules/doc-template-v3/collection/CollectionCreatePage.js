// src/modules/editor/collection/CollectionCreatePage.js
import Page from '../shared/components/page/Page.js';
import SchemaForm from '../shared/components/schemaForm/SchemaForm.js';
import FieldBuilder from '../shared/components/fieldBuilder/FieldBuilder.js?v=display-1';
import ListPage from '../shared/components/listPage/ListPage.js';
import { collectionApi } from '../shared/api/CollectionApi.js?v=sat-join-2';
import { docIdOf } from './satelliteJoin.js?v=sat-join-2';

/* ----------------------------------------
   Utils
----------------------------------------- */
function slugify(text) {
  return text
    .toString()
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

/* ----------------------------------------
   Page
----------------------------------------- */
export default class CollectionCreatePage extends Page {
  constructor(router, params = {}) {
    super();
    this.router = router;
    
    // 🆔 édition si collection passée
    this.collectionData = params || null;
    this.collectionId = docIdOf(this.collectionData && this.collectionData._id) || null;

    this.satelliteParentId = docIdOf(
      this.collectionData && this.collectionData.satelliteParentId
    );
    this.catalogCollections = [];

    // Core
    this.collectionCoreData = this.collectionData
      ? {
          name: this.collectionData.name,
          description: this.collectionData.description,
          tags: (this.collectionData.tags || []).join(', ')
        }
      : {};

    // Fields
    this.fields = Array.isArray(this.collectionData?.fields)
      ? [...this.collectionData.fields]
      : [];
        console.log("fields recu", this.fields)
    // Schemas
    this.collectionCoreSchema = null;
    this.fieldTypesData = null;

    // UI state
    this.fieldsContainer = null;
    this.parentFieldsContainer = null;
    this.parentCollection = null;
    this.activeFieldBuilder = null;
    this.collectionForm = null;
  }

  /* ----------------------------------------
     Render
  ----------------------------------------- */
  async render(container) {
    container.innerHTML = '';

    // Charger le CSS
    this.loadStyles();

    // Container principal avec classe CSS
    const pageContainer = document.createElement('div');
    pageContainer.className = 'collection-create-page';
    container.appendChild(pageContainer);

    await this.loadSchemas();

    const header = document.createElement('div');
    header.className = 'collection-create-header';

    const title = document.createElement('h1');
    title.textContent = this.collectionId
      ? 'Modifier la collection'
      : 'Créer une collection';
    header.appendChild(title);

    const actions = document.createElement('div');
    actions.className = 'collection-create-header-actions';
    const satBtn = document.createElement('button');
    satBtn.type = 'button';
    satBtn.className = 'btn btn-primary';
    satBtn.textContent = 'Créer un satellite';
    satBtn.title = 'Nouvelle collection : colonnes en plus de celle-ci (jointure 1-1).';
    satBtn.onclick = (e) => {
      e.preventDefault();
      this.createSatellite();
    };
    actions.appendChild(satBtn);
    header.appendChild(actions);
    pageContainer.appendChild(header);

    this.renderCollectionCoreForm(pageContainer);
    this.renderFieldSection(pageContainer);
    this.renderSubmitButton(pageContainer);
  }

  /* ----------------------------------------
     Load Styles
  ----------------------------------------- */
  loadStyles() {
    if (!document.getElementById('collection-create-page-styles')) {
      const link = document.createElement('link');
      link.id = 'collection-create-page-styles';
      link.rel = 'stylesheet';
      const baseUrl = window.BASE_URL || '/';
      link.href = baseUrl + 'pages/modules/doc-template-v3/collection/CollectionCreatePage.css?v=table-badge-1';
      document.head.appendChild(link);
    }
  }

  /* ----------------------------------------
     Schemas
  ----------------------------------------- */
  async loadSchemas() {
    const coreRes = await collectionApi.getCore();
    const typesRes = await collectionApi.getFieldTypes();

    console.log('📦 Core response:', coreRes);
    console.log('📦 Types response:', typesRes);

    this.collectionCoreSchema = coreRes.success ? coreRes.data.core : {};
    this.fieldTypesData = typesRes.success ? typesRes.data : {};
    const listRes = await collectionApi.getAll();
    this.catalogCollections = listRes.success && Array.isArray(listRes.data) ? listRes.data : [];
    await this.refreshParentCollection();

    console.log('📦 collectionCoreSchema:', this.collectionCoreSchema);
    console.log('📦 fieldTypesData:', this.fieldTypesData);
    console.log('📦 fieldTypesData.coreFields:', this.fieldTypesData?.coreFields);
    console.log('📦 fieldTypesData.baseTypes:', this.fieldTypesData?.baseTypes);
    console.log('📦 fieldTypesData.types:', this.fieldTypesData?.types);
  }

  /* ----------------------------------------
     Core form
  ----------------------------------------- */
  renderCollectionCoreForm(container) {
    const section = document.createElement('section');
    section.className = 'collection-core-form';

    console.log('📝 Rendu du formulaire core avec schema:', this.collectionCoreSchema);
    console.log('📝 Valeurs initiales:', this.collectionCoreData);

    if (!this.collectionCoreSchema || Object.keys(this.collectionCoreSchema).length === 0) {
      console.warn('⚠️ collectionCoreSchema est vide ou non défini');
      const warning = document.createElement('div');
      warning.className = 'warning';
      warning.textContent = '⚠️ Les champs de base ne sont pas chargés. Veuillez rafraîchir la page.';
      warning.style.color = 'orange';
      warning.style.padding = '1rem';
      warning.style.border = '1px solid orange';
      warning.style.borderRadius = '4px';
      warning.style.marginBottom = '1rem';
      section.appendChild(warning);
    }

    this.collectionForm = new SchemaForm({
      schema: this.collectionCoreSchema,
      values: this.collectionCoreData,
      onChange: data => {
        console.log('📝 Core form data changed:', data);
        this.collectionCoreData = data;
      }
    });

    this.collectionForm.render(section);
    this.renderSatelliteParentField(section);
    container.appendChild(section);
  }

  collectionOptionId(col) {
    return col && col._id != null ? String(col._id) : '';
  }

  resolveParentCollection() {
    const id = String(this.satelliteParentId || '').trim();
    this.parentCollection = id
      ? (this.catalogCollections || []).find((col) => this.collectionOptionId(col) === id) || null
      : null;
  }

  async refreshParentCollection() {
    this.resolveParentCollection();
    const id = String(this.satelliteParentId || '').trim();
    if (id && !this.parentCollection) {
      const res = await collectionApi.getById(id);
      if (res.success && res.data) this.parentCollection = res.data;
    }
    this.renderParentFieldsGroup();
  }

  parentFields() {
    return Array.isArray(this.parentCollection && this.parentCollection.fields)
      ? this.parentCollection.fields
      : [];
  }

  fieldTypeLabel(field) {
    const catalog = this.fieldTypesData && this.fieldTypesData.types
      ? this.fieldTypesData.types
      : {};
    if (field.type && catalog[field.type]) return catalog[field.type].label;
    if (field.uiType && catalog[field.uiType]) return catalog[field.uiType].label;
    const types = this.fieldTypesData && this.fieldTypesData.types
      ? Object.values(this.fieldTypesData.types)
      : [];
    const match = types.find((t) => t.typeRef === field.typeRef);
    const base = (match && match.label) || field.uiType || field.typeRef || '';
    return base;
  }

  parentChoices() {
    const self = String(this.collectionId || '');
    return (this.catalogCollections || []).filter((col) => {
      const id = this.collectionOptionId(col);
      return id && id !== self;
    });
  }

  renderSatelliteParentField(section) {
    const wrap = document.createElement('div');
    wrap.className = 'form-field collection-satellite-parent';

    const label = document.createElement('label');
    label.setAttribute('for', 'collectionSatelliteParent');
    label.textContent = 'Satellite parent (optionnel)';
    wrap.appendChild(label);

    const select = document.createElement('select');
    select.id = 'collectionSatelliteParent';
    const none = document.createElement('option');
    none.value = '';
    none.textContent = '— Aucun (collection de base) —';
    select.appendChild(none);

    this.parentChoices().forEach((col) => {
      const opt = document.createElement('option');
      opt.value = this.collectionOptionId(col);
      opt.textContent = col.name || col.slug || opt.value;
      if (opt.value === this.satelliteParentId) opt.selected = true;
      select.appendChild(opt);
    });

    select.onchange = () => {
      this.satelliteParentId = String(select.value || '').trim();
      this.refreshParentCollection();
      this.renderFieldsList();
    };
    wrap.appendChild(select);

    const hint = document.createElement('p');
    hint.className = 'collection-satellite-hint';
    hint.textContent = 'Si renseigné, cette collection ajoute des colonnes à la parente (1-1), pas des sous-lignes dans chaque fiche.';
    wrap.appendChild(hint);

    section.appendChild(wrap);
  }

  async createSatellite() {
    if (!this.collectionId) {
      alert('Enregistrez d’abord la collection, puis créez un satellite.');
      return;
    }
    const core = this.collectionForm && this.collectionForm.getValues
      ? this.collectionForm.getValues()
      : this.collectionCoreData;
    const parentName = String((core && core.name) || this.collectionData?.name || 'collection').trim();
    const suggested = parentName + ' — satellite';
    const name = window.prompt('Nom du satellite (colonnes liées à « ' + parentName + ' »)', suggested);
    if (!name || !String(name).trim()) return;

    const payload = {
      name: String(name).trim(),
      slug: slugify(name),
      description: 'Satellite de ' + parentName + ' : colonnes en plus, une ligne par ligne parente.',
      tags: ['satellite'],
      fields: [],
      satelliteParentId: docIdOf(this.collectionId)
    };
    const res = await collectionApi.create(payload);
    if (!res.success || !res.data || !res.data._id) {
      alert(res.error || res.message || 'Impossible de créer le satellite.');
      return;
    }
    this.navigate('/collections/edit/' + encodeURIComponent(docIdOf(res.data._id)));
  }

  /* ----------------------------------------
     Fields
  ----------------------------------------- */
  renderFieldSection(container) {
    const section = document.createElement('section');
    const h2 = document.createElement('h2');
    h2.textContent = 'Champs dynamiques';
    section.appendChild(h2);

    this.parentFieldsContainer = document.createElement('div');
    this.parentFieldsContainer.className = 'collection-parent-fields';
    section.appendChild(this.parentFieldsContainer);
    this.renderParentFieldsGroup();

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.textContent = 'Ajouter un champ';
    addBtn.className = 'btn btn-primary';
    addBtn.onclick = (e) => {
      e.preventDefault();
      console.log('🔘 Bouton "Ajouter un champ" cliqué');
      console.log('📦 fieldTypesData disponible:', !!this.fieldTypesData);
      console.log('📦 coreFields disponible:', !!this.fieldTypesData?.coreFields);
      
      if (!this.fieldTypesData || !this.fieldTypesData.coreFields) {
        alert('Erreur: Les données de types de champs ne sont pas chargées. Veuillez rafraîchir la page.');
        console.error('❌ fieldTypesData ou coreFields manquant:', {
          fieldTypesData: this.fieldTypesData,
          coreFields: this.fieldTypesData?.coreFields
        });
        return;
      }
      
      this.openFieldBuilder({
        onSave: field => {
          console.log('💾 Champ sauvegardé:', field);
          this.fields.push(field);
          this.renderFieldsList();
        }
      });
    };

    section.appendChild(addBtn);

    this.fieldsContainer = document.createElement('div');
    this.fieldsContainer.className = 'fields-container';
    section.appendChild(this.fieldsContainer);

    container.appendChild(section);

    this.renderFieldsList();
  }

  renderParentFieldsGroup() {
    const wrap = this.parentFieldsContainer;
    if (!wrap) return;

    wrap.innerHTML = '';
    if (!this.satelliteParentId) {
      wrap.hidden = true;
      return;
    }

    wrap.hidden = false;
    const parentName = (this.parentCollection && (this.parentCollection.name || this.parentCollection.slug))
      || 'collection parente';

    const group = document.createElement('fieldset');
    group.className = 'collection-parent-group';

    const legend = document.createElement('legend');
    legend.textContent = 'Groupe parent — ' + parentName;
    group.appendChild(legend);

    const hint = document.createElement('p');
    hint.className = 'collection-satellite-hint';
    hint.textContent = 'Champs copiés de la collection parente. Ils ne sont pas éditables ici.';
    group.appendChild(hint);

    const fields = this.parentFields();
    if (!fields.length) {
      const empty = document.createElement('p');
      empty.className = 'collection-parent-empty';
      empty.textContent = 'Aucun champ sur le parent.';
      group.appendChild(empty);
      wrap.appendChild(group);
      return;
    }

    const grid = document.createElement('div');
    grid.className = 'listpage-grid collection-parent-grid';
    fields.forEach((field) => {
      const card = document.createElement('div');
      card.className = 'listpage-card is-readonly';
      const title = document.createElement('strong');
      title.textContent = field.label || field.name || '';
      card.appendChild(title);
      if (field.table) {
        const badge = document.createElement('span');
        badge.className = 'listpage-card-badge';
        badge.textContent = 'Tableau';
        card.appendChild(badge);
      }
      const sub = document.createElement('div');
      sub.textContent = [field.name, this.fieldTypeLabel(field)].filter(Boolean).join(' · ');
      card.appendChild(sub);
      grid.appendChild(card);
    });
    group.appendChild(grid);
    wrap.appendChild(group);
  }

  /* ----------------------------------------
     List
  ----------------------------------------- */
  renderFieldsList() {
    if (!this.fieldsContainer) return;
    const list = new ListPage({
      title: this.satelliteParentId ? 'Champs du satellite' : 'Champs de la collection',
      items: this.fields,
      emptyText: this.satelliteParentId
        ? 'Aucun champ satellite — ajoutez les colonnes en plus du parent'
        : 'Aucun champ ajouté',
      mapItemToCard: field => {
        const typeLabel = this.fieldTypeLabel(field);
        const overrides = field.validationOverrides || field.validation || {};
        const hasOverrides = overrides && typeof overrides === 'object'
          && Object.keys(overrides).some((k) => overrides[k] != null && overrides[k] !== '');

        return {
          title: field.label || field.name,
          badge: field.table ? 'Tableau' : '',
          cardClass: field.table ? 'is-table-field' : '',
          subtitle: typeLabel,
          content: hasOverrides ? JSON.stringify(overrides, null, 2) : '',
          actions: [
            {
              label: 'Modifier',
              className: 'btn btn-outline',
              onClick: () =>
                this.openFieldBuilder({
                  field,
                  onSave: updated => {
                    const i = this.fields.indexOf(field);
                    if (i !== -1) this.fields[i] = updated;
                    this.renderFieldsList();
                  }
                })
            },
            {
              label: 'Supprimer',
              className: 'btn btn-outline',
              onClick: () => {
                this.fields = this.fields.filter(f => f !== field);
                this.renderFieldsList();
              }
            }
          ]
        };
      }
    });

    this.fieldsContainer.innerHTML = '';
    list.render(this.fieldsContainer);
  }

  /* ----------------------------------------
     FieldBuilder (single instance)
  ----------------------------------------- */
  openFieldBuilder({ field = null, onSave }) {
    console.log('🔧 openFieldBuilder appelé avec:', { field, fieldTypesData: this.fieldTypesData });
    
    // Vérifier que les données sont chargées
    if (!this.fieldTypesData) {
      console.error('❌ fieldTypesData non chargé');
      alert('Erreur: Les données de types de champs ne sont pas chargées. Veuillez rafraîchir la page.');
      return;
    }
    
    if (!this.fieldTypesData.coreFields) {
      console.error('❌ coreFields manquant dans fieldTypesData:', this.fieldTypesData);
      alert('Erreur: Les core fields ne sont pas disponibles. Veuillez rafraîchir la page.');
      return;
    }
    
    // Si un builder est déjà ouvert, demander confirmation
    if (this.activeFieldBuilder) {
      const ok = confirm(
        'Un champ est déjà en cours d\'édition. Voulez-vous l\'abandonner ?'
      );
      if (!ok) return;
      this.closeFieldBuilder();
    }

    const container = document.createElement('div');
    this.fieldsContainer.prepend(container);
    
    field && console.log("📝 Édition du champ:", field);
    
    // Déterminer les données à passer au FieldBuilder
    const fieldData = field
      ? {
          ...field,          // Éditer un champ existant
          uiType: field.uiType  // 🔑 pour le select
        }
      : {
          name: '',
          position: this.fields.length,
          id: `new_${Date.now()}`, // id temporaire pour la création
          validation: {},
          options: {}
        };
    
    console.log("📦 Données transmises au FieldBuilder:", fieldData);
    console.log("📦 fieldCoreSchema:", this.fieldTypesData.coreFields);
    console.log("📦 baseTypes:", this.fieldTypesData.baseTypes);
    console.log("📦 types:", this.fieldTypesData.types);
    
    // Créer le FieldBuilder
    try {
      const builder = new FieldBuilder({
        fieldCoreSchema: this.fieldTypesData.coreFields,
        baseTypes: this.fieldTypesData.baseTypes,
        types: this.fieldTypesData.types,
        fieldData, // 👈 ici on passe l'objet correct
        onAdd: fieldData => {
          console.log('✅ Champ ajouté via FieldBuilder:', fieldData);
          this.closeFieldBuilder();
          onSave(fieldData);
        }
      });

      builder.render(container);
      this.activeFieldBuilder = { builder, container };
      console.log('✅ FieldBuilder créé et rendu');
    } catch (error) {
      console.error('❌ Erreur lors de la création du FieldBuilder:', error);
      alert('Erreur lors de l\'ouverture du formulaire de champ: ' + error.message);
    }
  }

  closeFieldBuilder() {
    if (this.activeFieldBuilder) {
      this.activeFieldBuilder.container.remove();
      this.activeFieldBuilder = null;
    }
  }

  /* ----------------------------------------
     Submit
  ----------------------------------------- */
  renderSubmitButton(container) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-primary collection-create-submit';
    btn.textContent = this.collectionId
      ? 'Mettre à jour la collection'
      : 'Créer la collection';

    btn.onclick = async () => {
      const core = this.collectionForm.getValues();
    console.log("fielllds",this.fields)
      const payload = {
       
        name: core.name,
        slug: slugify(core.name),
        description: core.description || '',
        tags: core.tags
          ? core.tags.split(',').map(t => t.trim())
          : [],
        satelliteParentId: this.satelliteParentId || '',
        fields: this.fields.map((f, i) => {
    // 🔹 Chercher le type dans fieldTypesData
   

    return {
      ...f,
      position: i,
      id: f.id || `${f.name}_${i}` // génération d'un id si absent
    };
  })
      };
console.log("createpage paylodsssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssssss",payload);
      const res = this.collectionId
        ? await collectionApi.update(this.collectionId, payload)
        : await collectionApi.create(payload);

      if (res.success) {
        alert('Collection sauvegardée');
        this.navigate('/');
      } else {
        alert(res.error || res.message || 'Erreur');
      }
    };

    container.appendChild(btn);
  }
}
