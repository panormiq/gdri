/**
 * Projeter un tableau amont : garder des colonnes, séparer (explode), unique, where.
 * where = valeur fixe, ou whereFrom = champ amont (ex. intention de la liste IA).
 * Fichier : backend/core/agent-flow/tableProject.js
 */

const { collectItems } = require('./dataTable');
const { normalizeNsPath, splitNsPath, namespaceBag, readFromBag } = require('./nodeNamespace');

function unwrapWhereToken(raw) {
  return String(raw || '')
    .replace(/^\{\{\s*/, '')
    .replace(/\s*\}\}$/, '')
    .trim();
}

function looksLikeWherePath(raw) {
  const s = unwrapWhereToken(raw);
  if (!s || /\s/.test(s)) return false;
  return /^[a-zA-Z_][\w]*\.[a-zA-Z_][\w.]*$/.test(s);
}

function normalizeTableColumn(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const key = String(raw.key || raw.name || '').trim();
  if (!key) return null;
  const where = String(raw.where == null ? '' : raw.where).trim();
  let whereFrom = String(raw.whereFrom || raw.wherePath || '').trim();
  if (!whereFrom && looksLikeWherePath(where)) whereFrom = unwrapWhereToken(where);
  return {
    key,
    label: String(raw.label || raw.as || key),
    as: String(raw.as || raw.target || '').trim(),
    unique: raw.unique === true,
    explode: raw.explode === true || raw.split === true,
    table: raw.table === true,
    where: whereFrom ? '' : where,
    whereFrom: unwrapWhereToken(whereFrom)
  };
}

function normalizeTableColumns(list) {
  const seen = new Set();
  const out = [];
  (Array.isArray(list) ? list : []).forEach((raw) => {
    const col = normalizeTableColumn(raw);
    if (!col || seen.has(col.key)) return;
    seen.add(col.key);
    out.push(col);
  });
  return out;
}

function normalizeTableWhere(raw) {
  if (!raw || typeof raw !== 'object') return { key: '', from: '', value: '' };
  const key = String(raw.key || raw.left || '').trim();
  const value = String(raw.value == null ? (raw.where || '') : raw.value).trim();
  let from = unwrapWhereToken(raw.from || raw.whereFrom || raw.right || '');
  if (!from && looksLikeWherePath(value)) from = unwrapWhereToken(value);
  return {
    key,
    from,
    value: from ? '' : value
  };
}

function tableWhereFromField(field) {
  const direct = normalizeTableWhere(field && field.tableWhere);
  if (direct.key && (direct.from || direct.value)) return direct;
  const cols = normalizeTableColumns(field && field.tableColumns);
  const hit = cols.find((c) => c && (c.whereFrom || c.where));
  if (!hit) return direct;
  return normalizeTableWhere({
    key: hit.key,
    from: hit.whereFrom,
    value: hit.where
  });
}

function rowCell(row, key) {
  if (!row || typeof row !== 'object' || !key) return undefined;
  if (row[key] !== undefined) return row[key];
  if (row.values && typeof row.values === 'object' && row.values[key] !== undefined) {
    return row.values[key];
  }
  return undefined;
}

const WHERE_KEY_ALIASES = {
  name: ['name', 'nom', 'intention', 'intention_principale', 'id', 'label', 'title'],
  nom: ['nom', 'name', 'intention', 'intention_principale', 'id', 'label', 'title'],
  intention: ['intention', 'intention_principale', 'name', 'nom', 'id', 'label'],
  intention_principale: ['intention_principale', 'intention', 'name', 'nom', 'id'],
  id: ['id', 'name', 'nom', 'intention'],
  mail: ['mail', 'email', 'to', 'from', 'destinataire', 'liste_mail', 'texte', 'text', 'rendu'],
  email: ['email', 'mail', 'to', 'from', 'destinataire', 'liste_mail', 'texte', 'text', 'rendu'],
  to: ['to', 'mail', 'email', 'destinataire', 'liste_mail', 'texte', 'text', 'rendu'],
  destinataire: ['destinataire', 'mail', 'email', 'to', 'liste_mail', 'texte', 'text', 'rendu']
};

