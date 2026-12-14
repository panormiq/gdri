/**
 * Mapper une sortie mail en tableau : chaque champ (to / subject / body)
 * choisit sa source (saisie manuelle ou tableau amont).
 * Fichier : backend/core/agent-flow/mailMapRows.js
 */

const MAIL_SLOTS = ['to', 'subject', 'body', 'attachments'];

function slotSourceOf(map, slot) {
  if (!map) return '';
  const ss = map.slotSource;
  if (ss && typeof ss === 'object' && !Array.isArray(ss)) {
    if (Object.prototype.hasOwnProperty.call(ss, slot)) {
      return String(ss[slot] || '').trim();
    }
    if (Object.keys(ss).length) return '';
  }
  return String(map.tableSource || '').trim();
}

function driverSource(map) {
  return slotSourceOf(map, 'to');
}

function slotColumnsForSource(map, source) {
  const src = String(source || '').trim();
  if (!src || !map) return [];
  const slotMap = map.slotMap && typeof map.slotMap === 'object' ? map.slotMap : {};
  const slotFlags = map.slotFlags && typeof map.slotFlags === 'object' ? map.slotFlags : {};
  const cols = [];
  MAIL_SLOTS.forEach((slot) => {
    if (slotSourceOf(map, slot) !== src) return;
    const key = String(slotMap[slot] || '').trim();
    if (!key) return;
    const flag = slotFlags[slot] && typeof slotFlags[slot] === 'object' ? slotFlags[slot] : {};
    cols.push({
      key,
      as: slot,
      explode: slot === 'to' ? flag.explode !== false : !!flag.explode,
      unique: !!flag.unique
    });
  });
  return cols;
}

function asMailRow(item) {
  if (item && typeof item === 'object' && !Array.isArray(item)) return { ...item };
  return { to: item == null ? '' : item };
}

function cellOf(item, slot) {
  if (item == null) return '';
  if (item && typeof item === 'object' && !Array.isArray(item)) {
    if (item[slot] != null && item[slot] !== '') return item[slot];
    return '';
  }
  return slot === 'to' ? item : '';
}

function interpolateRowValue(executor, context, locals, value) {
  if (typeof value !== 'string') return value;
  if (!executor || typeof executor.interpolateCompose !== 'function') return value;
  return executor.interpolateCompose(value, context, locals || {});
}

function scalarTemplate(raw) {
  if (raw == null || raw === '') return '';
  if (Array.isArray(raw)) return '';
  return String(raw);
}

function itemEmail(item) {
  if (item == null || item === '') return '';
  if (typeof item !== 'object' || Array.isArray(item)) return String(item);
  const nested = item.values && typeof item.values === 'object' ? item.values : null;
  const pick = (...vals) => {
    for (let i = 0; i < vals.length; i += 1) {
      const v = vals[i];
      if (v == null || v === '') continue;
      if (Array.isArray(v)) {
        const first = v.map((x) => String(x == null ? '' : x).trim()).filter(Boolean)[0];
        if (first) return first;
        continue;
      }
      return v;
    }
    return '';
  };
  return pick(
    item.to,
    item.destinataire,
    item.mail,
    item.email,
    item.from,
    item.liste_mail,
    item.texte,
    item.text,
    item.rendu,
    item.value,
    nested && (nested.to || nested.mail || nested.email || nested.texte || nested.text || nested.rendu)
  );
}

function sanitizeTableVar(raw, fallback) {
  const fb = String(fallback || 'ligne').trim() || 'ligne';
  const s = String(raw || '').trim();
  if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s)) return s;
  const n = s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^(\d)/, '_$1')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(n)) return n;
  return fb;
}

function tableVarOf(map) {
  const raw = (map && map.tableVar)
    || (map && map.fields && map.fields.to && map.fields.to.tableVar)
    || '';
  return sanitizeTableVar(raw, 'ligne');
}

