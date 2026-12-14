const assert = require('assert');
const { sanitizeMailHtml, htmlHasText, mailFiles } = require('./prospectMailer');

const dirty = '<p onclick="alert(1)">Bonjour</p><script>alert(1)</script><a href="javascript:alert(1)">lien</a>';
const clean = sanitizeMailHtml(dirty);
assert.ok(clean.indexOf('onclick') < 0);
assert.ok(clean.indexOf('script') < 0);
assert.ok(clean.indexOf('javascript:') < 0);
assert.ok(clean.indexOf('Bonjour') >= 0);
assert.equal(htmlHasText('<p><br></p>'), false);
assert.equal(htmlHasText('<p>Bonjour</p>'), true);

const packed = mailFiles([{
  nom: 'note.txt',
  type: 'text/plain',
  contenu: Buffer.from('bonjour').toString('base64')
}]);
assert.equal(packed.length, 1);
assert.equal(packed[0].filename, 'note.txt');
assert.equal(packed[0].content.toString(), 'bonjour');

console.log('prospectMailer OK');
