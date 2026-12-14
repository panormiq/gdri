/**
 * Grouper un tableau de couples mail/intention, puis pivoter
 * vers une ligne par destinataire unique (règles route-intention).
 * Fichier : backend/core/agent-flow/tableGroup.js
 */

const { collectItems, looksLikeIntentionList, intentionEntry } = require('./dataTable');
const { namespaceBag, nsOrder } = require('./nodeNamespace');
const { sanitizeRouteConfig, normalizeRouteTarget } = require('./intentionPresets');

function listOf(value) {
  if (Array.isArray(value)) return value;
  if (value && typeof value === 'object' && Array.isArray(value.items)) return value.items;
  return null;
}

function emailKey(value) {
  return String(value || '').trim().toLowerCase();
}

function asEmailList(raw) {
  if (raw == null || raw === '') return [];
  if (Array.isArray(raw)) return raw.flatMap(asEmailList);
  if (typeof raw === 'object') {
    return asEmailList(raw.email || raw.mail || raw.to || raw.value || raw.text);
  }
  return String(raw)
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function emailsFromCatalogRow(row) {
  if (!row || typeof row !== 'object') return [];
  return asEmailList(row.mail || row.mails || row.emails || row.toList || row.to || row.destinataire);
}

function toMapFromCatalog(catalog) {
  const map = Object.create(null);
  const rows = Array.isArray(catalog)
    ? catalog
    : (listOf(catalog) || (catalog && Array.isArray(catalog.intentions) ? catalog.intentions : []) || []);
  rows.forEach((row) => {
    let entry = null;
    if (typeof row === 'string' || typeof row === 'number') {
      const s = String(row).trim();
      if (s) entry = { id: s, name: s };
    } else {
      entry = intentionEntry(row);
    }
    const lk = String((entry && (entry.id || entry.name)) || '').trim().toLowerCase();
    if (!lk) return;
    const emails = emailsFromCatalogRow(row);
    if (!emails.length) return;
    if (!map[lk]) map[lk] = [];
    const seen = new Set(map[lk].map(emailKey));
    emails.forEach((e) => {
      const raw = String(e || '').trim();
      const k = emailKey(raw);
      if (!raw || seen.has(k)) return;
      seen.add(k);
      map[lk].push(raw);
    });
  });
  return map;
}

function mergeToMaps(...maps) {
  const out = Object.create(null);
  maps.forEach((map) => {
    if (!map || typeof map !== 'object') return;
    Object.keys(map).forEach((key) => {
      const emails = Array.isArray(map[key]) ? map[key] : [];
      if (!out[key]) out[key] = [];
      const seen = new Set(out[key].map(emailKey));
      emails.forEach((e) => {
        const raw = String(e || '').trim();
        const k = emailKey(raw);
        if (!raw || seen.has(k)) return;
        seen.add(k);
        out[key].push(raw);
      });
    });
  });
  return out;
}

function intentionOf(row) {
  if (!row || typeof row !== 'object') return '';
  return String(row.intention || row.intention_principale || row.intentionId || '').trim();
}

function looksLikeIntentionGroups(rows) {
  const list = listOf(rows);
  const row = list && list[0];
  return !!(row && Array.isArray(row.couples) && intentionOf(row) && !row.from && !row.subject);
}

function looksLikeDestGroups(rows) {
  const list = listOf(rows);
  const row = list && list[0];
  return !!(row && Array.isArray(row.couples) && Array.isArray(row.chapitres)
    && (row.to || row.destinataire));
}

function coupleKey(row) {
  if (!row || typeof row !== 'object') return '';
  if (row.sourceItemIndex != null && row.sourceItemIndex !== '') {
    return 'i:' + String(row.sourceItemIndex) + ':' + intentionOf(row).toLowerCase();
  }
  return [
    String(row.from || row.expediteur || ''),
    String(row.subject || row.sujet || ''),
    String(row.text || row.body || '').slice(0, 80),
    intentionOf(row)
  ].join('|').toLowerCase();
}

function zipCouples(mails, analyses) {
  const src = Array.isArray(mails) ? mails : [];
  const ia = Array.isArray(analyses) ? analyses : [];
  return src.map((mail, i) => {
    const row = mail && typeof mail === 'object' ? mail : { text: mail };
    const hit = ia.find((a) => a && Number(a.sourceItemIndex) === i) || ia[i] || {};
    const iaRow = hit && typeof hit === 'object' ? hit : {};
    const intention = intentionOf(iaRow) || intentionOf(row) || 'generic';
    const couple = { ...row };
    couple.intention = intention;
    couple.intention_principale = intention;
    if (iaRow.confiance != null && iaRow.confiance !== '') couple.confiance = iaRow.confiance;
    if (iaRow.resume != null && iaRow.resume !== '') couple.resume = iaRow.resume;
    if (couple.sourceItemIndex == null) couple.sourceItemIndex = i;
    return couple;
  });
}

function findIaItems(prev) {
  const ns = namespaceBag(prev);
  const order = nsOrder(prev);
  for (let i = order.length - 1; i >= 0; i -= 1) {
    const bag = ns[order[i]];
    if (!bag || typeof bag !== 'object') continue;
    const type = String(bag.type || '');
    if (type === 'ia-result' || type === 'analyse-result' || type === 'ia') {
      return collectItems(bag);
    }
  }
  const list = listOf(prev);
  if (list && list.length && !list[0].couples
    && (intentionOf(list[0]) || list[0].resume != null || list[0].confiance != null)
    && !(list[0].from || list[0].subject || list[0].expediteur)) {
    return list;
  }
  return [];
}

function flattenCouples(rows) {
  const list = listOf(rows) || [];
  const out = [];
  list.forEach((row) => {
    if (row && Array.isArray(row.couples) && row.couples.length) {
      row.couples.forEach((c) => out.push(c));
    }
  });
  return out;
}

function collectCouples(executor, context, config) {
  const prev = (context && context.previous) || {};
  const direct = listOf(prev);
  if (looksLikeIntentionGroups(direct) || looksLikeDestGroups(direct)) {
    const flat = flattenCouples(direct);
    if (flat.length) return flat;
  }
  let mails = [];
  const slug = config && String(config.sourceSlug || config.fieldSource || '').trim();
  if (executor && typeof executor.readDataTable === 'function') {
    const table = executor.readDataTable(context, slug);
    mails = collectItems(table);
  }
  if (!mails.length) mails = collectItems(prev);
  const ia = findIaItems(prev);
  if (mails.length && mails.every((m) => intentionOf(m)) && !ia.length) {
    return zipCouples(mails, []);
  }
  return zipCouples(mails, ia);
}

function catalogValues(list) {
  const rows = Array.isArray(list)
    ? list
    : (listOf(list) || (list && Array.isArray(list.intentions) ? list.intentions : []) || []);
  const out = [];
  const seen = new Set();
  rows.forEach((row) => {
    let entry = null;
    if (typeof row === 'string' || typeof row === 'number') {
      const s = String(row).trim();
      if (s) entry = { id: s, name: s };
    } else {
      entry = intentionEntry(row);
    }
    if (!entry) return;
    const id = String(entry.id || entry.name || '').trim();
    const lk = id.toLowerCase();
    if (!lk || seen.has(lk)) return;
    seen.add(lk);
    out.push({ id, name: String(entry.name || id) });
  });
  return out;
}

function asCatalog(raw) {
  if (!raw) return [];
  if (Array.isArray(raw.intentions) && raw.intentions.length) return raw.intentions;
  if (looksLikeIntentionList(raw)) {
    return Array.isArray(raw) ? raw : (listOf(raw) || raw.intentions || []);
  }
  const items = listOf(raw) || collectItems(raw);
  if (items && items.length) return items;
  return [];
}

/**
 * Une table par valeur de la liste (inconnue à l’avance).
 * Les lignes du tableau tombent dans le seau dont la valeur matche (intention).
 */
function groupByList(rows, catalog) {
  const keys = catalogValues(catalog);
  if (!keys.length) return groupByField(rows, 'intention');
  const map = Object.create(null);
  keys.forEach((k) => {
    map[k.id.toLowerCase()] = {
      intention: k.name || k.id,
      name: k.name || k.id,
      couples: [],
      couplesCount: 0
    };
  });
  const hasGeneric = Object.prototype.hasOwnProperty.call(map, 'generic');
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    const raw = row && typeof row === 'object' ? row : { text: row };
    const lk = intentionOf(raw).toLowerCase();
    if (lk && map[lk]) map[lk].couples.push(raw);
    else if (hasGeneric) map.generic.couples.push(raw);
  });
  return keys.map((k) => {
    const g = map[k.id.toLowerCase()];
    g.couplesCount = g.couples.length;
    return g;
  });
}

