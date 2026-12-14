/**
 * FICHIER : modules/voice/backend/services/noteText.js
 * RÔLE : Texte de note à partir des segments, et lecture des personnes cochées.
 */

function cleanText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function mergeSegments(segments) {
  const merged = [];
  for (const segment of segments || []) {
    const text = cleanText(segment.text);
    if (!text) continue;
    const speakerId = String(segment.speakerId || '');
    const speakerName = cleanText(segment.speakerName);
    const key = speakerId || speakerName;
    const last = merged[merged.length - 1];
    if (last && key && (last.speakerId || last.speakerName) === (speakerId || speakerName)) {
      last.text = cleanText(last.text + ' ' + text);
      last.end = segment.end;
      continue;
    }
    merged.push({
      start: segment.start,
      end: segment.end,
      text,
      speakerId,
      speakerName
    });
  }
  return merged;
}

function transcriptFromSegments(segments, kind) {
  const rows = mergeSegments(segments);
  if (kind === 'meeting') {
    return rows.map(function (row) {
      return row.speakerName ? row.speakerName + ' : ' + row.text : row.text;
    }).join('\n');
  }
  return rows.map(function (row) { return row.text; }).join(' ');
}

function parseSpeakerIds(raw) {
  if (Array.isArray(raw)) {
    return raw.map(function (id) { return String(id || '').trim(); }).filter(Boolean);
  }
  const text = String(raw || '').trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parseSpeakerIds(parsed);
  } catch (error) {
    /* liste séparée par des virgules */
  }
  return text.split(',').map(function (id) { return id.trim(); }).filter(Boolean);
}

function defaultTitle(kind, date) {
  const when = (date || new Date()).toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  return (kind === 'meeting' ? 'Réunion' : 'Mémo') + ' du ' + when;
}

module.exports = {
  cleanText,
  mergeSegments,
  transcriptFromSegments,
  parseSpeakerIds,
  defaultTitle
};
