/**
 * FICHIER : modules/voice/backend/routes.js
 * RÔLE : /api/voice — mémos, réunions, voix enrollées.
 */

const crypto = require('crypto');
const path = require('path');
const express = require('express');
const multer = require('multer');
const { authenticateJWT } = require(path.join(__dirname, '../../../backend/config/jwt'));
const { useVoiceDb } = require('./middleware/useVoiceDb');
const { requireVoiceRole } = require('./middleware/requireVoiceRole');
const notesController = require('./controllers/notesController');
const speakersController = require('./controllers/speakersController');
const engine = require('./services/engine');
const { audioDir } = require('./services/paths');
const config = require('./config.json');

const router = express.Router();
const roles = ['USER_ENTITY', 'ADMIN_ENTITY'];
const auth = [authenticateJWT, useVoiceDb, requireVoiceRole(roles)];

function extOf(file) {
  const fromName = path.extname(file.originalname || '').toLowerCase();
  const allowed = ['.webm', '.wav', '.mp3', '.m4a', '.ogg', '.mp4', '.mpeg'];
  if (allowed.includes(fromName)) return fromName;
  const mime = file.mimetype || '';
  if (mime.includes('wav')) return '.wav';
  if (mime.includes('mpeg')) return '.mp3';
  if (mime.includes('ogg')) return '.ogg';
  if (mime.includes('mp4')) return '.m4a';
  return '.webm';
}

function audioUpload(bucket) {
  return multer({
    storage: multer.diskStorage({
      destination: function (req, file, cb) {
        try {
          cb(null, audioDir(req.entrepriseId, bucket));
        } catch (error) {
          cb(error);
        }
      },
      filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + crypto.randomBytes(4).toString('hex') + extOf(file));
      }
    }),
    limits: { fileSize: (config.maxUploadMb || 250) * 1024 * 1024 },
    fileFilter: function (req, file, cb) {
      const mime = file.mimetype || '';
      const name = file.originalname || '';
      const ok = mime.startsWith('audio/') || mime === 'video/webm' || /\.(webm|wav|mp3|m4a|ogg|mp4)$/i.test(name);
      cb(ok ? null : new Error('Format audio non reconnu.'), ok);
    }
  }).single('audio');
}

function wrap(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

router.get('/health', function (req, res) {
  res.json({ success: true, module: 'voice', version: '0.1.0' });
});

router.get('/engine', ...auth, wrap(async function (req, res) {
  const state = await engine.status();
  res.json({ success: true, engine: state });
}));

router.get('/notes', ...auth, wrap(notesController.list));
router.post('/notes', ...auth, audioUpload('notes'), wrap(notesController.create));
router.get('/notes/:id/audio', ...auth, wrap(notesController.audio));
router.post('/notes/:id/retry', ...auth, wrap(notesController.retry));
router.get('/notes/:id', ...auth, wrap(notesController.getById));
router.put('/notes/:id', ...auth, wrap(notesController.save));
router.delete('/notes/:id', ...auth, wrap(notesController.remove));

router.get('/speakers', ...auth, wrap(speakersController.list));
router.post('/speakers', ...auth, audioUpload('speakers'), wrap(speakersController.create));
router.get('/speakers/:id/audio', ...auth, wrap(speakersController.audio));
router.delete('/speakers/:id', ...auth, wrap(speakersController.remove));

router.use(function (err, req, res, next) {
  if (res.headersSent) return next(err);
  const tooBig = err && err.code === 'LIMIT_FILE_SIZE';
  const message = tooBig ? 'Fichier trop lourd (250 Mo max).' : (err.message || 'Erreur interne');
  const client = tooBig || /Format audio|Audio manquant|personne|Cochez|introuvable|encore en cours/i.test(message);
  console.error('voice:', message);
  res.status(client ? 400 : 500).json({ success: false, message });
});

module.exports = router;