function rowWhereTexts(row, key) {
  const aliases = WHERE_KEY_ALIASES[key] || WHERE_KEY_ALIASES[String(key || '').toLowerCase()] || [key];
  const needles = [];
  const seen = new Set();
  aliases.forEach((k) => addNeedle(needles, seen, rowCell(row, k)));
  return needles;
}

function cellText(value) {
  if (value == null || value === '') return '';
  if (Array.isArray(value)) {
    return value.map((v) => cellText(v)).filter(Boolean).join(', ');
  }
  if (typeof value === 'object') {
    return String(
      value.email || value.mail || value.to || value.destinataire
      || value.liste_mail || value.value || value.texte || value.text
      || value.rendu || value.name || ''
    ).trim();
  }
  return String(value).trim();
}

function isMailLikeKey(key) {
  const k = String(key || '').toLowerCase();
  return k === 'mail' || k === 'email' || k === 'to' || k === 'destinataire'
    || k === 'liste_mail' || k === 'mails' || k === 'emails';
}

/** Tableau, `a, b`, `{ items: [...] }` → une adresse par cellule. */
function flattenMailCells(raw) {
  if (raw == null || raw === '') return [];
  if (Array.isArray(raw)) return raw.flatMap(flattenMailCells);
  if (typeof raw === 'object') {
    if (Array.isArray(raw.items)) return flattenMailCells(raw.items);
    const inner = raw.email || raw.mail || raw.to || raw.destinataire
      || raw.liste_mail || raw.value || raw.texte || raw.text || raw.rendu;
    if (inner != null && inner !== raw) return flattenMailCells(inner);
    return [];
  }
  const s = String(raw).trim();
  if (!s) return [];
  if (/[,;\n]/.test(s)) return s.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  return [s];
}

function explodeArrayColumn(rows, key) {
  const out = [];
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    const raw = rowCell(row, key);
    const parts = flattenMailCells(raw);
    if (!parts.length) {
      if (raw == null || raw === '' || (Array.isArray(raw) && !raw.length)) {
        out.push({ ...row, [key]: '' });
        return;
      }
      out.push(row);
      return;
    }
    if (parts.length === 1 && !Array.isArray(raw) && (typeof raw !== 'object' || raw == null)) {
      out.push({ ...row, [key]: parts[0] });
      return;
    }
    parts.forEach((item) => {
      out.push({ ...row, [key]: item });
    });
  });
  return out;
}

function addNeedle(needles, seen, value) {
  if (Array.isArray(value)) {
    value.forEach((v) => addNeedle(needles, seen, v));
    return;
  }
  const text = cellText(value);
  const k = text.toLowerCase();
  if (!text || seen.has(k)) return;
  seen.add(k);
  needles.push(text);
}

function fieldFromRest(rest) {
  let field = String(rest || '').trim();
  if (field.indexOf('items.') === 0) field = field.slice(6);
  if (field.indexOf('item.') === 0) field = field.slice(5);
  if (field === 'items' || field === 'item') return '';
  return field;
}

function collectNeedlesFromBag(bag, field, needles, seen) {
  if (!bag || !field) return;
  collectItems(bag).forEach((item) => {
    addNeedle(needles, seen, rowCell(item, field));
    addNeedle(needles, seen, readFromBag(item, field));
    (WHERE_KEY_ALIASES[field] || []).forEach((alias) => {
      addNeedle(needles, seen, rowCell(item, alias));
    });
  });
  addNeedle(needles, seen, rowCell(bag, field));
  addNeedle(needles, seen, readFromBag(bag, field));
}

function bagLooksLikeIa(bag) {
  if (!bag || typeof bag !== 'object') return false;
  const type = String(bag.type || '');
  if (type === 'ia-result' || type === 'ia' || type === 'analyse-result') return true;
  if (bag.intention != null || bag.intention_principale != null) return true;
  const items = collectItems(bag);
  return !!(items[0] && (items[0].intention != null || items[0].intention_principale != null));
}

