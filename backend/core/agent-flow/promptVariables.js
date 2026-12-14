/**
 * Variables de prompt : question écrite une fois, résultat dans reponse.* ou ia.*.
 * La sortie ne recopie pas la question.
 */

const MARKER = '--- Variables ---';

function fieldKey(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

function keepPromptVars(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const object = item.object === 'ia' ? 'ia' : (item.object === 'reponse' ? 'reponse' : '');
    if (!object) return;
    out.push({
      object,
      key: String(item.key == null ? '' : item.key),
      text: String(item.text == null ? '' : item.text)
    });
  });
  return out;
}

function readyPromptVars(raw) {
  const seen = {};
  const out = [];
  keepPromptVars(raw).forEach((item) => {
    const key = fieldKey(item.key);
    const text = String(item.text || '').trim();
    if (!key || !text) return;
    const id = item.object + '.' + key;
    if (seen[id]) return;
    seen[id] = true;
    out.push({ object: item.object, key, text });
  });
  return out;
}

function variableShape(vars) {
  const bag = {};
  vars.forEach((v) => {
    if (!bag[v.object]) bag[v.object] = {};
    bag[v.object][v.key] = '';
  });
  return JSON.stringify(bag);
}

function variableBody(raw) {
  const vars = readyPromptVars(raw);
  if (!vars.length) return '';
  return vars.map((v) => v.object + '.' + v.key + '\n' + v.text).join('\n\n');
}

function appendVariableShape(hint, raw) {
  const vars = readyPromptVars(raw);
  if (!vars.length) return String(hint || '');
  const shape = variableShape(vars);
  const text = String(hint || '');
  if (text.indexOf(shape) >= 0) return text;
  const line = 'Inclus aussi ces champs, la question est déjà écrite :\n' + shape;
  return [text.trim(), line].filter(Boolean).join('\n');
}

function appendVariableSection(prompt, raw) {
  const text = String(prompt || '');
  if (text.indexOf(MARKER) >= 0) return text;
  const body = variableBody(raw);
  if (!body) return text;
  return [text.trim(), MARKER + '\n' + body].filter(Boolean).join('\n\n');
}

module.exports = {
  MARKER,
  fieldKey,
  keepPromptVars,
  readyPromptVars,
  variableBody,
  variableShape,
  appendVariableSection,
  appendVariableShape
};