function groupByField(rows, field) {
  const keyName = String(field || 'intention').trim() || 'intention';
  const list = Array.isArray(rows) ? rows : [];
  const order = [];
  const map = Object.create(null);
  list.forEach((row) => {
    const raw = row && typeof row === 'object' ? row : { text: row };
    let key = keyName === 'intention' || keyName === 'intention_principale'
      ? intentionOf(raw)
      : String(raw[keyName] != null ? raw[keyName] : '').trim();
    if (!key) key = 'generic';
    const lk = key.toLowerCase();
    if (!map[lk]) {
      map[lk] = { intention: key, couples: [], couplesCount: 0 };
      if (keyName !== 'intention' && keyName !== 'intention_principale') {
        map[lk][keyName] = key;
      }
      order.push(lk);
    }
    map[lk].couples.push(raw);
  });
  return order.map((lk) => {
    const g = map[lk];
    g.couplesCount = g.couples.length;
    return g;
  });
}

function attachToLists(groups, toMap) {
  const map = toMap && typeof toMap === 'object' ? toMap : {};
  return (Array.isArray(groups) ? groups : []).map((g) => {
    const key = intentionOf(g).toLowerCase();
    const emails = Array.isArray(map[key]) ? map[key] : (Array.isArray(g.toList) ? g.toList : []);
    const seen = new Set();
    const toList = [];
    emails.forEach((e) => {
      const raw = String(e || '').trim();
      const k = emailKey(raw);
      if (!raw || seen.has(k)) return;
      seen.add(k);
      toList.push(raw);
    });
    return {
      ...g,
      toList,
      to: toList.join(', '),
      destinataire: toList.join(', ')
    };
  });
}

