/**
 * FICHIER : modules/prospect/backend/services/senderProfile.js
 * RÔLE : Nom, société, téléphone, e-mail et logo de l'expéditeur.
 */

const fs = require('fs');
const path = require('path');
const { ObjectId } = require('mongodb');

const LOGO_FILE = path.join(__dirname, '../../../../frontend/assets/images/logo-gdri.png');
const PHOTO_FILE = path.join(__dirname, '../../frontend/assets/img/atv320u15n4b.jpg');

function text(value) {
  return String(value || '').trim();
}

function first(...values) {
  for (let i = 0; i < values.length; i += 1) {
    const item = text(values[i]);
    if (item) return item;
  }
  return '';
}

function asId(value) {
  try {
    return new ObjectId(String(value));
  } catch (error) {
    return null;
  }
}

function splitName(value) {
  const parts = text(value).split(/\s+/).filter(Boolean);
  if (!parts.length) return { prenom: '', nom: '' };
  if (parts.length === 1) return { prenom: parts[0], nom: '' };
  return { prenom: parts[0], nom: parts.slice(1).join(' ') };
}

function dataUrlFromFile(filePath) {
  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return {
    contentType,
    content: buffer,
    filename: path.basename(filePath),
    dataUrl: 'data:' + contentType + ';base64,' + buffer.toString('base64')
  };
}

function logoFromRaw(raw) {
  const value = text(raw);
  const data = value.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (data) {
    const contentType = data[1];
    const ext = contentType.indexOf('png') >= 0 ? 'png' : 'jpg';
    return {
      previewSrc: value,
      emailSrc: 'cid:logo',
      attachment: {
        filename: 'logo.' + ext,
        content: Buffer.from(data[2].replace(/\s/g, ''), 'base64'),
        contentType,
        cid: 'logo'
      }
    };
  }
  if (/^https?:\/\//i.test(value)) {
    return { previewSrc: value, emailSrc: value, attachment: null };
  }
  return null;
}

function logoFromFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return { previewSrc: '', emailSrc: '', attachment: null };
  const file = dataUrlFromFile(filePath);
  return {
    previewSrc: file.dataUrl,
    emailSrc: 'cid:logo',
    attachment: {
      filename: file.filename,
      content: file.content,
      contentType: file.contentType,
      cid: 'logo'
    }
  };
}

function resolveLogo(raw) {
  return logoFromRaw(raw) || logoFromFile(LOGO_FILE);
}

function productPhoto() {
  if (!fs.existsSync(PHOTO_FILE)) return null;
  const file = dataUrlFromFile(PHOTO_FILE);
  return {
    dataUrl: file.dataUrl,
    attachment: {
      filename: 'ATV320U15N4B.jpg',
      content: file.content,
      contentType: 'image/jpeg',
      cid: 'atv320'
    }
  };
}

async function loadSenderProfile(mainDb, entrepriseDb, entrepriseId, user) {
  const actor = user || {};
  const id = asId(actor.user_id);
  let userDoc = null;
  let entity = null;
  if (mainDb && id) {
    userDoc = await mainDb.collection('users').findOne({ _id: id });
  }
  const entityId = asId(entrepriseId);
  if (mainDb && entityId) {
    entity = await mainDb.collection('entities').findOne({ _id: entityId });
  }

  let org = null;
  let boutique = null;
  if (entrepriseDb) {
    org = await entrepriseDb.collection('annuaire_organisations').findOne({
      entrepriseId: String(entrepriseId),
      isOwnEntity: true
    });
    boutique = await entrepriseDb.collection('gderpi_boutiques').findOne({
      entrepriseId: String(entrepriseId),
      actif: { $ne: false }
    });
  }

  const named = splitName((userDoc && (userDoc.name || userDoc.username)) || '');
  const adresse = first(
    entity && entity.address,
    [org && org.adresse, org && org.codePostal, org && org.ville].filter(Boolean).join(' ')
  );
  return {
    prenom: first(userDoc && userDoc.prenom, userDoc && userDoc.firstName, named.prenom),
    nom: first(userDoc && userDoc.nom, userDoc && userDoc.lastName, named.nom),
    societe: first(entity && entity.name, org && org.raisonSociale, boutique && (boutique.raisonSociale || boutique.nom)),
    telephone: first(
      userDoc && userDoc.telephone,
      userDoc && userDoc.phone,
      org && org.telephone,
      boutique && boutique.telephone
    ),
    email: first(userDoc && userDoc.email, actor.email, org && org.email, boutique && boutique.email),
    adresse,
    logoRaw: first(entity && entity.logo, org && (org.logo || org.logoUrl), boutique && boutique.logoUrl)
  };
}

module.exports = {
  loadSenderProfile,
  resolveLogo,
  productPhoto
};
