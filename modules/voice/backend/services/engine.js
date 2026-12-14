/**
 * FICHIER : modules/voice/backend/services/engine.js
 * RÔLE : Envoie l'audio au backend IA (Whisper + empreintes), même jeton que les prompts.
 */

const fs = require('fs');
const path = require('path');
const config = require('../config.json');

const TIMEOUT_MS = 20 * 60 * 1000;

function preferIpv4(url) {
  return String(url || '').replace(/^(https?:\/\/)localhost\b/i, '$1127.0.0.1').replace(/\/$/, '');
}

function fallbackTarget() {
  return {
    serverUrl: preferIpv4(process.env.IA_SERVER_URL || 'http://127.0.0.1:8000'),
    token: process.env.IA_SERVICE_TOKEN || process.env.BACKENDIA_DEV_TOKEN || 'ia-service-token-gdri-gateway'
  };
}

async function target() {
  const fallback = fallbackTarget();
  try {
    const ia = require(path.join(__dirname, '../../../ia/backend'));
    const client = ia.getIAClient();
    const cfg = await client._getEffectiveConfig();
    const serverUrl = String(cfg.serverUrl || '').trim();
    if (serverUrl && !/openai\.com|anthropic\.com|deepseek\.com/i.test(serverUrl)) {
      fallback.serverUrl = preferIpv4(serverUrl);
    }
    if (cfg.serviceToken) fallback.token = cfg.serviceToken;
  } catch (error) {
    /* la config d'environnement suffit */
  }
  return fallback;
}

function audioBlob(audioPath) {
  const bytes = fs.readFileSync(audioPath);
  return new Blob([bytes], { type: 'application/octet-stream' });
}

async function post(pathname, form) {
  const where = await target();
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);
  try {
    const response = await fetch(where.serverUrl + pathname, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + where.token, Accept: 'application/json' },
      body: form,
      signal: controller.signal
    });
    const text = await response.text();
    let payload = {};
    if (text) {
      try { payload = JSON.parse(text); } catch (error) {
        throw new Error('Réponse du backend IA illisible.');
      }
    }
    if (!response.ok || payload.ok === false) {
      const detail = payload.message || payload.detail || ('Backend IA HTTP ' + response.status);
      throw new Error(typeof detail === 'string' ? detail : JSON.stringify(detail));
    }
    return payload;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Le backend IA n\'a pas répondu à temps.');
    }
    if (/ECONNREFUSED|fetch failed|ENOTFOUND/i.test(error.message || '')) {
      throw new Error('Backend IA injoignable (' + (await target()).serverUrl + '). Démarrez-le sur le port 8000.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

async function status() {
  const where = await target();
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, 8000);
  try {
    const response = await fetch(where.serverUrl + '/api/speech/status', {
      headers: { Authorization: 'Bearer ' + where.token, Accept: 'application/json' },
      signal: controller.signal
    });
    const payload = await response.json();
    if (!response.ok) {
      return {
        ok: false,
        ffmpeg: false,
        whisper: false,
        speakers: false,
        cuda: false,
        message: payload.message || payload.detail || 'Backend IA indisponible.'
      };
    }
    return payload;
  } catch (error) {
    const hung = error.name === 'AbortError';
    return {
      ok: false,
      ffmpeg: false,
      whisper: false,
      speakers: false,
      cuda: false,
      message: hung
        ? 'Le backend IA ne répond pas (' + where.serverUrl + '). Relancez-le s\'il reste bloqué.'
        : 'Backend IA injoignable (' + where.serverUrl + '). Les notes vocales passent par ce serveur.'
    };
  } finally {
    clearTimeout(timer);
  }
}

function transcribe(audioPath) {
  const form = new FormData();
  form.append('audio', audioBlob(audioPath), path.basename(audioPath));
  form.append('model', config.model || 'large-v3');
  form.append('language', config.language || 'fr');
  return post('/api/speech/transcribe', form);
}

function embed(audioPath) {
  const form = new FormData();
  form.append('audio', audioBlob(audioPath), path.basename(audioPath));
  return post('/api/speech/embed', form);
}

function meeting(audioPath, voices) {
  const form = new FormData();
  const slim = (voices || []).map(function (voice) {
    return { id: String(voice.id), name: voice.name, embedding: voice.embedding };
  });
  form.append('audio', audioBlob(audioPath), path.basename(audioPath));
  form.append('voices', JSON.stringify(slim));
  form.append('model', config.model || 'large-v3');
  form.append('language', config.language || 'fr');
  form.append('threshold', String(config.speakerThreshold || 0.72));
  return post('/api/speech/meeting', form);
}

async function transcribeStream(audioPath, options, onEvent) {
  const form = new FormData();
  const settings = options || {};
  form.append('audio', audioBlob(audioPath), path.basename(audioPath));
  form.append('model', config.model || 'large-v3');
  form.append('language', config.language || 'fr');
  if (settings.voices && settings.voices.length) {
    form.append('voices', JSON.stringify(settings.voices));
    form.append('threshold', String(config.speakerThreshold || 0.72));
  }
  const where = await target();
  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, TIMEOUT_MS);
  try {
    const response = await fetch(where.serverUrl + '/api/speech/transcribe/stream', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + where.token, Accept: 'application/x-ndjson' },
      body: form,
      signal: controller.signal
    });
    if (response.status === 404) {
      const missing = new Error('Le flux de transcription n\'est pas disponible.');
      missing.code = 'STREAM_MISSING';
      throw missing;
    }
    if (!response.ok || !response.body) {
      const text = await response.text();
      let payload = {};
      try { payload = JSON.parse(text); } catch (error) { payload = {}; }
      throw new Error(payload.message || payload.detail || ('Backend IA HTTP ' + response.status));
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      let cut = buffer.indexOf('\n');
      while (cut !== -1) {
        const line = buffer.slice(0, cut).trim();
        buffer = buffer.slice(cut + 1);
        if (line) {
          const event = JSON.parse(line);
          if (event.type === 'error') throw new Error(event.message || 'Transcription interrompue.');
          await onEvent(event);
        }
        cut = buffer.indexOf('\n');
      }
    }
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Le backend IA n\'a pas répondu à temps.');
    if (/ECONNREFUSED|fetch failed|ENOTFOUND/i.test(error.message || '')) {
      throw new Error('Backend IA injoignable (' + where.serverUrl + ').');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { status, transcribe, embed, meeting, transcribeStream };