function uniqueDestinataires(groups) {
  const order = [];
  const map = Object.create(null);
  (Array.isArray(groups) ? groups : []).forEach((g) => {
    const emails = Array.isArray(g.toList) && g.toList.length
      ? g.toList
      : String(g.to || g.destinataire || '').split(',').map((e) => e.trim()).filter(Boolean);
    const couples = Array.isArray(g.couples) ? g.couples : [];
    emails.forEach((email) => {
      const raw = String(email || '').trim();
      const k = emailKey(raw);
      if (!raw) return;
      if (!map[k]) {
        map[k] = { to: raw, destinataire: raw, toList: [raw], couples: [], seen: new Set() };
        order.push(k);
      }
      couples.forEach((c) => {
        const id = coupleKey(c) || JSON.stringify(c);
        if (map[k].seen.has(id)) return;
        map[k].seen.add(id);
        map[k].couples.push(c);
      });
    });
  });
  return order.map((k) => {
    const row = map[k];
    delete row.seen;
    const chapitres = groupByField(row.couples, 'intention').map((ch) => ({
      intention: ch.intention,
      couples: ch.couples,
      couplesCount: ch.couplesCount
    }));
    return {
      to: row.to,
      destinataire: row.destinataire,
      toList: row.toList,
      couples: row.couples,
      couplesCount: row.couples.length,
      chapitres
    };
  });
}

function tableEnvelope(rows, extra) {
  const list = Array.isArray(rows) ? rows : [];
  const first = list[0] || null;
  return {
    ok: true,
    type: (extra && extra.type) || 'data-message',
    items: list,
    item: first,
    itemIndex: 0,
    itemsCount: list.length,
    length: list.length,
    empty: !list.length,
    to: first && (first.to || first.destinataire) ? String(first.to || first.destinataire) : '',
    destinataire: first && (first.destinataire || first.to) ? String(first.destinataire || first.to) : '',
    intention: first && first.intention ? first.intention : '',
    couples: (first && first.couples) || [],
    couplesCount: first && first.couplesCount != null ? first.couplesCount : ((first && first.couples && first.couples.length) || 0),
    chapitres: (first && first.chapitres) || undefined,
    ...(extra || {})
  };
}

