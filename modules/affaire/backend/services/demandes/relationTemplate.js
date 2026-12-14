/**
 * FICHIER : modules/affaire/backend/services/demandes/relationTemplate.js
 * RÔLE : Modèles du dossier Relation — devis, relances et préparation R1.
 */

const { ObjectId } = require('mongodb');
const {
  MODELE_NOM,
  SLUG,
  SECTION,
  renderDevisShell,
  renderRelanceVendeurShell,
  renderRelanceClientShell,
  renderPreparatifShell
} = require('./devisDiagnostiqueurMail');

const MODELES = [
  { slug: SLUG, name: MODELE_NOM, render: renderDevisShell, marker: '{{document.label}}' },
  { slug: 'relance-vendeur', name: 'Relance vendeur', render: renderRelanceVendeurShell, marker: '{{document.label}}' },
  { slug: 'relance-client', name: 'Relance client', render: renderRelanceClientShell, marker: '{{document.label}}' },
  { slug: 'preparation-r1', name: 'Préparation R1', render: renderPreparatifShell, marker: '{{document.liste}}' }
];

function entrepriseRef(entrepriseId) {
  const value = String(entrepriseId || '').trim();
  if (value && ObjectId.isValid(value) && value.length === 24) return new ObjectId(value);
  return entrepriseId || null;
}

function stale(doc, marker) {
  const html = String((doc && doc.content) || '');
  if (!html.trim()) return true;
  return html.indexOf(marker || '{{document.label}}') < 0;
}

async function ensureOne(col, entrepriseId, modele) {
  const existing = await col.findOne({ section: SECTION, slug: modele.slug });
  const shell = modele.render();
  const now = new Date();
  if (existing && !stale(existing, modele.marker)) return existing;
  if (existing) {
    await col.updateOne(
      { _id: existing._id },
      {
        $set: {
          name: modele.name,
          kind: 'html',
          section: SECTION,
          slug: modele.slug,
          content: shell.html,
          subject: shell.subject,
          updatedAt: now
        }
      }
    );
    return Object.assign({}, existing, {
      name: modele.name,
      slug: modele.slug,
      content: shell.html,
      subject: shell.subject
    });
  }
  const doc = {
    name: modele.name,
    kind: 'html',
    section: SECTION,
    slug: modele.slug,
    content: shell.html,
    subject: shell.subject,
    entrepriseId: entrepriseRef(entrepriseId),
    createdAt: now,
    updatedAt: now
  };
  await col.insertOne(doc);
  return doc;
}

async function ensureRelationTemplate(db, entrepriseId, slug) {
  const col = db.collection('templates');
  const saved = [];
  for (let i = 0; i < MODELES.length; i += 1) {
    saved.push(await ensureOne(col, entrepriseId, MODELES[i]));
  }
  if (!slug) return saved[0];
  return saved.find(function (item) { return item.slug === slug; }) || saved[0];
}

async function templateBySlug(db, entrepriseId, slug) {
  const wanted = String(slug || '').trim().slice(0, 80);
  if (wanted) {
    const found = await db.collection('templates').findOne({ section: SECTION, slug: wanted });
    if (found && (found.content || found.subject)) return found;
  }
  return ensureRelationTemplate(db, entrepriseId, wanted || 'preparation-r1');
}

module.exports = { ensureRelationTemplate, templateBySlug, SLUG, SECTION };
