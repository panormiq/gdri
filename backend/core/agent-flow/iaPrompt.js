/**
 * Complète un prompt IA vide avec le gabarit de production (templateSlug).
 * Fichier : backend/core/agent-flow/iaPrompt.js
 */

const { getProductionTemplate } = require('./productionTemplates');

function instructionBody(text) {
  return String(text || '')
    .replace(/\n*Réponds uniquement en JSON\s*:[\s\S]*$/i, '')
    .replace(/\n*Format de sortie\s*:[\s\S]*$/i, '')
    .trim();
}

function catalogId(config) {
  const slug = String((config && config.templateSlug) || '').trim();
  if (slug) return slug;
  const prod = String((config && config.productionTemplateId) || '').trim();
  return prod && prod !== 'auto' ? prod : '';
}

function leftoverTokens(text) {
  const found = [];
  const re = /\{\{\s*([^{}]+?)\s*\}\}/g;
  let match;
  const source = String(text || '');
  while ((match = re.exec(source))) {
    const token = String(match[1] || '').trim();
    if (token && found.indexOf(token) < 0) found.push(token);
  }
  return found;
}

function unfilledTokens(template, rendered) {
  const src = String(template || '');
  const out = String(rendered || '');
  const re = /\{\{\s*([^{}]+?)\s*\}\}/g;
  const parts = [];
  const tokens = [];
  let last = 0;
  let match;
  while ((match = re.exec(src))) {
    parts.push(src.slice(last, match.index));
    tokens.push(String(match[1] || '').trim());
    last = match.index + match[0].length;
  }
  if (!tokens.length) return [];
  parts.push(src.slice(last));
  const missing = [];
  let cursor = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token || missing.indexOf(token) >= 0) continue;
    const left = parts[i];
    const right = parts[i + 1];
    const start = left ? out.indexOf(left, cursor) : cursor;
    if (start < 0) {
      missing.push(token);
      continue;
    }
    const valueStart = start + left.length;
    const end = right ? out.indexOf(right, valueStart) : out.length;
    if (end < 0) {
      missing.push(token);
      continue;
    }
    const value = out.slice(valueStart, end).trim();
    if (!value || value === `{{${token}}}`) missing.push(token);
    cursor = end;
  }
  return missing;
}

function fillMissingIaPrompt(executor, rendered, config, context) {
  if (instructionBody(rendered)) return String(rendered || '');
  const doc = getProductionTemplate(catalogId(config));
  if (!doc || doc.kind !== 'prompt' || !doc.values) return String(rendered || '').trim();
  const interp = (chunk) => (
    executor && typeof executor.interpolateCompose === 'function'
      ? executor.interpolateCompose(String(chunk || ''), context)
      : String(chunk || '')
  );
  const parts = [doc.values.context, doc.values.rag, doc.values.prompt]
    .map((chunk) => interp(chunk).trim())
    .filter(Boolean);
  const hint = String(doc.outputHint || (config && config.outputHint) || '').trim();
  if (hint) {
    const title = doc.outputFormat === 'json' ? 'Réponds uniquement en JSON :' : 'Format de sortie :';
    parts.push(`${title}\n${interp(hint)}`);
  }
  return parts.join('\n\n').trim() || String(rendered || '').trim();
}

module.exports = { fillMissingIaPrompt, instructionBody, leftoverTokens, unfilledTokens };