async function resolveToMap(executor, flow, groups) {
  const map = Object.create(null);
  if (!executor || !flow || !executor.brickConfig) return map;
  const doc = await executor.brickConfig.getConfig(flow._id, 'route-intention');
  const fallback = (executor.brickConfig.getDefaultRouteConfig
    && executor.brickConfig.getDefaultRouteConfig()) || {};
  const routeCfg = sanitizeRouteConfig((doc && doc.config) || fallback);
  const seen = new Set();
  for (let i = 0; i < (groups || []).length; i += 1) {
    const intention = intentionOf(groups[i]);
    const lk = intention.toLowerCase();
    if (!lk || seen.has(lk)) continue;
    seen.add(lk);
    const matched = (routeCfg.rules || []).find((r) => {
      const when = (r.when && r.when.intention) || '';
      return String(when).toLowerCase() === lk;
    });
    const target = normalizeRouteTarget((matched && matched.target) || routeCfg.defaultTarget || {});
    let emails = [];
    if (target.type === 'emails') {
      emails = Array.isArray(target.to) ? target.to : [];
    } else if (target.type === 'annuaire-service' && target.serviceId && executor.resolveAnnuaireServiceEmails) {
      emails = await executor.resolveAnnuaireServiceEmails(flow.entrepriseId, target.serviceId);
    }
    map[lk] = (emails || []).map((e) => String(e || '').trim()).filter(Boolean);
  }
  return map;
}

function resolveGroupList(executor, context, config) {
  const slug = String((config && (config.listSlug || config.list)) || '').trim();
  if (slug && executor && typeof executor.readDataTable === 'function') {
    const bag = executor.readDataTable(context, slug);
    const cat = asCatalog(bag);
    if (cat.length) return cat;
  }
  if (executor && typeof executor.readIntentionCatalog === 'function') {
    const cat = executor.readIntentionCatalog(context);
    if (cat && cat.length) return cat;
  }
  return [];
}

async function resolveMergedToMap(executor, flow, groups, catalog) {
  const fromList = toMapFromCatalog(catalog);
  const fromRoute = await resolveToMap(executor, flow, groups);
  return mergeToMaps(fromList, fromRoute);
}

async function runTableGroup(executor, flow, config, context) {
  const couples = collectCouples(executor, context, config || {});
  const catalog = resolveGroupList(executor, context, config || {});
  const groups = groupByList(couples, catalog);
  const toMap = await resolveMergedToMap(executor, flow, groups, catalog);
  const withRoute = attachToLists(groups, toMap);
  return tableEnvelope(withRoute, {
    type: 'intention-groups',
    groupedBy: 'list',
    listCount: catalogValues(catalog).length
  });
}

async function runTableUniqueTo(executor, flow, config, context) {
  const prev = (context && context.previous) || {};
  const direct = listOf(prev);
  if (looksLikeDestGroups(direct)) {
    return tableEnvelope(direct, { type: 'dest-groups' });
  }
  let groups;
  if (looksLikeIntentionGroups(direct)) {
    groups = direct.slice();
    const missing = groups.some((g) => !Array.isArray(g.toList) || !g.toList.length);
    if (missing) {
      const catalog = resolveGroupList(executor, context, config || {});
      const toMap = await resolveMergedToMap(executor, flow, groups, catalog);
      groups = attachToLists(groups, toMap);
    }
  } else {
    const grouped = await runTableGroup(executor, flow, config || {}, context);
    groups = grouped.items || [];
  }
  return tableEnvelope(uniqueDestinataires(groups), { type: 'dest-groups' });
}

module.exports = {
  listOf,
  asEmailList,
  intentionOf,
  zipCouples,
  collectCouples,
  catalogValues,
  emailsFromCatalogRow,
  toMapFromCatalog,
  mergeToMaps,
  groupByList,
  groupByField,
  attachToLists,
  uniqueDestinataires,
  tableEnvelope,
  looksLikeIntentionGroups,
  looksLikeDestGroups,
  runTableGroup,
  runTableUniqueTo
};
