// src/modules/editor/collection/FieldRenderer.js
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

const WIDGET_MODULE = {
  text: 'Texte',
  textarea: 'Texte',
  number: 'Number',
  boolean: 'Boolean',
  date: 'Date',
  datetime: 'Date',
  url: 'File',
  image: 'File',
  file: 'File',
  color: 'Color',
  enum: 'Texte',
  array: 'Array',
  connection: 'Texte',
  secret: 'Texte'
};

export function widgetModuleOf(field) {
  if (!field) return 'Texte';
  if (field.table) return 'Table';
  const raw = String(field.display || DISPLAY_BY_TYPE[field.type] || DISPLAY_BY_TYPE[field.uiType] || field.uiType || field.type || 'text');
  return WIDGET_MODULE[raw] || WIDGET_MODULE[raw.toLowerCase()] || raw;
}

export default class FieldRenderer {
  constructor({ field, value, onChange, collectionId = null }) {
    this.field = field;
    this.value = value;
    this.onChange = onChange;
    this.collectionId = collectionId;
    this.instance = null;
  }

  async render(container) {
    const moduleName = widgetModuleOf(this.field);
    let FieldClass;

    try {
      const module = await import(`./fieldTypes/${moduleName}.js`);
      FieldClass = module.default;
    } catch (err) {
      console.warn(`UIType ${moduleName} introuvable, fallback vers Texte`, err);
      const fallbackModule = await import(`./fieldTypes/Texte.js`);
      FieldClass = fallbackModule.default;
    }

    this.instance = new FieldClass({
      field: this.field,
      value: this.value,
      onChange: this.onChange,
      collectionId: this.collectionId
    });

    const rendered = this.instance.render(container);
    if (rendered && typeof rendered.then === 'function') await rendered;
  }
}
