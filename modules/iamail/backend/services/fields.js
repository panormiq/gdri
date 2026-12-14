/**
 * FICHIER : modules/iamail/backend/services/fields.js
 * RÔLE : Normalise les listes saisies (fiche, pièces, relances, besoin, adresses).
 */

function asList(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    return value.split(/[,;\n]/).map((part) => part.trim()).filter(Boolean);
  }
  return [];
}

function fieldKey(label) {
  const words = String(label || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (!words.length) return '';
  return words[0] + words.slice(1).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('');
}

function cleanLabeled(value) {
  const seen = {};
  const out = [];
  asList(value).forEach((item) => {
    const label = String(item && typeof item === 'object' ? (item.label || item.key || '') : item).trim();
    const key = fieldKey(item && item.key ? item.key : label);
    if (!key || seen[key]) return;
    seen[key] = true;
    out.push({ key, label: label || key });
  });
  return out;
}

function cleanRelances(value) {
  const seen = {};
  const out = [];
  asList(value).forEach((item) => {
    const days = Number(item && typeof item === 'object' ? item.delayDays : item);
    if (!Number.isInteger(days) || days < 0 || days > 3650 || seen[days]) return;
    seen[days] = true;
    out.push({ delayDays: days });
  });
  return out.sort((a, b) => a.delayDays - b.delayDays);
}

function cleanBesoin(fiche, transmit) {
  const fromFiche = cleanLabeled(fiche).map((field) => ({ ...field, source: 'fiche' }));
  const keys = {};
  fromFiche.forEach((field) => { keys[field.key] = true; });
  const extra = cleanLabeled(transmit)
    .filter((field) => !keys[field.key])
    .map((field) => ({ ...field, source: 'transmit' }));
  return fromFiche.concat(extra);
}

function cleanEmails(value) {
  const seen = {};
  const out = [];
  asList(value).forEach((item) => {
    const email = String(item || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || seen[email]) return;
    seen[email] = true;
    out.push(email);
  });
  return out;
}

module.exports = {
  asList,
  fieldKey,
  cleanLabeled,
  cleanRelances,
  cleanBesoin,
  cleanEmails
};
