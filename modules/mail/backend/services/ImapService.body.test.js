/**
 * node modules/mail/backend/services/ImapService.body.test.js
 */
const assert = require('assert');
const ImapService = require('./ImapService');

const imap = new ImapService(null);
const plain = 'Bonjour,\r\n\r\nDésolé j\'étais en congés, est-il possible de me faire suivre un nouveau lien pour créer le compte ?';
const b64 = Buffer.from(plain, 'utf8').toString('base64').replace(/(.{76})/g, '$1\r\n');

const decoded = imap.normalizeMailBody(b64);
assert.ok(decoded.indexOf('Bonjour') === 0, decoded);
assert.ok(decoded.indexOf('Désolé') >= 0, decoded);
assert.ok(decoded.indexOf('Qm9u') < 0, decoded);

const spaced = b64.replace(/\r?\n/g, ' ');
const fromSpaces = imap.normalizeMailBody(spaced);
assert.ok(fromSpaces.indexOf('créer le compte') >= 0, fromSpaces);

const forced = imap.normalizeMailBody(b64, { encoding: 'base64' });
assert.ok(forced.indexOf('nouveau lien') >= 0, forced);

const prose = imap.normalizeMailBody('Bonjour Yann, le compte GDRI est prêt pour la création.');
assert.equal(prose, 'Bonjour Yann, le compte GDRI est prêt pour la création.');

const qp = imap.normalizeMailBody('D=C3=A9sol=C3=A9 de revenir.', { encoding: 'quoted-printable' });
assert.ok(qp.indexOf('Désolé') === 0, qp);

const mime = [
  'Content-Type: text/plain; charset=utf-8',
  'Content-Transfer-Encoding: base64',
  '',
  b64
].join('\r\n');
const fromMime = imap.textFromRfc822(mime);
assert.ok(fromMime.indexOf('Bonjour') === 0, fromMime);
assert.ok(fromMime.indexOf('compte') >= 0, fromMime);

console.log('ImapService.body.test.js ok');
