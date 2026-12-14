import SchemaForm from '../schemaForm/SchemaForm.js';// Charger le CSS pour FieldBuilder
(function loadCSS() {
  if (!document.getElementById('field-builder-styles')) {
    const link = document.createElement('link');
    link.id = 'field-builder-styles';
    link.rel = 'stylesheet';
    const baseUrl = window.BASE_URL || '/';
    link.href = baseUrl + 'pages/modules/doc-template-v3/shared/components/fieldBuilder/FieldBuilder.css?v=display-1';
    document.head.appendChild(link);
  }
})();

const DISPLAY_WIDGETS = [
  { id: 'text', label: 'Ligne de texte' },
  { id: 'textarea', label: 'Zone multiligne' },
  { id: 'number', label: 'Nombre' },
  { id: 'boolean', label: 'Oui / Non' },
  { id: 'date', label: 'Date' },
  { id: 'datetime', label: 'Date et heure' },
  { id: 'url', label: 'Lien' },
  { id: 'image', label: 'Image' },
  { id: 'file', label: 'Fichier' },
  { id: 'color', label: 'Couleur' },
  { id: 'enum', label: 'Liste de choix' },
  { id: 'array', label: 'Liste (ajouter / retirer)' },
  { id: 'connection', label: 'Connexion' },
  { id: 'secret', label: 'Secret masqué' }
];

const DISPLAY_BY_TYPE = {
  Texte: 'text',
  TextArea: 'textarea',
  Lien: 'url',
  Image: 'image',
  Fichier: 'file',
  Boolean: 'boolean',
  Enum: 'enum',
  Date: 'date',
  DateTime: 'datetime',
  Couleur: 'color',
  Number: 'number',
  Connection: 'connection',
  Secret: 'secret',
  SousCollection: 'array',
  DocumentGeneré: 'url'
};

function displayOfField(field) {
  if (!field) return '';
  if (field.display) return String(field.display);
  const opt = field.options && field.options.display;
  if (opt && (opt.widget || opt.value)) return String(opt.widget || opt.value);
  return DISPLAY_BY_TYPE[field.type] || DISPLAY_BY_TYPE[field.uiType] || '';
}

export default class FieldBuilder {
  constructor({ fieldCoreSchema, baseTypes, types, fieldData = null, onAdd }) {
    this.fieldCoreSchema = fieldCoreSchema;
    this.baseTypes = baseTypes;
    this.types = types;
    this.onAdd = onAdd;
    this.fieldData = fieldData;

    this.coreData = fieldData || {};
    this.validationData = fieldData?.validation || {};
    this.settingsData = fieldData?.settings || {};

    this.selectedTypeKey = fieldData?.type || fieldData?.uiType || null;
    this.typeDef = fieldData ? this.types[this.selectedTypeKey] : null;
    this.baseType = this.typeDef ? this.baseTypes[this.typeDef.typeRef] : null;
    this.resolvedUiType = this.typeDef
      ? (this.typeDef.uiType || (this.baseType && this.baseType.uiType) || this.selectedTypeKey)
      : null;
    this.tableEnabled = Boolean(fieldData && fieldData.table);
    this.displayWidget = displayOfField(fieldData);
  }

  render(container) {
    this.container = document.createElement('div');
    this.container.className = 'field-builder';

    // ---- Core field form ----
    const coreTitle = document.createElement('h3');
    coreTitle.textContent = 'Propriétés du champ';
    this.container.appendChild(coreTitle);

    this.coreForm = new SchemaForm({
      schema: this.fieldCoreSchema,
      values: this.coreData,
      onChange: data => (this.coreData = data)
    });
    this.coreForm.render(this.container);

    // ---- Type selector ----
    this.renderTypeSelector();
    this.renderDisplayOption();
    this.renderTableOption();

    // ---- Validation container ----
    this.validationContainer = document.createElement('div');
    this.container.appendChild(this.validationContainer);

    // ---- Options container ----
    this.optionsContainer = document.createElement('div');
    this.container.appendChild(this.optionsContainer);

    // ---- Settings container ----
    this.settingsContainer = document.createElement('div');
    this.settingsContainer.className = 'field-settings';
    this.container.appendChild(this.settingsContainer);

    // ---- Add button ----
    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn btn-primary';
    addBtn.textContent = this.fieldData ? 'Mettre à jour le champ' : 'Ajouter le champ';
    addBtn.onclick = () => this.addField();
    this.container.appendChild(addBtn);

    container.appendChild(this.container);

    // Si on édite un champ existant, préremplir type, options et settings
    if (this.fieldData && this.selectedTypeKey) {
      this.onTypeChange(this.selectedTypeKey);
    }
  }