function collectPathNeedles(executor, context, pathRaw) {
  const path = normalizeNsPath(pathRaw);
  if (!path) return [];
  const needles = [];
  const seen = new Set();
  const prev = context && context.previous;
  const ns = namespaceBag(prev);
  const split = splitNsPath(path, ns);
  let bag = null;
  let field = path;
  let slug = '';
  if (split) {
    slug = split.slug;
    if (executor && typeof executor.readDataTable === 'function') {
      bag = executor.readDataTable(context, split.slug);
    }
    if (!bag) bag = ns[split.slug] || null;
    field = fieldFromRest(split.rest);
  } else if (path.indexOf('.') >= 0) {
    slug = path.slice(0, path.indexOf('.'));
    const rest = path.slice(path.indexOf('.') + 1);
    if (executor && typeof executor.readDataTable === 'function') {
      bag = executor.readDataTable(context, slug);
    }
    if (!bag) bag = ns[slug] || null;
    field = fieldFromRest(rest);
  }
  collectNeedlesFromBag(bag, field, needles, seen);
  if (!needles.length && field) {
    Object.keys(ns || {}).forEach((key) => {
      if (slug && key === slug) return;
      const other = ns[key];
      if (bagLooksLikeIa(other) || rowCell(other, field) != null) {
        collectNeedlesFromBag(other, field, needles, seen);
      }
    });
  }
  if (!needles.length && executor && typeof executor.readContextField === 'function') {
    addNeedle(needles, seen, executor.readContextField(context, path));
    if (field && field !== path) {
      addNeedle(needles, seen, executor.readContextField(context, field));
    }
  }
  if (!needles.length && prev && field) {
    addNeedle(needles, seen, rowCell(prev, field));
  }
  return needles;
}

function matchesWhere(value, where) {
  const want = String(where || '').trim();
  if (!want) return true;
  const actual = cellText(value).toLowerCase();
  const needle = want.toLowerCase();
  return actual === needle || actual.indexOf(needle) !== -1;
}

function matchesWhereNeedles(value, spec) {
  if (!spec) return true;
  if (spec.loose && spec.needles && spec.needles.length === 1) {
    return matchesWhere(value, spec.needles[0]);
  }
  const list = Array.isArray(spec.needles) ? spec.needles : [];
  if (!list.length) return false;
  const actual = cellText(value).toLowerCase();
  if (!actual) return false;
  return list.some((n) => actual === cellText(n).toLowerCase());
}

function whereSpecForColumn(col, options) {
  if (!col) return null;
  const fromOptions = options && options.whereValues && Object.prototype.hasOwnProperty.call(options.whereValues, col.key)
    ? options.whereValues[col.key]
    : undefined;
  if (fromOptions !== undefined) {
    const needles = [];
    const seen = new Set();
    addNeedle(needles, seen, fromOptions);
    return { needles, loose: false };
  }
  if (col.whereFrom && options && typeof options.resolveWhere === 'function') {
    const resolved = options.resolveWhere(col);
    if (resolved && typeof resolved === 'object' && !Array.isArray(resolved) && Array.isArray(resolved.needles)) {
      return resolved;
    }
    if (resolved !== undefined && resolved !== null && resolved !== '') {
      const needles = [];
      const seen = new Set();
      addNeedle(needles, seen, resolved);
      return { needles, loose: false };
    }
    return { needles: [], loose: false };
  }
  if (col.whereFrom) return null;
  if (col.where) return { needles: [col.where], loose: true };
  return null;
}

function emitColumns(cols) {
  const list = Array.isArray(cols) ? cols : [];
  const kept = list.filter((c) => {
    if (c.whereFrom && !c.unique && !c.explode) {
      const others = list.filter((o) => o && o.key !== c.key && !(o.whereFrom && !o.unique && !o.explode));
      if (others.length) return false;
    }
    return true;
  });
  return kept.length ? kept : list;
}

function isRowLocalWhereFrom(from) {
  const s = unwrapWhereToken(from).toLowerCase();
  return !!s && (s === 'this' || s.indexOf('this.') === 0);
}

