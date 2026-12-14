/**
 * RÔLE : types de blocs + cas d’une condition (données, pas fetch collection).
 * EXPOSE : window.AgentFlowConditionCases
 * DÉPEND DE : window.AgentFlowGraphNext
 * NE PAS : fetch API, lire state.docCollections.
 */
(function (global) {
  var GraphNext = global.AgentFlowGraphNext;

  function isConditionNode(node) {
    return !!(node && (node.brickId === 'condition' || node.brickId === 'logic-if'));
  }

  function isLoopNode(node) {
    return !!(node && node.brickId === 'loop');
  }

  function isFalsePort(port) {
    return port === 'false' || port === 'done';
  }

  function isCasePort(port) {
    var p = String(port || '');
    return p === 'default' || p.indexOf('case:') === 0;
  }

  function isVizOpPort(port) {
    var p = String(port || '');
    return p === 'create' || p === 'save' || p === 'delete';
  }

  function isCaseCondition(node) {
    var m = String((node && node.config && node.config.mode) || 'if').toLowerCase();
    return m === 'case' || m === 'switch' || m === 'cas';
  }

  function isCollectionCaseSource(node) {
    return isCaseCondition(node) && String((node && node.config && node.config.caseSource) || 'manual') === 'collection';
  }

  function conditionCaseCollectionId(node) {
    if (!node || !node.config) return '';
    return String(node.config.caseCollectionId || '').trim();
  }

  function newCaseId() {
    return 'c' + Math.random().toString(36).slice(2, 8);
  }

  function normalizeConditionCases(raw) {
    var list = Array.isArray(raw) ? raw : [];
    var out = [];
    var seen = {};
    list.forEach(function(item, i) {
      if (item == null) return;
      var id;
      var value;
      var label;
      var rowId = '';
      if (typeof item !== 'object') {
        value = String(item);
        id = newCaseId();
        label = value;
      } else {
        id = String(item.id || '').trim() || newCaseId();
        value = item.value != null ? String(item.value) : '';
        label = String(item.label || '').trim();
        rowId = String(item.rowId || '').trim();
      }
      if (seen[id]) id = newCaseId();
      seen[id] = true;
      out.push({ id: id, value: value, label: label || value || ('Cas ' + (i + 1)), rowId: rowId });
    });
    return out;
  }

  function ensureConditionCases(node) {
    if (!node || !isConditionNode(node)) return [];
    if (!node.config || typeof node.config !== 'object') node.config = {};
    var cases = normalizeConditionCases(node.config.cases);
    if (!isCollectionCaseSource(node) && cases.length < 2) {
      while (cases.length < 2) {
        cases.push({ id: newCaseId(), value: '', label: '', rowId: '' });
      }
    }
    node.config.cases = cases;
    if (!node.config.caseOp) node.config.caseOp = 'eq';
    return cases;
  }

  function casePortLabel(c) {
    var s = String((c && (c.label || c.value)) || '').trim() || 'Cas';
    if (s.length > 14) s = s.slice(0, 13) + '…';
    return s;
  }

  function collectionUpdatedMs(col) {
    if (!col || !col.updatedAt) return 0;
    var t = Date.parse(col.updatedAt);
    return Number.isFinite(t) ? t : 0;
  }

  function collectionRevisionOf(col) {
    if (!col || col.dataRevision == null || col.dataRevision === '') return null;
    var n = Number(col.dataRevision);
    return Number.isFinite(n) ? n : null;
  }

  function collectionVersionOf(col) {
    return String((col && col.version) || '').trim();
  }

  function pickCaseValueKey(node, fields) {
    var keys = (fields || []).map(function(f) { return f.key; }).filter(Boolean);
    var preferred = String((node && node.config && node.config.caseValueKey) || '').trim();
    if (preferred && keys.indexOf(preferred) !== -1) return preferred;
    var order = ['name', 'intention', 'slug', 'id', 'label'];
    for (var i = 0; i < order.length; i++) {
      if (keys.indexOf(order[i]) !== -1) return order[i];
    }
    return keys[0] || 'name';
  }

  function pickCaseLabelKey(node, fields, valueKey) {
    var keys = (fields || []).map(function(f) { return f.key; }).filter(Boolean);
    var preferred = String((node && node.config && node.config.caseLabelKey) || '').trim();
    if (preferred && keys.indexOf(preferred) !== -1) return preferred;
    if (keys.indexOf('label') !== -1) return 'label';
    if (keys.indexOf('name') !== -1) return 'name';
    return valueKey || keys[0] || 'name';
  }

  function rowCaseText(row, key) {
    if (!row) return '';
    if (key && row[key] != null && String(row[key]).trim()) return String(row[key]).trim();
    return '';
  }

  function casesFromCollectionRows(rows, valueKey, labelKey, prev) {
    var prevList = normalizeConditionCases(prev);
    var byRow = {};
    var byVal = {};
    prevList.forEach(function(c) {
      if (c.rowId) byRow[c.rowId] = c;
      byVal[String(c.value).toLowerCase()] = c;
    });
    var used = {};
    var out = [];
    (rows || []).forEach(function(row) {
      var value = rowCaseText(row, valueKey) || rowCaseText(row, 'name') || rowCaseText(row, 'intention');
      if (!value) return;
      var label = rowCaseText(row, labelKey) || value;
      var rowId = String((row && (row.id || row._id)) || '').trim();
      var prevCase = (rowId && byRow[rowId]) || byVal[value.toLowerCase()];
      var id = (prevCase && prevCase.id && !used[prevCase.id]) ? prevCase.id : ('r' + (rowId ? String(rowId).slice(-8) : newCaseId()));
      if (used[id]) id = newCaseId();
      used[id] = true;
      out.push({ id: id, value: value, label: label, rowId: rowId });
    });
    return out;
  }

  function pruneMissingCasePorts(node, cases) {
    var keep = { default: true };
    (cases || []).forEach(function(c) { keep['case:' + c.id] = true; });
    var map = GraphNext.nodeNextPortMap(node);
    Object.keys(map).forEach(function(p) {
      if (p.indexOf('case:') === 0 && !keep[p]) delete map[p];
    });
    node.nextPortIds = map;
    GraphNext.syncNextAliases(node);
  }

  function conditionPortLabel(node, portId) {
    var port = String(portId || '');
    if (port === 'true') return 'Vrai';
    if (port === 'false') return 'Faux';
    if (port === 'default') return 'Défaut';
    if (port.indexOf('case:') === 0) {
      var cid = port.slice(5);
      var found = normalizeConditionCases(node && node.config && node.config.cases).filter(function(c) {
        return c.id === cid;
      })[0];
      return found ? casePortLabel(found) : 'Cas';
    }
    return '';
  }

  function namedInputPorts(node) {
    if (isLoopNode(node)) {
      return [{ id: 'return', label: 'Retour', css: 'return', side: 'bottom-right' }];
    }
    return null;
  }

  var api = {
    isConditionNode: isConditionNode,
    isLoopNode: isLoopNode,
    isFalsePort: isFalsePort,
    isCasePort: isCasePort,
    isVizOpPort: isVizOpPort,
    isCaseCondition: isCaseCondition,
    isCollectionCaseSource: isCollectionCaseSource,
    conditionCaseCollectionId: conditionCaseCollectionId,
    newCaseId: newCaseId,
    normalizeConditionCases: normalizeConditionCases,
    ensureConditionCases: ensureConditionCases,
    casePortLabel: casePortLabel,
    collectionUpdatedMs: collectionUpdatedMs,
    collectionRevisionOf: collectionRevisionOf,
    collectionVersionOf: collectionVersionOf,
    pickCaseValueKey: pickCaseValueKey,
    pickCaseLabelKey: pickCaseLabelKey,
    rowCaseText: rowCaseText,
    casesFromCollectionRows: casesFromCollectionRows,
    pruneMissingCasePorts: pruneMissingCasePorts,
    conditionPortLabel: conditionPortLabel,
    namedInputPorts: namedInputPorts
  };
  global.AgentFlowConditionCases = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
