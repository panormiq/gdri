/**
 * HTML d’app (page + CRUD) dans le moteur templates v3.
 * Le catalogue production est la graine ; l’entité l’édite.
 */

const { ObjectId } = require('mongodb');
const {
  getProductionTemplate,
  fillProductionHtml,
  buildProductionLocals,
  renderProductionTemplate
} = require('./productionTemplates');
const { ensureCrudNav } = require('./crudAppNav');

const VIZ_HTML_IDS = [
  'page-layout',
  'collection-card',
  'collection-items',
  'collection-tabs',
  'collection-form'
];

function catalogVizHtmlTemplates() {
  return VIZ_HTML_IDS.map((id) => getProductionTemplate(id)).filter(Boolean);
}

function productionIdOf(doc) {
  return String(
    (doc && (doc.productionTemplateId
      || (doc.metadata && doc.metadata.productionTemplateId)))
    || ''
  ).trim();
}

function entrepriseRef(entrepriseId) {
  const s = String(entrepriseId || '').trim();
  if (s && ObjectId.isValid(s) && s.length === 24) return new ObjectId(s);
  return entrepriseId || null;
}

function seedName(prod) {
  return String((prod && prod.title) || (prod && prod.id) || 'CRUD');
}

function seedDoc(prod, entrepriseId) {
  const now = new Date();
  return {
    name: seedName(prod),
    kind: 'html',
    content: String(prod.html || ''),
    productionTemplateId: prod.id,
    blockContract: { brickId: 'visualization', version: '1.0.0' },
    fills: { body: true },
    defaultCollection: null,
    additionalCollections: [],
    inputSources: [],
    entrepriseId: entrepriseRef(entrepriseId),
    createdAt: now,
    updatedAt: now
  };
}

async function ensureVizHtmlTemplates(entrepriseDb, entrepriseId) {
  const col = entrepriseDb.collection('templates');
  const existing = await col.find({ productionTemplateId: { $in: VIZ_HTML_IDS } }).toArray();
  const have = {};
  existing.forEach((doc) => {
    const id = productionIdOf(doc);
    if (id) have[id] = doc;
  });
  const catalog = catalogVizHtmlTemplates();
  const now = new Date();
  for (let i = 0; i < catalog.length; i += 1) {
    const prod = catalog[i];
    const prev = have[prod.id];
    if (!prev) {
      await col.insertOne(seedDoc(prod, entrepriseId));
      continue;
    }
    const name = seedName(prod);
    const patch = { name, kind: 'html', updatedAt: now };
    if (prod.id === 'page-layout') {
      const nextHtml = ensureCrudNav(String(prev.content || ''));
      if (nextHtml && nextHtml !== String(prev.content || '')) patch.content = nextHtml;
    }
    const renamed = String(prev.name || '') !== name || String(prev.kind || '') !== 'html';
    if (renamed || patch.content) {
      await col.updateOne({ _id: prev._id }, { $set: patch });
    }
  }
  return col.find({ productionTemplateId: { $in: VIZ_HTML_IDS } }).sort({ name: 1 }).toArray();
}

function canvasNodesOf(flow) {
  const canvas = flow && flow.canvas;
  return (canvas && Array.isArray(canvas.nodes)) ? canvas.nodes : [];
}

async function loadVizLayoutsForFlow(flow) {
  const empty = { layouts: {}, charte: null };
  const map = {};
  if (!flow || !flow.entrepriseId) return empty;
  try {
    const vizNodes = canvasNodesOf(flow).filter((n) => n && n.brickId === 'visualization');
    if (!vizNodes.length) return empty;
    const database = require('../../config/database');
    const db = await database.getEntrepriseDb(flow.entrepriseId);
    const ids = [];
    const prodIds = [];
    vizNodes.forEach((n) => {
      const tid = String((n.config && n.config.templateId) || '').trim();
      if (/^[a-fA-F0-9]{24}$/.test(tid)) ids.push(new ObjectId(tid));
      const viz = String((n.config && (n.config.visualizationId || n.config.productionTemplateId)) || '').trim();
      if (viz) prodIds.push(viz);
    });
    const or = [];
    if (ids.length) or.push({ _id: { $in: ids } });
    if (prodIds.length) or.push({ productionTemplateId: { $in: prodIds } });
    if (!or.length) return empty;
    const docs = await db.collection('templates').find({ $or: or }).toArray();
    const byOid = {};
    const byProd = {};
    docs.forEach((d) => {
      byOid[String(d._id)] = d;
      const p = productionIdOf(d);
      if (p) byProd[p] = d;
    });
    vizNodes.forEach((n) => {
      const tid = String((n.config && n.config.templateId) || '').trim();
      const viz = String((n.config && (n.config.visualizationId || n.config.productionTemplateId)) || '').trim();
      const doc = byOid[tid] || byProd[viz];
      if (doc && String(doc.content || '').trim()) map[n.id] = String(doc.content);
    });
    const shell = byProd['page-layout'] || docs[0] || null;
    return { layouts: map, charte: charteOfTemplateDoc(shell) };
  } catch (err) {
    console.warn('vizHtmlTemplate:', err && err.message);
    return { layouts: map, charte: null };
  }
}

function charteOfTemplateDoc(doc) {
  const gs = doc && doc.generalStyles;
  if (!gs || typeof gs !== 'object') return null;
  if (gs.crudProject && gs.crudProject.charte) return gs.crudProject.charte;
  if (gs.htmlCharte) return gs.htmlCharte;
  return null;
}

function layoutHtmlOf(node, config, context) {
  const fromCfg = String((config && (config.layoutHtml || config.templateHtml)) || '').trim();
  if (fromCfg) return fromCfg;
  const layouts = context && context.__vizLayouts;
  const id = node && node.id;
  if (layouts && id && layouts[id]) return String(layouts[id] || '');
  return '';
}

function renderVizLayout(tid, locals, layoutHtml) {
  const html = String(layoutHtml || '').trim();
  if (html) return fillProductionHtml(html, buildProductionLocals(locals || {}));
  return renderProductionTemplate(tid, locals);
}

module.exports = {
  VIZ_HTML_IDS,
  catalogVizHtmlTemplates,
  productionIdOf,
  ensureVizHtmlTemplates,
  loadVizLayoutsForFlow,
  charteOfTemplateDoc,
  layoutHtmlOf,
  renderVizLayout
};
