/**
 * Templates d'agent. Le prompt d'un bloc IA vient d'ici, section « agents ».
 * Fichier : backend/core/agent-flow/agentTemplates.js
 */

const { ObjectId } = require('mongodb');
const { CATALOG } = require('./productionTemplates');
const { productionTemplate } = require('./evdakinaFlow');

function promptDocs() {
  const rows = CATALOG.filter((item) => item && item.usage === 'ia' && item.kind === 'prompt');
  const eva = productionTemplate();
  if (eva && eva.id && !rows.some((item) => item.id === eva.id)) rows.push(eva);
  return rows;
}

function contentOf(doc) {
  const values = (doc && doc.values) || {};
  const parts = [];
  if (String(values.context || '').trim()) parts.push(String(values.context).trim());
  if (String(values.prompt || '').trim()) parts.push(String(values.prompt).trim());
  if (String(values.rag || '').trim()) parts.push(String(values.rag).trim());
  if (String(doc.outputHint || '').trim()) {
    const title = doc.outputFormat === 'json' ? 'Réponds uniquement en JSON :' : 'Format de sortie :';
    parts.push(`${title}\n${String(doc.outputHint).trim()}`);
  }
  return parts.join('\n\n');
}

function promptConfigOf(doc) {
  const values = {
    prompt: String((doc.values && doc.values.prompt) || ''),
    context: String((doc.values && doc.values.context) || ''),
    rag: String((doc.values && doc.values.rag) || '')
  };
  return {
    preset: doc.id,
    contract: { brickId: 'ia', version: '1.1.0' },
    values,
    outputFormat: doc.outputFormat === 'json' ? 'json' : 'text',
    outputHint: String(doc.outputHint || ''),
    variables: Array.isArray(doc.fields) ? doc.fields.slice() : [],
    fills: {
      prompt: !!values.prompt.trim(),
      context: !!values.context.trim(),
      rag: !!values.rag.trim()
    },
    role: values.context,
    instruction: values.prompt
  };
}

function catalog() {
  return promptDocs().map((doc) => ({
    slug: doc.id,
    name: doc.title || doc.id,
    section: 'agents',
    kind: 'prompt',
    content: contentOf(doc),
    promptConfig: promptConfigOf(doc)
  }));
}

function entrepriseRef(entrepriseId) {
  const s = String(entrepriseId || '').trim();
  if (s && ObjectId.isValid(s) && s.length === 24) return new ObjectId(s);
  return entrepriseId || null;
}

function seedDoc(item, entrepriseId) {
  const now = new Date();
  return {
    name: item.name,
    kind: 'prompt',
    section: 'agents',
    slug: item.slug,
    content: item.content,
    promptConfig: item.promptConfig,
    blockContract: { brickId: 'ia', version: '1.1.0' },
    fills: item.promptConfig.fills,
    defaultCollection: { alias: 'prompt', fields: [] },
    additionalCollections: [],
    inputSources: [],
    entrepriseId: entrepriseRef(entrepriseId),
    createdAt: now,
    updatedAt: now
  };
}

/**
 * Un template déjà enregistré reste tel quel.
 * Le catalogue ne sert qu’à créer celui qui manque (Analyse Evdakina compris).
 */
function syncPatch() {
  return null;
}

async function ensure(entrepriseDb, entrepriseId) {
  const col = entrepriseDb.collection('templates');
  const items = catalog();
  const slugs = items.map((item) => item.slug);
  const existing = await col.find({ section: 'agents', slug: { $in: slugs } }).toArray();
  const have = {};
  existing.forEach((doc) => {
    if (doc && doc.slug) have[doc.slug] = doc;
  });
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const prev = have[item.slug];
    if (!prev) {
      await col.insertOne(seedDoc(item, entrepriseId));
      continue;
    }
    const patch = syncPatch(item, prev);
    if (!patch) continue;
    await col.updateOne({ _id: prev._id }, { $set: patch });
  }
  return col.find({ section: 'agents', slug: { $in: slugs } }).sort({ name: 1 }).toArray();
}

module.exports = { catalog, ensure, syncPatch };