  renderTypeSelector() {
    const wrapper = document.createElement('div');
    wrapper.className = 'type-selector';

    const label = document.createElement('label');
    label.textContent = 'Type du champ';
    wrapper.appendChild(label);

    const select = document.createElement('select');
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = '-- Choisir un type --';
    select.appendChild(empty);

    Object.entries(this.types).forEach(([key, type]) => {
      const opt = document.createElement('option');
      opt.value = key;
      opt.textContent = type.label;
      select.appendChild(opt);
    });

    select.value = this.selectedTypeKey || '';
    select.onchange = () => this.onTypeChange(select.value);
    wrapper.appendChild(select);

    this.container.appendChild(wrapper);
    this.syncTableOption();
  }

  defaultDisplayOf(typeKey) {
    return DISPLAY_BY_TYPE[typeKey]
      || DISPLAY_BY_TYPE[this.resolvedUiType]
      || 'text';
  }

  renderDisplayOption() {
    const wrap = document.createElement('div');
    wrap.className = 'type-selector field-display-option';
    const label = document.createElement('label');
    label.textContent = 'Affichage dans le formulaire';
    wrap.appendChild(label);
    const hint = document.createElement('p');
    hint.className = 'field-display-hint';
    hint.textContent = 'Contrat type → widget du formulaire CRUD (Créer / Fiche).';
    wrap.appendChild(hint);
    this.displaySelect = document.createElement('select');
    DISPLAY_WIDGETS.forEach((w) => {
      const opt = document.createElement('option');
      opt.value = w.id;
      opt.textContent = w.label;
      this.displaySelect.appendChild(opt);
    });
    this.displaySelect.value = this.displayWidget || this.defaultDisplayOf(this.selectedTypeKey);
    this.displaySelect.onchange = () => {
      this.displayWidget = this.displaySelect.value;
    };
    wrap.appendChild(this.displaySelect);
    this.container.appendChild(wrap);
  }

  canBeTable() {
    return !!(this.typeDef && this.typeDef.typeRef && this.typeDef.typeRef !== 'array');
  }

  renderTableOption() {
    const wrap = document.createElement('div');
    wrap.className = 'field-table-option form-field checkbox-field';

    this.tableCheckbox = document.createElement('input');
    this.tableCheckbox.type = 'checkbox';
    this.tableCheckbox.id = 'field-option-table';
    this.tableCheckbox.checked = this.tableEnabled;
    this.tableCheckbox.onchange = () => {
      this.tableEnabled = this.tableCheckbox.checked;
    };

    const label = document.createElement('label');
    label.setAttribute('for', 'field-option-table');
    label.textContent = 'Tableau (plusieurs valeurs de ce type)';

    wrap.appendChild(this.tableCheckbox);
    wrap.appendChild(label);

    const hint = document.createElement('p');
    hint.className = 'field-table-option-hint';
    hint.textContent = 'Une ligne par valeur. Exemple : Texte + motif e-mail → liste d’adresses.';
    wrap.appendChild(hint);

    this.container.appendChild(wrap);
    this.syncTableOption();
  }

  syncTableOption() {
    if (!this.tableCheckbox) return;
    const ok = this.canBeTable();
    this.tableCheckbox.disabled = !ok;
    if (!ok) {
      this.tableCheckbox.checked = false;
      this.tableEnabled = false;
    }
  }

