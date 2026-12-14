/**
 * FICHIER : modules/voice/backend/services/transcribeJob.js
 * RÔLE : Transcription d'une note déjà enregistrée, puis mise à jour du texte.
 */

const fs = require('fs');
const engine = require('./engine');
const notes = require('./noteStore');
const speakers = require('./speakerStore');
const { resolveStored } = require('./paths');
const { mergeSegments, transcriptFromSegments } = require('./noteText');

async function finish(db, userId, noteId, token, fields) {
  await notes.update(db, userId, noteId, fields, token);
}

async function runNote(db, entrepriseId, userId, noteId, token) {
  const note = await notes.getById(db, userId, noteId);
  if (!note || note.jobToken !== token) return;

  try {
    const audioPath = resolveStored(entrepriseId, note.audioPath);
    if (!fs.existsSync(audioPath)) {
      await finish(db, userId, noteId, token, { status: 'error', error: 'Fichier audio introuvable.' });
      return;
    }
    let result;
    let warning = '';
    const voices = [];
    if (note.kind === 'meeting') {
      const people = await speakers.byIds(db, userId, note.speakerIds);
      people.forEach(function (person) {
        if (Array.isArray(person.embedding) && person.embedding.length) {
          voices.push({ id: String(person._id), name: person.name, embedding: person.embedding });
        }
      });
      if (!voices.length && note.speakerIds && note.speakerIds.length) {
        warning = 'Aucune voix exploitable parmi les personnes cochées. Le texte est transcrit sans noms.';
      } else if (voices.length && voices.length < people.length) {
        warning = 'Certaines voix ne sont pas encore prêtes : seuls les profils prêts sont reconnus.';
      }
    }

    const collected = [];
    let meta = { language: 'fr', duration: 0, model: '' };
    try {
      await engine.transcribeStream(audioPath, { voices: voices }, async function (event) {
        if (event.type === 'status') {
          await finish(db, userId, noteId, token, { status: 'transcribing', error: event.message || '' });
          return;
        }
        if (event.type === 'segment') {
          collected.push(event);
          const segments = mergeSegments(collected);
          await finish(db, userId, noteId, token, {
            status: 'transcribing',
            text: transcriptFromSegments(segments, note.kind),
            segments: segments,
            error: ''
          });
          return;
        }
        if (event.type === 'done') meta = event;
      });
    } catch (error) {
      if (error.code !== 'STREAM_MISSING') throw error;
      result = voices.length
        ? await engine.meeting(audioPath, voices)
        : await engine.transcribe(audioPath);
      const segments = mergeSegments(result.segments || []);
      await finish(db, userId, noteId, token, {
        status: 'saved',
        text: transcriptFromSegments(segments, note.kind),
        segments: segments,
        language: result.language || 'fr',
        durationSec: result.duration || 0,
        model: result.model || '',
        error: warning
      });
      return;
    }

    const segments = mergeSegments(collected);
    await finish(db, userId, noteId, token, {
      status: 'saved',
      text: transcriptFromSegments(segments, note.kind),
      segments: segments,
      language: meta.language || 'fr',
      durationSec: meta.duration || 0,
      model: meta.model || '',
      error: warning
    });
  } catch (error) {
    await finish(db, userId, noteId, token, {
      status: 'error',
      error: error.message || 'Transcription impossible.'
    });
  }
}

async function runSpeaker(db, entrepriseId, userId, speakerId) {
  const speaker = await speakers.getById(db, userId, speakerId);
  if (!speaker) return;
  const audioPath = resolveStored(entrepriseId, speaker.audioPath);
  try {
    const result = await engine.embed(audioPath);
    await speakers.update(db, userId, speakerId, {
      status: 'ready',
      error: '',
      seconds: result.seconds || 0,
      embedding: result.embedding
    });
  } catch (error) {
    await speakers.update(db, userId, speakerId, {
      status: 'error',
      error: error.message || 'Empreinte vocale impossible.'
    });
  }
}

module.exports = { runNote, runSpeaker };
