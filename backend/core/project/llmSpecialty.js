/**
 * Spécialité d'un modèle à partir de son nom.
 * Fichier : backend/core/project/llmSpecialty.js
 */

const RULES = [
  { id: 'code', label: 'Code', test: /coder|codellama|starcoder|codestral|devstral|codegeex|magicoder|qwen[\w.-]*code/i },
  { id: 'raisonnement', label: 'Raisonnement', test: /reason|qwq|\br1\b|o1-|o3-|o4-|think/i },
  { id: 'image', label: 'Image', test: /flux|sdxl|stable-diffusion|dall-?e|imagen|gpt-image|midjourney|kolors|\bsd3\b/i },
  { id: 'vision', label: 'Vision', test: /vision|llava|bakllava|moondream|pixtral|minicpm-v|internvl|cogvlm|qwen[\w.-]*vl/i }
];

function specialtiesFor(name, model) {
  const hay = `${name || ''} ${model || ''}`;
  const found = RULES.filter((rule) => rule.test.test(hay)).map((rule) => ({
    id: rule.id,
    label: rule.label
  }));
  if (!found.length) return [{ id: 'texte', label: 'Texte' }];
  return found;
}

module.exports = { specialtiesFor };
