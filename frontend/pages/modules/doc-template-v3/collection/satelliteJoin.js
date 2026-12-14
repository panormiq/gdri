export function elementIdOf(el) {
  if (!el) return '';
  return docIdOf(el._id != null ? el._id : el.id);
}

export function docIdOf(raw) {
  if (raw == null || raw === '') return '';
  if (typeof raw === 'object') {
    if (raw.$oid) return String(raw.$oid);
    if (typeof raw.toHexString === 'function') return raw.toHexString();
    if (raw.type === 'Buffer' && Array.isArray(raw.data)) {
      return raw.data.map((b) => Number(b).toString(16).padStart(2, '0')).join('');
    }
    if (raw.buffer && Array.isArray(raw.buffer.data)) {
      return raw.buffer.data.map((b) => Number(b).toString(16).padStart(2, '0')).join('');
    }
  }
  const s = String(raw).trim();
  if (!s || s === '[object Object]' || s === 'null' || s === 'undefined') return '';
  return s;
}

export function parentElementIdOf(el) {
  if (!el) return '';
  if (el.parentElementId != null && el.parentElementId !== '') {
    return String(el.parentElementId);
  }
  if (el.values && el.values.parentElementId != null && el.values.parentElementId !== '') {
    return String(el.values.parentElementId);
  }
  return '';
}

export function elementFieldValue(el, fieldName) {
  if (!el || !fieldName) return undefined;
  if (el.values && el.values[fieldName] !== undefined) return el.values[fieldName];
  if (el[fieldName] !== undefined) return el[fieldName];
  return undefined;
}

export function formatElementValue(value) {
  if (value == null || value === '') return '';
  if (Array.isArray(value)) {
    return value.map((v) => formatElementValue(v)).filter(Boolean).join(', ');
  }
  if (typeof value === 'object') {
    if (value.type === 'upload' && value.url) return 'Fichier';
    if (value.type === 'document' && value.name) return value.name;
    if (value.filename || value.fileName) return 'Image';
    try { return JSON.stringify(value); } catch (e) { return ''; }
  }
  return String(value);
}

export function elementTitle(el, fields) {
  const list = Array.isArray(fields) ? fields : [];
  const indexed = list.filter((f) => f && f.indexed);
  const used = indexed.length ? indexed : list.slice(0, 1);
  const field = used[0];
  if (!field) return el ? ('Élément ' + elementIdOf(el)) : '—';
  const raw = elementFieldValue(el, field.name || field.key);
  const text = formatElementValue(raw);
  return text || ('Élément ' + elementIdOf(el));
}

export function elementSubtitle(el, fields) {
  const list = Array.isArray(fields) ? fields : [];
  const indexed = list.filter((f) => f && f.indexed);
  const rest = indexed.length ? indexed.slice(1) : list.slice(1, 3);
  return rest
    .map((f) => {
      const raw = elementFieldValue(el, f.name || f.key);
      const text = formatElementValue(raw);
      if (!text) return '';
      return (f.label || f.name || f.key) + ': ' + text;
    })
    .filter(Boolean)
    .join(' · ');
}

export function joinSatelliteRows(parentElements, satelliteElements) {
  const byParent = {};
  (Array.isArray(satelliteElements) ? satelliteElements : []).forEach((el) => {
    const pid = parentElementIdOf(el);
    if (pid) byParent[pid] = el;
  });
  return (Array.isArray(parentElements) ? parentElements : []).map((parent) => {
    const pid = elementIdOf(parent);
    const satellite = pid ? (byParent[pid] || null) : null;
    return { parent, satellite, parentId: pid };
  });
}

export function findSatelliteForParent(satelliteElements, parentId) {
  const id = String(parentId || '');
  if (!id) return null;
  return (Array.isArray(satelliteElements) ? satelliteElements : []).find(
    (el) => parentElementIdOf(el) === id
  ) || null;
}
