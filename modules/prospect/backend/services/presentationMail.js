/**
 * FICHIER : modules/prospect/backend/services/presentationMail.js
 * RÔLE : Modèle « Prospect automatisme », mail de présentation.
 */

const { personName } = require('./suiviRules');

const MODELE_ID = 'prospect-automatisme';
const MODELE_NOM = 'Prospect automatisme';

function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function filled(value) {
  return String(value || '').trim();
}

function subjectFor(profile) {
  const societe = filled(profile && profile.societe);
  return societe
    ? 'Matériel d\'automatisme industriel — ' + societe
    : 'Matériel d\'automatisme industriel';
}

function firstGivenName(value) {
  const name = personName(value);
  const first = name.split(/[\s,]+/).filter(Boolean)[0];
  return first || '';
}

function recipientName(contact) {
  return [firstGivenName(contact && contact.prenom), personName(contact && contact.nom)].filter(Boolean).join(' ');
}

function greeting(contact) {
  const who = recipientName(contact);
  return who ? 'Bonjour ' + who + ',' : 'Bonjour,';
}

function upgradeProspectHtml(html) {
  let next = String(html || '');
  if (!/\{\{\s*prospect\.prenom\s*\}\}/.test(next)) {
    if (/\{\{\s*destinataire\s*\}\}/.test(next)) {
      next = next.replace(/\{\{\s*destinataire\s*\}\}/g, '{{prospect.prenom}}{{prospect.nom}}');
    } else if (/\{\{\s*greeting\s*\}\}/.test(next)) {
      next = next.replace(/\{\{\s*greeting\s*\}\}/g, 'Bonjour{{prospect.prenom}}{{prospect.nom}},');
    }
  }
  next = next.replace(/\{\{\s*expediteur_prenom\s*\}\}/g, '{{user.prenom}}');
  next = next.replace(/\{\{\s*expediteur_nom\s*\}\}/g, '{{user.nom}}');
  if (!/\{\{\s*user\.prenom\s*\}\}/.test(next) && /\{\{\s*signature\s*\}\}/.test(next)) {
    next = next.replace(
      /\{\{\s*signature\s*\}\}/g,
      '{{user.prenom}} {{user.nom}}<br>{{user.societe}}<br>{{user.telephone}}<br>{{user.email}}'
    );
  }
  next = next.replace(/\{\{\s*societe\s*\}\}/g, '{{user.societe}}');
  next = next.replace(/\{\{\s*telephone\s*\}\}/g, '{{user.telephone}}');
  next = next.replace(/\{\{\s*email\s*\}\}/g, '{{user.email}}');
  const priceNote = '* Prix au 18/11/2026, nous consulter pour plus de détails.';
  if (!/18\/11\/2026/.test(next) && /Prix d'exemple, selon disponibilité\./.test(next)) {
    next = next.replace(
      /Prix d'exemple, selon disponibilité\./g,
      'Prix d\'exemple, selon disponibilité. ' + priceNote
    );
  }
  next = next.replace(/<tr[^>]*>\s*<td[^>]*>\s*Prospect automatisme\s*<\/td>\s*<\/tr>/gi, '');
  next = next.replace(/<p[^>]*>\s*Prospect automatisme\s*<\/p>/gi, '');
  const oldPartner = 'Nous disposons notamment d\'un approvisionnement direct auprès de notre partenaire pour les équipements Siemens, ainsi que de sources d\'approvisionnement européennes pour les produits Schneider Electric.';
  if (!/stock en France/i.test(next) && next.indexOf(oldPartner) >= 0) {
    next = next.split(oldPartner).join('Nos partenaires ont du stock en France. ' + oldPartner);
  }
  if (!/stock partenaire disponible en France/i.test(next)) {
    next = next.replace(
      /Des prix d'achat compétitifs\.<br\s*\/?>Une grande réactivité sur les demandes de disponibilité\.<br\s*\/?>Des délais de livraison courts sur de nombreuses références\./g,
      'Du stock partenaire disponible en France.<br>Des prix d\'achat compétitifs.<br>Une grande réactivité sur les demandes de disponibilité.<br>Des délais de livraison courts sur de nombreuses références.'
    );
  }
  return next;
}

function signatureLines(profile) {
  const src = profile || {};
  const name = [personName(src.prenom), personName(src.nom)].filter(Boolean).join(' ');
  return [name, filled(src.societe), filled(src.telephone), filled(src.email)].filter(Boolean);
}

function fillProspectTemplate(html, fields) {
  const map = fields || {};
  return String(html || '').replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, function (_, key) {
    return map[key] != null ? String(map[key]) : '';
  });
}

