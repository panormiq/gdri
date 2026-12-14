/**
 * Règles d’affichage des champs agent (onglet, modal, atelier).
 * Même catalogue que l’app / les collections : le type décide du widget.
 */

const {
  catalog,
  normalizeField,
  normalizeFields,
  parseValue
} = require('../collection-contract/collectionFields');

const WIDGETS = {
  text: { widget: 'input', control: 'text', description: 'Une ligne de texte.' },
  textarea: { widget: 'textarea', control: 'textarea', description: 'Zone multiligne.' },
  number: { widget: 'input', control: 'number', description: 'Nombre.' },
  boolean: { widget: 'checkbox', control: 'checkbox', description: 'Oui / Non.' },
  date: { widget: 'input', control: 'date', description: 'Date.' },
  datetime: { widget: 'input', control: 'datetime-local', description: 'Date et heure.' },
  url: { widget: 'input', control: 'url', description: 'Lien.' },
  image: { widget: 'input', control: 'url', description: 'URL d’image.' },
  file: { widget: 'input', control: 'url', description: 'URL de fichier.' },
  color: { widget: 'input', control: 'color', description: 'Sélecteur de couleur.' },
  enum: { widget: 'select', control: 'select', description: 'Liste de choix.' },
  array: { widget: 'list', control: 'table', description: 'Liste : bouton Ajouter et une croix par valeur.' },
  connection: { widget: 'select', control: 'select', description: 'Connexion / compte.' },
  secret: { widget: 'input', control: 'password', description: 'Secret masqué.' }
};

function widgetOf(type) {
  const id = String(type || 'text').trim() || 'text';
  return WIDGETS[id] || WIDGETS.text;
}

function typeCatalog() {
  return catalog().map((item) => ({
    ...item,
    ...widgetOf(item.id)
  }));
}

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function asList(value) {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  const s = String(value == null ? '' : value).trim();
  if (!s) return [];
  if (s.charAt(0) === '[' && s.charAt(s.length - 1) === ']') {
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed) && parsed.every((v) => v == null || typeof v !== 'object')) {
        return parsed.map((v) => String(v == null ? '' : v).trim()).filter(Boolean);
      }
    } catch (_) { /* liste séparée par virgules */ }
  }
  return s.split(/[,;\n]+/).map((v) => v.trim()).filter(Boolean);
}

function fieldValue(field, values) {
  if (!field || !field.key) return '';
  const src = values && typeof values === 'object' ? values : {};
  if (src[field.key] !== undefined && src[field.key] !== null) return src[field.key];
  if (field.default !== undefined) return field.default;
  return '';
}

function enumLabel(field, opt) {
  if (field && field.enumLabels && field.enumLabels[opt] != null) {
    return String(field.enumLabels[opt]);
  }
  return String(opt);
}

function attrsFor(field) {
  const key = escapeHtml(field.key);
  const req = field.required ? ' required' : '';
  return ` name="${key}" data-setting="${key}" data-atelier-field="${key}"${req}`;
}

function looksLikeImageUrl(val) {
  const s = String(val || '').trim();
  if (!s) return false;
  return /^data:image\//i.test(s) || /\.(png|jpe?g|gif|webp|svg|ico|bmp)(\?|#|$)/i.test(s);
}

function withPreview(field, val, inner) {
  const show = field && (field.type === 'image' || field.type === 'url' || field.type === 'file')
    && looksLikeImageUrl(val);
  if (!show) return inner;
  return `<span class="viz-field-control"><img class="viz-field-thumb" src="${escapeHtml(val)}" alt="">${inner}</span>`;
}

function isTableField(field) {
  return !!(field && (field.table || field.type === 'array'));
}

function tableRowHtml(field, value) {
  const key = escapeHtml(field.key);
  const ph = field.placeholder
    ? ` placeholder="${escapeHtml(field.placeholder)}"`
    : '';
  return `<div class="viz-table-row">
      <input type="text" name="${key}" data-setting="${key}" data-atelier-field="${key}" data-table="1"${ph} value="${escapeHtml(value)}">
      <button type="button" class="viz-table-remove" data-table-remove="1" aria-label="Retirer">✕</button>
    </div>`;
}

