/**
 * Champs du panneau droit (config, attributs, styles).
 */

export function fieldControl(field, value, onInput) {
  if (field.type === 'select') {
    const sel = document.createElement('select');
    sel.className = 'html-prop-input';
    (field.options || []).forEach((opt) => {
      const option = document.createElement('option');
      option.value = opt;
      option.textContent = opt || '—';
      if (opt === value) option.selected = true;
      sel.appendChild(option);
    });
    sel.onchange = () => onInput(sel.value);
    return sel;
  }
  if (field.type === 'color') {
    const wrap = document.createElement('div');
    wrap.className = 'html-prop-color';
    const color = document.createElement('input');
    color.type = 'color';
    const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(value).trim())
      ? String(value).trim()
      : '#000000';
    color.value = hex;
    const text = document.createElement('input');
    text.type = 'text';
    text.className = 'html-prop-input';
    text.value = value || '';
    text.placeholder = field.placeholder || '';
    color.oninput = () => {
      text.value = color.value;
      onInput(color.value);
    };
    text.onchange = () => onInput(text.value);
    wrap.appendChild(color);
    wrap.appendChild(text);
    return wrap;
  }
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'html-prop-input';
  input.value = value || '';
  input.placeholder = field.placeholder || '';
  input.onchange = () => onInput(input.value);
  return input;
}

export function labeledField(label, control, span) {
  const cell = document.createElement('label');
  cell.className = 'html-prop-field' + (span ? ' html-prop-field-span' : '');
  const lab = document.createElement('span');
  lab.textContent = label;
  cell.appendChild(lab);
  cell.appendChild(control);
  return cell;
}

export function selectField(label, value, options, onInput) {
  const cell = labeledField(label, fieldControl({
    type: 'select',
    options: options.map((opt) => opt.id)
  }, value, onInput), true);
  const sel = cell.querySelector('select');
  if (sel) {
    Array.from(sel.options).forEach((option, i) => {
      const opt = options[i];
      if (opt) option.textContent = opt.label;
    });
  }
  return cell;
}

export function textField(label, value, onInput, placeholder) {
  return labeledField(label, fieldControl({
    type: 'text',
    placeholder: placeholder || ''
  }, value, onInput), true);
}

export function propGroup(title) {
  const section = document.createElement('section');
  section.className = 'html-prop-group';
  const h = document.createElement('h4');
  h.textContent = title;
  section.appendChild(h);
  return section;
}

export function propGrid() {
  const grid = document.createElement('div');
  grid.className = 'html-prop-grid';
  return grid;
}