function renderPresentationMail(options) {
  const src = options || {};
  const profile = src.profile || {};
  const tokenMode = src.tokens === true;
  const hello = tokenMode ? 'Bonjour{{prospect.prenom}}{{prospect.nom}},' : greeting(src.contact);
  const lines = signatureLines(profile);
  const logoSrc = tokenMode ? '{{logo}}' : filled(src.logoSrc);
  const photoSrc = tokenMode ? '{{photo}}' : filled(src.photoSrc);
  const signHtml = tokenMode
    ? '{{user.prenom}} {{user.nom}}<br>{{user.societe}}<br>{{user.telephone}}<br>{{user.email}}'
    : lines.map(function (line) { return esc(line); }).join('<br>');
  const subject = tokenMode ? 'Matériel d\'automatisme industriel — {{user.societe}}' : subjectFor(profile);
  const logo = logoSrc
    ? '<img src="' + esc(logoSrc) + '" alt="' + esc(filled(profile.societe) || 'Logo') + '" width="168" style="display:block;max-width:168px;height:auto;border:0;">'
    : '<p style="margin:0;font-size:20px;font-weight:700;color:#0b3a5b;">' + esc(filled(profile.societe) || 'Automatisme industriel') + '</p>';
  const photo = photoSrc
    ? '<img src="' + esc(photoSrc) + '" alt="Variateur ATV320U15N4B" width="180" style="display:block;width:180px;max-width:100%;height:auto;border:0;border-radius:8px;">'
    : '';

  const html = ''
    + '<!DOCTYPE html><html lang="fr"><body style="margin:0;padding:0;background:#eef2f6;">'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f6;padding:24px 12px;">'
    + '<tr><td align="center">'
    + '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:600px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;">'
    + '<tr><td style="padding:22px 28px;background:#f8fafc;border-bottom:4px solid #0b3a5b;">' + logo + '</td></tr>'
    + '<tr><td style="padding:28px 28px 8px;font-family:Georgia,\'Times New Roman\',serif;font-size:16px;line-height:1.55;color:#1e293b;">'
    + '<p style="margin:0 0 16px;">' + esc(hello) + '</p>'
    + '<p style="margin:0 0 16px;">Nous souhaitons vous présenter notre activité de négoce et d\'approvisionnement en matériel d\'automatisme industriel.</p>'
    + '<p style="margin:0 0 16px;">Grâce à notre réseau de partenaires et à nos sources d\'approvisionnement européennes, nous sommes en mesure de proposer un large choix de composants industriels neufs, à des conditions tarifaires compétitives et avec des délais de livraison courts sur de nombreuses références.</p>'
    + '<p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#0b3a5b;">Nos principales familles de produits</p>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;">'
    + row('Variateurs de vitesse', 'Siemens, Schneider Electric Altivar et autres marques.')
    + row('Automates programmables (API)', 'Modules d\'entrées et de sorties.')
    + row('Interfaces homme-machine', 'IHM.')
    + row('Commande', 'Alimentations, relais et composants de commande.')
    + row('Matériel électrique', 'Composants d\'automatisme industriel.')
    + row('Références spécifiques', 'Recherche de références difficiles à approvisionner.')
    + '</table>'
    + '<p style="margin:0 0 16px;">Nos partenaires ont du stock en France. Nous disposons notamment d\'un approvisionnement direct auprès de notre partenaire pour les équipements Siemens, ainsi que de sources d\'approvisionnement européennes pour les produits Schneider Electric.</p>'
    + '<p style="margin:0 0 8px;">Notre objectif est de vous apporter une solution complémentaire à vos fournisseurs habituels, avec quatre priorités :</p>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;background:#f0fdfa;border-radius:10px;">'
    + '<tr><td style="padding:12px 14px;font-family:Arial,sans-serif;font-size:14px;color:#134e4a;"><strong>Du stock partenaire disponible en France.</strong><br>Des prix d\'achat compétitifs.<br>Une grande réactivité sur les demandes de disponibilité.<br>Des délais de livraison courts sur de nombreuses références.</td></tr>'
    + '</table>'
    + '<p style="margin:0 0 16px;">Que ce soit pour un dépannage urgent, un besoin ponctuel ou un approvisionnement régulier, nous serions ravis de pouvoir répondre à vos consultations.</p>'
    + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;border:1px solid #dbe3ee;border-radius:12px;">'
    + '<tr><td style="padding:14px;vertical-align:middle;width:196px;">' + photo + '</td>'
    + '<td style="padding:14px 16px 14px 0;font-family:Arial,sans-serif;vertical-align:middle;">'
    + '<p style="margin:0 0 4px;font-size:12px;letter-spacing:0.04em;text-transform:uppercase;color:#64748b;">Exemple de tarif</p>'
    + '<p style="margin:0;font-size:18px;font-weight:700;color:#0b3a5b;">ATV320U15N4B</p>'
    + '<p style="margin:4px 0 0;font-size:22px;font-weight:700;color:#0f766e;">399 €</p>'
    + '<p style="margin:6px 0 0;font-size:13px;color:#475569;">Variateur de vitesse Schneider Electric Altivar. Prix d\'exemple, selon disponibilité. * Prix au 18/11/2026, nous consulter pour plus de détails.</p>'
    + '</td></tr></table>'
    + '<p style="margin:0 0 18px;">N\'hésitez pas à nous solliciter pour vos prochaines demandes de prix et de disponibilité.</p>'
    + '<p style="margin:0 0 12px;">Bien cordialement,</p>'
    + '<p style="margin:0;font-family:Arial,sans-serif;font-size:14px;line-height:1.5;color:#0f172a;">'
    + signHtml
    + '</p>'
    + '</td></tr>'
    + '</table></td></tr></table></body></html>';

  const text = [
    hello,
    '',
    'Nous souhaitons vous présenter notre activité de négoce et d\'approvisionnement en matériel d\'automatisme industriel.',
    '',
    'Grâce à notre réseau de partenaires et à nos sources d\'approvisionnement européennes, nous sommes en mesure de proposer un large choix de composants industriels neufs, à des conditions tarifaires compétitives et avec des délais de livraison courts sur de nombreuses références.',
    '',
    'Nos principales familles de produits :',
    '- Variateurs de vitesse : Siemens, Schneider Electric Altivar et autres marques.',
    '- Automates programmables (API) et modules d\'entrées/sorties.',
    '- Interfaces homme-machine (IHM).',
    '- Alimentations, relais et composants de commande.',
    '- Matériel électrique et composants d\'automatisme industriel.',
    '- Recherche de références spécifiques ou difficiles à approvisionner.',
    '',
    'Nos partenaires ont du stock en France. Nous disposons notamment d\'un approvisionnement direct auprès de notre partenaire pour les équipements Siemens, ainsi que de sources d\'approvisionnement européennes pour les produits Schneider Electric.',
    '',
    'Notre objectif est de vous apporter une solution complémentaire à vos fournisseurs habituels, avec quatre priorités :',
    '- Du stock partenaire disponible en France.',
    '- Des prix d\'achat compétitifs.',
    '- Une grande réactivité sur les demandes de disponibilité.',
    '- Des délais de livraison courts sur de nombreuses références.',
    '',
    'Que ce soit pour un dépannage urgent, un besoin ponctuel ou un approvisionnement régulier, nous serions ravis de pouvoir répondre à vos consultations.',
    '',
    'Exemple de tarif : ATV320U15N4B, 399 €. Variateur Schneider Electric Altivar. Prix d\'exemple, selon disponibilité. * Prix au 18/11/2026, nous consulter pour plus de détails. Photo en pièce jointe.',
    '',
    'N\'hésitez pas à nous solliciter pour vos prochaines demandes de prix et de disponibilité.',
    '',
    'Bien cordialement,',
    lines.join('\n')
  ].join('\n');

  return { subject, html, text };
}

