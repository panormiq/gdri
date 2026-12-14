/**
 * FICHIER : modules/voice/backend/controllers/notesController.js
 * RÔLE : Mémos et réunions — upload, transcription, texte enregistré.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const notes = require('../services/noteStore');
const jobs = require('../services/jobs');
const { runNote } = require('../services/transcribeJob');
const { cleanText, parseSpeakerIds, defaultTitle } = require('../services/noteText');
const { resolveStored } = require('../services/paths');

function queueNote(req, doc, token) {
  jobs.enqueue(String(doc._id), function () {
    return runNote(req.entrepriseDb, req.entrepriseId, req.userId, doc._id, token);
  }).catch(function (error) {
    console.error('voice note:', error.message);
  });
}

async function list(req, res) {
  const rows = await notes.list(req.entrepriseDb, req.userId, req.query.kind);
  res.json({ success: true, notes: rows });
}

async function getById(req, res) {
  const doc = await notes.getById(req.entrepriseDb, req.userId, req.params.id);
  if (!doc) return res.status(404).json({ success: false, message: 'Note introuvable.' });
  res.json({ success: true, note: notes.toNote(doc) });
}

async function create(req, res) {
  if (!req.file) return res.status(400).json({ success: false, message: 'Audio manquant.' });
  const kind = req.body.kind === 'meeting' ? 'meeting' : 'memo';
  const speakerIds = kind === 'meeting' ? parseSpeakerIds(req.body.speakerIds) : [];
  if (kind === 'meeting' && speakerIds.length === 0) {
    fs.unlink(req.file.path, function () {});
    return res.status(400).json({ success: false, message: 'Cochez les personnes présentes avant d\'enregistrer.' });
  }
  const token = crypto.randomBytes(8).toString('hex');
  const doc = await notes.insert(req.entrepriseDb, {
    userId: req.userId,
    kind,
    title: cleanText(req.body.title).slice(0, 160) || defaultTitle(kind),
    text: '',
    segments: [],
    speakerIds,
    status: 'transcribing',
    error: '',
    audioPath: 'notes/' + req.file.filename,
    audioMime: req.file.mimetype || 'audio/webm',
    jobToken: token
  });
  queueNote(req, doc, token);
  res.json({ success: true, note: notes.toNote(doc) });
}

async function save(req, res) {
  const doc = await notes.getById(req.entrepriseDb, req.userId, req.params.id);
  if (!doc) return res.status(404).json({ success: false, message: 'Note introuvable.' });
  if (doc.status === 'transcribing') {
    return res.status(409).json({ success: false, message: 'La transcription est encore en cours.' });
  }
  const fields = {};
  if (req.body.title != null) {
    fields.title = cleanText(req.body.title).slice(0, 160) || doc.title;
  }
  if (req.body.text != null) {
    fields.text = String(req.body.text).slice(0, 200000);
  }
  const updated = await notes.update(req.entrepriseDb, req.userId, doc._id, fields);
  res.json({ success: true, note: notes.toNote(updated) });
}

async function retry(req, res) {
  const doc = await notes.getById(req.entrepriseDb, req.userId, req.params.id);
  if (!doc) return res.status(404).json({ success: false, message: 'Note introuvable.' });
  if (!doc.audioPath) return res.status(400).json({ success: false, message: 'Audio manquant.' });
  const token = crypto.randomBytes(8).toString('hex');
  await notes.update(req.entrepriseDb, req.userId, doc._id, {
    status: 'transcribing',
    error: '',
    jobToken: token
  });
  queueNote(req, doc, token);
  const fresh = await notes.getById(req.entrepriseDb, req.userId, doc._id);
  res.json({ success: true, note: notes.toNote(fresh) });
}

async function audio(req, res) {
  const doc = await notes.getById(req.entrepriseDb, req.userId, req.params.id);
  if (!doc || !doc.audioPath) {
    return res.status(404).json({ success: false, message: 'Audio introuvable.' });
  }
  const abs = resolveStored(req.entrepriseId, doc.audioPath);
  if (!fs.existsSync(abs)) {
    return res.status(404).json({ success: false, message: 'Fichier audio introuvable.' });
  }
  res.setHeader('Content-Type', doc.audioMime || 'application/octet-stream');
  res.setHeader('Content-Disposition', 'inline; filename="' + path.basename(abs) + '"');
  fs.createReadStream(abs).pipe(res);
}

async function remove(req, res) {
  const doc = await notes.remove(req.entrepriseDb, req.userId, req.params.id);
  if (!doc) return res.status(404).json({ success: false, message: 'Note introuvable.' });
  if (doc.audioPath) {
    try { fs.unlinkSync(resolveStored(req.entrepriseId, doc.audioPath)); } catch (error) { /* déjà parti */ }
  }
  res.json({ success: true });
}

module.exports = { list, getById, create, save, retry, audio, remove };
