/**
 * FICHIER : modules/voice/backend/controllers/speakersController.js
 * RÔLE : Enregistrement d'une voix pour reconnaître la personne en réunion.
 */

const fs = require('fs');
const path = require('path');
const speakers = require('../services/speakerStore');
const jobs = require('../services/jobs');
const { runSpeaker } = require('../services/transcribeJob');
const { cleanText } = require('../services/noteText');
const { resolveStored } = require('../services/paths');

async function list(req, res) {
  const rows = await speakers.list(req.entrepriseDb, req.userId);
  res.json({ success: true, speakers: rows });
}

async function create(req, res) {
  const name = cleanText(req.body.name).slice(0, 80);
  if (!name) {
    if (req.file) fs.unlink(req.file.path, function () {});
    return res.status(400).json({ success: false, message: 'Indiquez le nom de la personne.' });
  }
  if (!req.file) return res.status(400).json({ success: false, message: 'Enregistrez un échantillon de voix.' });
  const doc = await speakers.insert(req.entrepriseDb, {
    userId: req.userId,
    name,
    status: 'pending',
    error: '',
    audioPath: 'speakers/' + req.file.filename,
    audioMime: req.file.mimetype || 'audio/webm'
  });
  jobs.enqueue('speaker-' + doc._id, function () {
    return runSpeaker(req.entrepriseDb, req.entrepriseId, req.userId, doc._id);
  }).catch(function (error) {
    console.error('voice speaker:', error.message);
  });
  res.json({ success: true, speaker: speakers.toSpeaker(doc) });
}

async function audio(req, res) {
  const doc = await speakers.getById(req.entrepriseDb, req.userId, req.params.id);
  if (!doc || !doc.audioPath) {
    return res.status(404).json({ success: false, message: 'Voix introuvable.' });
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
  const doc = await speakers.remove(req.entrepriseDb, req.userId, req.params.id);
  if (!doc) return res.status(404).json({ success: false, message: 'Personne introuvable.' });
  if (doc.audioPath) {
    try { fs.unlinkSync(resolveStored(req.entrepriseId, doc.audioPath)); } catch (error) { /* déjà parti */ }
  }
  res.json({ success: true });
}

module.exports = { list, create, audio, remove };
