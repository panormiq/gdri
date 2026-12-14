/**
 * Remplir une fiche visualisation après Créer.
 * innerHTML ignore el.value : il faut l’attribut value / le texte du textarea.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.AgentVizNavFill = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  var SKIP = {
    __vizOp: 1,
    values: 1,
    item: 1,
    items: 1,
    fields: 1,
    success: 1,
    type: 1,
    provider: 1
  };

  function fieldValueText(value) {
    if (value == null || value === '') return '';
    if (typeof value === 'string') {
      var s = value.trim();
      if (s.charAt(0) === '[' && s.charAt(s.length - 1) === ']') {
        try {
          var parsed = JSON.parse(s);
          if (Array.isArray(parsed) && parsed.every(function (v) {
            return v == null || typeof v !== 'object';
          })) {
            value = parsed;
          }
        } catch (_) { /* texte normal */ }
      }
    }
    if (Array.isArray(value)) return value.filter(function (v) { return v != null && v !== ''; }).join(', ');
    return String(value);
  }

  function isFilled(value) {
    if (value == null || value === '') return false;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === 'object') return false;
    return true;
  }

  function flattenBag(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    var nested = obj.values && typeof obj.values === 'object' && !Array.isArray(obj.values)
      ? obj.values
      : {};
    var out = {};
    Object.keys(nested).forEach(function (k) {
      if (k && isFilled(nested[k])) out[k] = nested[k];
    });
    Object.keys(obj).forEach(function (k) {
      if (!k || SKIP[k] || out[k] != null) return;
      if (isFilled(obj[k])) out[k] = obj[k];
    });
    return out;
  }

  function mergeCreatedValues(formValues, written, row) {
    var out = {};
    [flattenBag(row), flattenBag(written), flattenBag(formValues)].forEach(function (src) {
      Object.keys(src).forEach(function (k) {
        if (isFilled(src[k])) out[k] = src[k];
      });
    });
    return out;
  }

  function attrSel(key) {
    return String(key || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  function truthy(value) {
    return value === true || value === 'true' || value === 1 || value === '1';
  }

  function fillControl(el, value) {
    if (!el) return;
    var tag = String(el.tagName || '').toLowerCase();
    var multiple = el.getAttribute && el.getAttribute('data-multiple') === '1';
    if (el.type === 'checkbox' && !multiple) {
      var on = truthy(value);
      el.checked = on;
      if (on) el.setAttribute('checked', 'checked');
      else el.removeAttribute('checked');
      return;
    }
    if (el.type === 'checkbox' && multiple) {
      var selected = Array.isArray(value)
        ? value.map(String)
        : fieldValueText(value).split(/\s*,\s*/).filter(Boolean);
      var hit = selected.indexOf(String(el.value)) !== -1;
      el.checked = hit;
      if (hit) el.setAttribute('checked', 'checked');
      else el.removeAttribute('checked');
      return;
    }
    var text = fieldValueText(value);
    if (tag === 'textarea') {
      el.textContent = text;
      el.value = text;
      return;
    }
    if (tag === 'select') {
      el.value = text;
      var opts = el.querySelectorAll ? el.querySelectorAll('option') : [];
      for (var i = 0; i < opts.length; i += 1) {
        if (String(opts[i].value) === text) opts[i].setAttribute('selected', 'selected');
        else opts[i].removeAttribute('selected');
      }
      return;
    }
    el.setAttribute('value', text);
    el.value = text;
  }

  function addTableRow(anchor, value) {
    var box = anchor && anchor.closest ? anchor.closest('.viz-table-field') : null;
    if (!box && anchor && anchor.querySelector) box = anchor;
    if (!box) return;
    var key = box.getAttribute('data-table-field') || '';
    var rows = box.querySelector('.viz-table-rows');
    if (!rows || !key) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = '<div class="viz-table-row">'
      + '<input type="text" name="' + attrSel(key) + '" data-setting="' + attrSel(key)
      + '" data-atelier-field="' + attrSel(key) + '" data-table="1" value="'
      + String(fieldValueText(value)).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '">'
      + '<button type="button" class="viz-table-remove" data-table-remove="1" aria-label="Retirer">✕</button>'
      + '</div>';
    var row = wrap.firstChild;
    rows.appendChild(row);
    var input = row && row.querySelector && row.querySelector('input');
    if (input && value == null) input.focus();
    return row;
  }

  function fillTableField(form, key, value) {
    var box = form.querySelector('[data-table-field="' + attrSel(key) + '"]');
    if (!box) return false;
    var rows = box.querySelector('.viz-table-rows');
    if (!rows) return false;
    var list = Array.isArray(value)
      ? value.filter(function (v) { return v != null && String(v).trim() !== ''; })
      : fieldValueText(value).split(/\s*,\s*/).filter(Boolean);
    rows.innerHTML = '';
    list.forEach(function (v) { addTableRow(box, v); });
    return true;
  }

  function fillForm(form, values) {
    if (!form || !form.querySelectorAll || !values || typeof values !== 'object') return;
    Object.keys(values).forEach(function (key) {
      if (!key || SKIP[key]) return;
      if (fillTableField(form, key, values[key])) return;
      var sel = attrSel(key);
      var els = form.querySelectorAll(
        '[name="' + sel + '"], [data-setting="' + sel + '"], [data-atelier-field="' + sel + '"]'
      );
      for (var i = 0; i < els.length; i += 1) fillControl(els[i], values[key]);
    });
  }

  return {
    fieldValueText: fieldValueText,
    flattenBag: flattenBag,
    mergeCreatedValues: mergeCreatedValues,
    fillControl: fillControl,
    fillForm: fillForm,
    addTableRow: addTableRow,
    fillTableField: fillTableField
  };
});