function localsForItem(item, slug, index, varName) {
  const row = item && typeof item === 'object' && !Array.isArray(item)
    ? { ...item }
    : { value: item, mail: item, to: item, email: item };
  const email = itemEmail(row);
  if (email) {
    if (row.to == null || row.to === '') row.to = email;
    if (row.destinataire == null || row.destinataire === '') row.destinataire = email;
    if (row.mail == null || row.mail === '') row.mail = email;
  }
  const name = sanitizeTableVar(varName, 'ligne');
  const locals = {
    ...row,
    item: row,
    i: index,
    itemIndex: index,
    itemNumber: index + 1,
    __loopSlug: slug,
    __indexName: name,
    __rowVar: name,
    __rowIndex: index,
    __rowSlug: slug
  };
  if (slug) locals[slug] = row;
  if (name && name !== slug) locals[name] = row;
  return locals;
}

function explodeMailSourceItems(items) {
  const out = [];
  (Array.isArray(items) ? items : []).forEach((item) => {
    const raw = item && typeof item === 'object'
      ? (item.liste_mail || item.mail || item.to || item.email || item.texte || item.text || item.value)
      : item;
    const emails = Array.isArray(raw)
      ? raw.map((v) => String(v == null ? '' : v).trim()).filter(Boolean)
      : String(raw == null ? '' : raw).split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
    if (emails.length <= 1) {
      out.push(item);
      return;
    }
    emails.forEach((e) => {
      out.push({
        ...(item && typeof item === 'object' ? item : {}),
        liste_mail: e,
        mail: e,
        to: e,
        text: e,
        value: e
      });
    });
  });
  return out;
}

function sourceItems(executor, context, map) {
  const slug = String(
    (map && map.tableSource)
    || (map && map.fields && map.fields.to && map.fields.to.tableSource)
    || ''
  ).trim();
  if (!slug) return [];
  const { collectItems } = require('./dataTable');
  const { projectTable, tableWhereFromField, collectPathNeedles } = require('./tableProject');
  const bag = executor && typeof executor.readDataTable === 'function'
    ? executor.readDataTable(context, slug)
    : null;
  const items = explodeMailSourceItems(collectItems(bag));
  const where = tableWhereFromField({
    tableWhere: (map && map.tableWhere)
      || (map && map.fields && map.fields.to && map.fields.to.tableWhere)
  });
  const sample = items.find((it) => it && typeof it === 'object' && !Array.isArray(it));
  const cols = sample
    ? Object.keys(sample).filter((k) => k && k.charAt(0) !== '_').map((k) => ({ key: k }))
    : [{ key: 'value' }];
  if (!cols.length) cols.push({ key: 'value' });
  return projectTable(items, cols, {
    tableWhere: where,
    resolveWhere: (col) => {
      if (!col || !col.whereFrom) return undefined;
      return { needles: collectPathNeedles(executor, context, col.whereFrom), loose: false };
    }
  });
}

function expandTemplatesOnSource(executor, context, map) {
  const slug = String(
    (map && map.tableSource)
    || (map && map.fields && map.fields.to && map.fields.to.tableSource)
    || ''
  ).trim();
  const values = map.values && typeof map.values === 'object' ? map.values : {};
  return sourceItems(executor, context, map).map((item, i) => {
    const locals = localsForItem(item, slug, i, tableVarOf(map));
    const toTpl = scalarTemplate(values.to);
    let to = toTpl ? interpolateRowValue(executor, context, locals, toTpl) : '';
    to = String(to == null ? '' : to).trim();
    if (!to || (to.charAt(0) === '[' && to.charAt(to.length - 1) === ']')) {
      to = String(itemEmail(item) || '').trim();
    }
    locals.to = to;
    locals.destinataire = to;
    const subjectTpl = scalarTemplate(values.subject);
    const bodyTpl = scalarTemplate(values.body);
    const attTpl = scalarTemplate(values.attachments);
    return {
      ...asMailRow(item),
      to,
      subject: subjectTpl
        ? interpolateRowValue(executor, context, locals, subjectTpl)
        : (item && (item.subject || item.sujet) || ''),
      body: bodyTpl
        ? interpolateRowValue(executor, context, locals, bodyTpl)
        : (item && (item.body || item.text || item.message) || ''),
      attachments: attTpl
        ? interpolateRowValue(executor, context, locals, attTpl)
        : (item && item.attachments) || ''
    };
  }).filter((row) => String((row && row.to) || '').trim() !== '');
}