function prospectFields(profile, contact) {
  const src = profile || {};
  const prenom = firstGivenName(contact && contact.prenom);
  const nom = personName(contact && contact.nom);
  const societe = filled(src.societe);
  const telephone = filled(src.telephone);
  const email = filled(src.email);
  const senderPrenom = personName(src.prenom);
  const senderNom = personName(src.nom);
  return {
    'prospect.prenom': prenom ? ' ' + prenom : '',
    'prospect.nom': nom ? ' ' + nom : '',
    'user.prenom': senderPrenom,
    'user.nom': senderNom,
    'user.societe': societe,
    'user.telephone': telephone,
    'user.email': email,
    societe,
    telephone,
    email,
    destinataire: [prenom, nom].filter(Boolean).join(' ') ? ' ' + [prenom, nom].filter(Boolean).join(' ') : '',
    expediteur_prenom: senderPrenom,
    expediteur_nom: senderNom
  };
}

function row(title, detail) {
  return '<tr><td style="padding:5px 0;font-family:Arial,sans-serif;font-size:14px;color:#1e293b;">'
    + '<strong>' + esc(title) + '</strong> — ' + esc(detail) + '</td></tr>';
}

module.exports = {
  MODELE_ID,
  MODELE_NOM,
  renderPresentationMail,
  fillProspectTemplate,
  upgradeProspectHtml,
  recipientName,
  prospectFields,
  subjectFor,
  greeting,
  signatureLines
};
