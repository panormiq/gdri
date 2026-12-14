/**
 * FICHIER : backend/routes/userProfile.js
 * RÔLE : Lecture et mise à jour des données du compte connecté.
 */

const express = require('express');
const bcrypt = require('bcrypt');
const { ObjectId } = require('mongodb');
const database = require('../config/database');
const { authenticateJWT } = require('../config/jwt');
const { sanitizeHomeShortcutIds, readHomeShortcuts } = require('../core/user/homeShortcuts');

const router = express.Router();

function text(value, max) {
  return String(value == null ? '' : value).trim().slice(0, max);
}

function publicProfile(user) {
  const doc = user || {};
  return {
    prenom: text(doc.prenom || doc.firstName, 80),
    nom: text(doc.nom || doc.lastName, 80),
    email: text(doc.email, 160),
    telephone: text(doc.telephone || doc.phone, 30)
  };
}

async function loadUser(userId) {
  if (!userId || !ObjectId.isValid(String(userId))) return null;
  const db = await database.connect();
  return {
    db,
    user: await db.collection('users').findOne({ _id: new ObjectId(String(userId)) })
  };
}

router.get('/me', authenticateJWT, async (req, res) => {
  try {
    const loaded = await loadUser(req.user.user_id);
    if (!loaded || !loaded.user) {
      return res.status(404).json({ success: false, message: 'Compte introuvable.' });
    }
    res.json({ success: true, data: publicProfile(loaded.user) });
  } catch (error) {
    console.error('Erreur GET /api/users/me:', error);
    res.status(500).json({ success: false, message: 'Profil indisponible.' });
  }
});

router.put('/me', authenticateJWT, async (req, res) => {
  try {
    const loaded = await loadUser(req.user.user_id);
    if (!loaded || !loaded.user) {
      return res.status(404).json({ success: false, message: 'Compte introuvable.' });
    }
    const body = req.body || {};
    const prenom = text(body.prenom, 80);
    const nom = text(body.nom, 80);
    const telephone = text(body.telephone, 30);
    const email = text(body.email, 160).toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Adresse e-mail invalide.' });
    }
    const users = loaded.db.collection('users');
    const taken = await users.findOne({
      _id: { $ne: loaded.user._id },
      email: new RegExp('^' + email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i')
    });
    if (taken) {
      return res.status(409).json({ success: false, message: 'Cette adresse e-mail est déjà utilisée.' });
    }
    const now = new Date();
    const patch = {
      prenom,
      nom,
      firstName: prenom,
      lastName: nom,
      name: [prenom, nom].filter(Boolean).join(' '),
      telephone,
      phone: telephone,
      email,
      updated_at: now
    };
    await users.updateOne({ _id: loaded.user._id }, { $set: patch });
    if (req.user.entrepriseId && ObjectId.isValid(String(req.user.entrepriseId))) {
      try {
        const entrepriseDb = await database.getEntrepriseDb(req.user.entrepriseId);
        await entrepriseDb.collection('users').updateOne(
          { userId: loaded.user._id },
          { $set: { email, prenom, nom, telephone, updatedAt: now } }
        );
      } catch (syncError) {
        console.warn('Profil entreprise non synchronisé:', syncError.message);
      }
    }
    res.json({ success: true, data: publicProfile(Object.assign({}, loaded.user, patch)), message: 'Profil enregistré.' });
  } catch (error) {
    console.error('Erreur PUT /api/users/me:', error);
    res.status(500).json({ success: false, message: 'Enregistrement impossible.' });
  }
});

router.get('/me/home-shortcuts', authenticateJWT, async (req, res) => {
  try {
    const loaded = await loadUser(req.user.user_id);
    if (!loaded || !loaded.user) {
      return res.status(404).json({ success: false, message: 'Compte introuvable.' });
    }
    res.json({ success: true, data: readHomeShortcuts(loaded.user) });
  } catch (error) {
    console.error('Erreur GET /api/users/me/home-shortcuts:', error);
    res.status(500).json({ success: false, message: 'Raccourcis indisponibles.' });
  }
});

router.put('/me/home-shortcuts', authenticateJWT, async (req, res) => {
  try {
    const loaded = await loadUser(req.user.user_id);
    if (!loaded || !loaded.user) {
      return res.status(404).json({ success: false, message: 'Compte introuvable.' });
    }
    const ids = sanitizeHomeShortcutIds((req.body || {}).ids);
    await loaded.db.collection('users').updateOne(
      { _id: loaded.user._id },
      { $set: { homeAppShortcuts: ids, updated_at: new Date() } }
    );
    res.json({
      success: true,
      data: { ids, configured: true },
      message: 'Raccourcis enregistrés.'
    });
  } catch (error) {
    console.error('Erreur PUT /api/users/me/home-shortcuts:', error);
    res.status(500).json({ success: false, message: 'Enregistrement impossible.' });
  }
});

router.put('/me/password', authenticateJWT, async (req, res) => {
  try {
    const loaded = await loadUser(req.user.user_id);
    if (!loaded || !loaded.user) {
      return res.status(404).json({ success: false, message: 'Compte introuvable.' });
    }
    const body = req.body || {};
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');
    const confirmPassword = String(body.confirmPassword || '');
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Indiquez le mot de passe actuel et le nouveau.' });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: 'Le nouveau mot de passe doit contenir au moins 8 caractères.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'La confirmation ne correspond pas au nouveau mot de passe.' });
    }
    const storedHash = String(loaded.user.password_hash || '');
    const hashForNode = storedHash.startsWith('$2y$') ? '$2b$' + storedHash.slice(4) : storedHash;
    const ok = storedHash ? await bcrypt.compare(currentPassword, hashForNode) : false;
    if (!ok) {
      return res.status(400).json({ success: false, message: 'Le mot de passe actuel est incorrect.' });
    }
    const password_hash = await bcrypt.hash(newPassword, 12);
    await loaded.db.collection('users').updateOne(
      { _id: loaded.user._id },
      { $set: { password_hash, updated_at: new Date() } }
    );
    res.json({ success: true, message: 'Mot de passe modifié.' });
  } catch (error) {
    console.error('Erreur PUT /api/users/me/password:', error);
    res.status(500).json({ success: false, message: 'Modification du mot de passe impossible.' });
  }
});

module.exports = router;