function projectSlot(executor, context, map, slot) {
  const src = slotSourceOf(map, slot);
  const col = String((map.slotMap && map.slotMap[slot]) || '').trim();
  if (!src || !col) return [];
  const { projectTableFromContext } = require('./tableProject');
  const where = slot === 'to'
    ? (map.tableWhere || (map.fields && map.fields.to && map.fields.to.tableWhere))
    : ((map.slotWhere && map.slotWhere[slot]) || undefined);
  return projectTableFromContext(executor, context, {
    tableSource: src,
    tableColumns: [{
      key: col,
      as: slot,
      explode: slot === 'to'
        ? !((map.slotFlags && map.slotFlags.to && map.slotFlags.to.explode) === false)
        : !!(map.slotFlags && map.slotFlags[slot] && map.slotFlags[slot].explode),
      unique: !!(map.slotFlags && map.slotFlags[slot] && map.slotFlags[slot].unique)
    }],
    tableWhere: where
  });
}

function applySlotValues(rows, slot, values, zip) {
  const list = Array.isArray(rows) ? rows : [];
  if (!slot) return list;
  if (Array.isArray(zip) && zip.length) {
    return list.map((row, i) => {
      const item = zip.length === 1 ? zip[0] : zip[i];
      const v = cellOf(item, slot);
      if (v == null || v === '') return row;
      if (row[slot] != null && row[slot] !== '') return row;
      return { ...row, [slot]: v };
    });
  }
  if (values == null || values === '') return list;
  return list.map((row) => {
    if (row[slot] != null && row[slot] !== '') return row;
    return { ...row, [slot]: values };
  });
}

function buildMailRowsFromMap(executor, context, map, rendered) {
  if (!map || map.table !== true) {
    return Array.isArray(rendered && rendered.to) ? rendered.to : [];
  }
  const source = String(
    map.tableSource
    || (map.fields && map.fields.to && map.fields.to.tableSource)
    || ''
  ).trim();
  const mappedCol = String((map.slotMap && map.slotMap.to) || '').trim();
  if (source && !mappedCol) {
    return expandTemplatesOnSource(executor, context, map);
  }
  const driver = driverSource(map);
  const values = map.values && typeof map.values === 'object' ? map.values : {};
  let rows;
  if (driver) {
    const projected = Array.isArray(rendered && rendered.to) ? rendered.to : [];
    rows = (projected.length ? projected : projectSlot(executor, context, map, 'to')).map(asMailRow);
  } else {
    const raw = values.to != null ? values.to : (rendered && rendered.to);
    const list = Array.isArray(raw) ? raw : (raw == null || raw === '' ? [] : [raw]);
    rows = list.map(asMailRow);
  }
  ['subject', 'body', 'attachments'].forEach((slot) => {
    const src = slotSourceOf(map, slot);
    if (src && src === driver) return;
    if (src) {
      rows = applySlotValues(rows, slot, null, projectSlot(executor, context, map, slot));
      return;
    }
    let manual = values[slot];
    if (Array.isArray(manual)) manual = manual[0];
    manual = interpolateRowValue(executor, context, rendered, manual);
    rows = applySlotValues(rows, slot, manual, null);
  });
  return rows.filter((row) => String((row && (row.to || row.mail || row.email)) || '').trim() !== '');
}

function mergeOutputMapMailRows(executor, config, context, rendered) {
  if (!rendered || typeof rendered !== 'object') return;
  const maps = config && config.outputMaps;
  if (!maps || typeof maps !== 'object' || Array.isArray(maps)) return;
  Object.keys(maps).forEach((id) => {
    const map = maps[id];
    if (!map || map.table !== true) return;
    rendered.to = buildMailRowsFromMap(executor, context, map, rendered);
  });
}

module.exports = {
  MAIL_SLOTS,
  slotSourceOf,
  driverSource,
  slotColumnsForSource,
  asMailRow,
  sourceItems,
  expandTemplatesOnSource,
  buildMailRowsFromMap,
  mergeOutputMapMailRows,
  sanitizeTableVar,
  tableVarOf,
  localsForItem
};
