/**
 * FICHIER : modules/parc/backend/services/integrations/isGderpiAvailable.js
 * RÔLE : Vrai si les services articles GDERPI sont présents.
 */

const fs = require('fs');
const path = require('path');

let cached = null;

function isGderpiAvailable() {
  if (cached !== null) return cached;
  const target = path.join(__dirname, '../../../../gderpi/backend/services/articles/createArticle.js');
  cached = fs.existsSync(target);
  return cached;
}

module.exports = isGderpiAvailable;
