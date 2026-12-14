(function loadTableFieldStyles() {
  if (document.getElementById('field-table-styles')) return;
  const style = document.createElement('style');
  style.id = 'field-table-styles';
  style.textContent = `
    .field-table { display: flex; flex-direction: column; gap: 8px; }
    .field-table table { width: 100%; border-collapse: collapse; }
    .field-table th, .field-table td {
      border: 1px solid var(--color-light, #e4e4e4);
      padding: 8px;
      text-align: left;
      vertical-align: middle;
    }
    .field-table th { background: var(--color-primary-light, #c5eaf3); font-weight: 600; }
    .field-table td label { display: none; }
    .field-table td input, .field-table td textarea, .field-table td select {
      width: 100%;
      padding: 8px;
      font: inherit;
    }
    .field-table-empty { color: var(--color-gray, #757575); margin: 0; }
  `;
  document.head.appendChild(style);
})();

function defaultRowValue(field) {
  const typeRef = field && field.typeRef;
  if (typeRef === 'number') return null;
  if (typeRef === 'boolean') return false;
  if (typeRef === 'array') return [];
  return '';
}

export default class TableField {
  constructor({ field, value, onChange, collectionId = null }) {
    this.field = field;
    this.value = Array.isArray(value) ? [...value] : [];
    this.onChange = onChange;
    this.collectionId = collectionId;
    this.InnerClass = null;
  }

  async render(container) {
    const uiTypeName = this.field.uiType || this.field.type || 'Texte';
    try {
      const module = await import(`./${uiTypeName}.js`);
      this.InnerClass = module.default;
    } catch (err) {
      const fallback = await import('./Texte.js');
      this.InnerClass = fallback.default;
    }

    const wrapper = document.createElement('div');
    wrapper.className = 'field-table';

    const label = document.createElement('label');
    label.textContent = this.field.label || 'Tableau';
    wrapper.appendChild(label);

    this.body = document.createElement('div');
    wrapper.appendChild(this.body);

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'btn btn-outline';
    addBtn.textContent = '+ Ajouter une ligne';
    addBtn.onclick = () => {
      this.value.push(defaultRowValue(this.field));
      this.update();
    };
    wrapper.appendChild(addBtn);

    container.appendChild(wrapper);
    this.update();
  }

  innerField() {
    return { ...this.field, table: false, label: '' };
  }

  emit() {
    if (this.onChange) this.onChange(this.value);
  }

  update() {
    this.body.innerHTML = '';
    if (!this.value.length) {
      const empty = document.createElement('p');
      empty.className = 'field-table-empty';
      empty.textContent = 'Aucune ligne. Ajoutez une valeur.';
      this.body.appendChild(empty);
      this.emit();
      return;
    }

    const table = document.createElement('table');
    const thead = document.createElement('thead');
    const headRow = document.createElement('tr');
    const th = document.createElement('th');
    th.textContent = this.field.label || 'Valeur';
    headRow.appendChild(th);
    headRow.appendChild(document.createElement('th'));
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    this.value.forEach((val, index) => {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      const inner = new this.InnerClass({
        field: this.innerField(),
        value: val,
        onChange: (next) => {
          this.value[index] = next;
          this.emit();
        },
        collectionId: this.collectionId
      });
      inner.render(cell);
      row.appendChild(cell);

      const action = document.createElement('td');
      action.style.width = '1%';
      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn btn-outline';
      removeBtn.textContent = '✕';
      removeBtn.onclick = () => {
        this.value.splice(index, 1);
        this.update();
      };
      action.appendChild(removeBtn);
      row.appendChild(action);
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    this.body.appendChild(table);
    this.emit();
  }
}