function tableWhereSpec(where, options) {
  if (!where || !where.key) return null;
  if (isRowLocalWhereFrom(where.from)) return null;
  if (options && options.whereNeedles !== undefined) {
    const needles = [];
    const seen = new Set();
    addNeedle(needles, seen, options.whereNeedles);
    return { needles, loose: false };
  }
  if (where.from && options && typeof options.resolveWhere === 'function') {
    const spec = whereSpecForColumn({ key: where.key, whereFrom: where.from }, options);
    if (spec && Array.isArray(spec.needles) && spec.needles.length) return spec;
    return null;
  }
  if (where.value) return { needles: [where.value], loose: true };
  return null;
}

function projectTable(items, columns, options) {
  const cols = normalizeTableColumns(columns);
  if (!cols.length) return [];
  const where = normalizeTableWhere(options && options.tableWhere);
  const keys = new Set(cols.map((c) => c.key));
  if (where.key) {
    keys.add(where.key);
    (WHERE_KEY_ALIASES[where.key] || WHERE_KEY_ALIASES[String(where.key).toLowerCase()] || []).forEach((k) => keys.add(k));
  }
  let rows = (Array.isArray(items) ? items : []).map((item) => {
    const src = item && typeof item === 'object' && !Array.isArray(item)
      ? item
      : { value: item };
    const row = {};
    keys.forEach((key) => {
      row[key] = rowCell(src, key);
    });
    return row;
  });
  cols.forEach((c) => {
    const splitMail = c.unique && isMailLikeKey(c.key);
    if (!c.explode && !splitMail) return;
    const needsSplit = rows.some((r) => {
      const raw = r[c.key];
      if (Array.isArray(raw)) return true;
      if (raw && typeof raw === 'object') return true;
      return typeof raw === 'string' && /[,;\n]/.test(raw);
    });
    if (needsSplit || c.explode || splitMail) rows = explodeArrayColumn(rows, c.key);
  });
  const tableSpec = tableWhereSpec(where, options);
  if (tableSpec) {
    rows = rows.filter((r) => rowWhereTexts(r, where.key).some((t) => matchesWhereNeedles(t, tableSpec)));
  }
  cols.forEach((c) => {
    if (where.key && c.key === where.key && (c.whereFrom || c.where)) return;
    const spec = whereSpecForColumn(c, options);
    if (!spec && !c.where && !c.whereFrom) return;
    if (!spec && c.whereFrom) {
      rows = [];
      return;
    }
    if (!spec) return;
    rows = rows.filter((r) => matchesWhereNeedles(r[c.key], spec));
  });
  const uniqueKeys = cols.filter((c) => c.unique).map((c) => c.key);
  if (uniqueKeys.length) {
    const seen = new Set();
    rows = rows.filter((r) => {
      const k = uniqueKeys.map((key) => cellText(r[key]).toLowerCase()).join('\0');
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }
  const outCols = emitColumns(cols);
  const renamed = outCols.some((c) => c && c.as);
  if (outCols.length === 1 && !renamed) {
    return rows.map((r) => r[outCols[0].key]).filter((v) => cellText(v) !== '');
  }
  return rows.map((r) => {
    const next = {};
    outCols.forEach((c) => {
      next[c.as || c.key] = r[c.key];
    });
    return next;
  });
}

function projectTableFromContext(executor, context, field) {
  const slug = String((field && field.tableSource) || '').trim();
  if (!slug) return [];
  const cols = normalizeTableColumns(field && field.tableColumns);
  if (!cols.length) return [];
  let bag = null;
  if (executor && typeof executor.readDataTable === 'function') {
    bag = executor.readDataTable(context, slug);
  }
  const items = collectItems(bag);
  const resolveWhere = (col) => {
    if (!col || !col.whereFrom) return undefined;
    return { needles: collectPathNeedles(executor, context, col.whereFrom), loose: false };
  };
  return projectTable(items, cols, {
    tableWhere: tableWhereFromField(field),
    resolveWhere
  });
}

module.exports = {
  normalizeTableColumn,
  normalizeTableColumns,
  normalizeTableWhere,
  tableWhereFromField,
  rowCell,
  cellText,
  explodeArrayColumn,
  flattenMailCells,
  collectPathNeedles,
  projectTable,
  projectTableFromContext
};