function tableControlHtml(field, values) {
  const list = asList(fieldValue(field, values));
  const key = escapeHtml(field.key);
  const rows = list.map((v) => tableRowHtml(field, v)).join('');
  return `<div class="viz-table-field" data-table-field="${key}">
      <div class="viz-table-rows">${rows}</div>
      <button type="button" class="viz-btn viz-table-add" data-table-add="${key}">Ajouter un champ</button>
    </div>`;
}

function controlHtml(rawField, values) {
  const field = normalizeField(rawField);
  if (!field) return '';
  if (isTableField(field)) return tableControlHtml(field, values);
  const kind = field.display || field.type;
  const val = fieldValue(field, values);
  const a = attrsFor(field);
  const ph = field.placeholder ? ` placeholder="${escapeHtml(field.placeholder)}"` : '';

  if (kind === 'boolean') {
    const on = val === true || val === 'true' || val === 1 || val === '1';
    return `<input type="checkbox" value="1"${a}${on ? ' checked' : ''}>`;
  }

  if (kind === 'enum' && field.multiple) {
    const selected = Array.isArray(val) ? val.map(String) : asList(val);
    return (field.enum || []).map((opt) => {
      const checked = selected.indexOf(String(opt)) !== -1 ? ' checked' : '';
      return `<label class="atelier-choice"><input type="checkbox" name="${escapeHtml(field.key)}" data-setting="${escapeHtml(field.key)}" data-atelier-field="${escapeHtml(field.key)}" data-multiple="1" value="${escapeHtml(opt)}"${checked}> ${escapeHtml(enumLabel(field, opt))}</label>`;
    }).join('');
  }

  if (kind === 'enum' || kind === 'connection') {
    const opts = field.enum || [];
    let html = `<select${a}>`;
    if (!field.required) html += '<option value="">—</option>';
    opts.forEach((opt) => {
      html += `<option value="${escapeHtml(opt)}"${String(val) === String(opt) ? ' selected' : ''}>${escapeHtml(enumLabel(field, opt))}</option>`;
    });
    html += '</select>';
    return html;
  }

  if (kind === 'textarea') {
    return `<textarea rows="3"${a}${ph}>${escapeHtml(val)}</textarea>`;
  }

  if (kind === 'color') {
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(val)) ? String(val) : '#1d4ed8';
    return `<input type="color"${a} value="${escapeHtml(hex)}">`;
  }

  if (kind === 'secret') {
    return `<input type="password" autocomplete="new-password"${a}${ph} value="${escapeHtml(val)}">`;
  }

  const widget = widgetOf(kind);
  const extra = [];
  if (field.min != null) extra.push(` min="${field.min}"`);
  if (field.max != null) extra.push(` max="${field.max}"`);
  if (field.step != null) extra.push(` step="${field.step}"`);
  else if (kind === 'number') extra.push(' step="any"');
  const shown = kind === 'datetime' && String(val).length >= 16
    ? String(val).slice(0, 16)
    : kind === 'date'
      ? String(val).slice(0, 10)
      : val;
  const input = `<input type="${widget.control}"${a}${ph}${extra.join('')} value="${escapeHtml(shown)}">`;
  const previewKind = { ...field, type: kind };
  return withPreview(previewKind, shown, input);
}

function formGroupHtml(rawField, values) {
  const field = normalizeField(rawField);
  if (!field) return '';
  const title = `${escapeHtml(field.label || field.key)}${field.required ? ' *' : ''}`;
  const desc = field.description
    ? `<small>${escapeHtml(field.description)}</small>`
    : '';
  const tag = isTableField(field) ? 'div' : 'label';
  const kind = isTableField(field) ? 'table' : (field.display || field.type);
  return `<${tag} class="atelier-field" data-key="${escapeHtml(field.key)}" data-field-type="${escapeHtml(kind)}">
      <span>${title}</span>
      ${desc}
      ${controlHtml(field, values)}
    </${tag}>`;
}

function formHtml(fields, values) {
  return normalizeFields(fields).map((field) => formGroupHtml(field, values)).join('\n');
}

function parseFormValues(fields, raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  normalizeFields(fields).forEach((field) => {
    out[field.key] = parseValue(field, src[field.key]);
  });
  return out;
}

module.exports = {
  WIDGETS,
  widgetOf,
  typeCatalog,
  escapeHtml,
  asList,
  fieldValue,
  looksLikeImageUrl,
  isTableField,
  tableRowHtml,
  tableControlHtml,
  controlHtml,
  formGroupHtml,
  formHtml,
  parseFormValues
};
