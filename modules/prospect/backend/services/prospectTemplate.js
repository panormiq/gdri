/**
 * FICHIER : modules/prospect/backend/services/prospectTemplate.js
 * RÔLE : Enregistre le mail Prospect automatisme dans les templates, dossier Prospect.
 */

const { ObjectId } = require('mongodb');
const { renderPresentationMail, upgradeProspectHtml, MODELE_NOM } = require('./presentationMail');

const SLUG = 'prospect-automatisme';

function entrepriseRef(entrepriseId) {
  const value = String(entrepriseId || '').trim();
  if (value && ObjectId.isValid(value) && value.length === 24) return new ObjectId(value);
  return entrepriseId || null;
}

function needsMail(doc) {
  const html = String((doc && doc.content) || '');
  if (!html.trim()) return true;
  if (/agent-viz-layout|page-wrapper|agent-prod-palette/.test(html)) return true;
  return !/ATV320U15N4B|automatisme industriel/.test(html);
}

async function ensureProspectTemplate(db, entrepriseId) {
  const col = db.collection('templates');
  const existing = await col.findOne({ section: 'prospect', slug: SLUG });
  const shell = renderPresentationMail({ tokens: true });
  const now = new Date();
  if (existing && !needsMail(existing)) {
    const upgraded = upgradeProspectHtml(existing.content);
    if (upgraded === existing.content) return existing;
    await col.updateOne({ _id: existing._id }, { $set: { content: upgraded, updatedAt: now } });
    return { ...existing, content: upgraded };
  }
  if (existing) {
    await col.updateOne(
      { _id: existing._id },
      {
        $set: {
          name: MODELE_NOM,
          kind: 'html',
          section: 'prospect',
          slug: SLUG,
          content: shell.html,
          subject: shell.subject,
          updatedAt: now
        }
      }
    );
    return { ...existing, name: MODELE_NOM, kind: 'html', content: shell.html, subject: shell.subject };
  }
  const doc = {
    name: MODELE_NOM,
    kind: 'html',
    section: 'prospect',
    slug: SLUG,
    content: shell.html,
    subject: shell.subject,
    entrepriseId: entrepriseRef(entrepriseId),
    createdAt: now,
    updatedAt: now
  };
  await col.insertOne(doc);
  return doc;
}

module.exports = { ensureProspectTemplate, SLUG };