  onTypeChange(typeKey) {
    if (!typeKey) return;

    this.selectedTypeKey = typeKey;
    this.typeDef = this.types[typeKey];
    this.baseType = this.baseTypes[this.typeDef.typeRef];
    this.resolvedUiType = this.typeDef.uiType || this.baseType?.uiType || typeKey;
    const keep = this.fieldData && this.fieldData.type === typeKey
      ? displayOfField(this.fieldData)
      : '';
    this.displayWidget = keep || this.defaultDisplayOf(typeKey);
    if (this.displaySelect) this.displaySelect.value = this.displayWidget;

    // ---- Validation ----
    this.validationContainer.innerHTML = '';
    this.validationData = {};
    if (this.baseType?.validation) {
      const title = document.createElement('h4');
      title.textContent = 'Validation';
      this.validationContainer.appendChild(title);

      const baseValidation = this.baseType.validation;
      const typeValidation = this.typeDef.validation || {};
      const existing = (this.fieldData && this.fieldData.type === typeKey && this.fieldData.validation) || {};
      const schemaValues = {};
      for (const key in baseValidation) {
        const prev = existing[key];
        const prevVal = prev && typeof prev === 'object' && 'value' in prev ? prev.value : prev;
        schemaValues[key] = prevVal ?? typeValidation[key] ?? baseValidation[key].value ?? null;
      }
      this.validationData = { ...schemaValues };

      this.validationForm = new SchemaForm({
        schema: baseValidation,
        values: schemaValues,
        onChange: data => (this.validationData = data)
      });
      this.validationForm.render(this.validationContainer);
    }

    // ---- Options ----
    this.optionsContainer.innerHTML = '';
    this.createOptionInputs(this.optionsContainer, this.typeDef.options);

    // ---- Settings ----
    this.settingsContainer.innerHTML = '';
    this.renderSettings(this.settingsContainer, this.typeDef.settings);
    this.syncTableOption();
  }

  createOptionInputs(container, options = {}) {
    Object.entries(options).forEach(([key, optData]) => {
      if (key === 'display') return;
      const group = document.createElement('fieldset');

      // Label et checkbox par défaut
      const legend = document.createElement('legend');
      legend.textContent = optData.label || key;
      group.appendChild(legend);

      const enabledInput = document.createElement('input');
      enabledInput.type = optData.uiType === 'checkbox' || !optData.uiType ? 'checkbox' : optData.uiType;
      enabledInput.checked = optData.enabled ?? false;
      enabledInput.onchange = () => {
        optData.enabled = enabledInput.checked;
      };
      group.appendChild(enabledInput);

      container.appendChild(group);
    });
  }

  renderSettings(container, settings = {}) {
    Object.entries(settings).forEach(([key, sData]) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'setting-field';

      const label = document.createElement('label');
      label.textContent = sData.label;
      wrapper.appendChild(label);

      const input = document.createElement('input');
      input.type = sData.type || 'text';
      input.value = this.settingsData[key] ?? sData.defaultValue ?? '';
      input.oninput = () => {
        this.settingsData[key] = input.value;
      };
      wrapper.appendChild(input);

      container.appendChild(wrapper);
    });
  }

  addField() {
    if (!this.selectedTypeKey || !this.typeDef || !this.baseType) {
      alert('Veuillez choisir un type');
      return;
    }

    const display = this.displayWidget || this.defaultDisplayOf(this.selectedTypeKey);
    const field = {
      ...this.coreData,
      type: this.selectedTypeKey,
      typeRef: this.typeDef.typeRef,
      uiType: this.resolvedUiType || this.baseType.uiType,
      display,
      table: this.canBeTable() && this.tableEnabled,
      validation: this.validationData,
      options: {
        ...(this.typeDef.options || {}),
        display: {
          label: 'Affichage dans le formulaire',
          widget: display,
          enabled: true
        }
      },
      settings: this.settingsData
    };

    if (this.onAdd) this.onAdd(field);
    this.reset();
  }

  reset() {
    this.container.remove();
  }
}
