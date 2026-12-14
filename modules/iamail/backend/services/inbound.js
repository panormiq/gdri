/**
 * FICHIER : modules/iamail/backend/services/inbound.js
 * RÔLE : Accepte un mail seulement si l'expéditeur et le dossier sont déjà connus.
 */

const COL = require('./collections');
const { acceptInbound } = require('./mailRules');
const { pub } = require('./errors');

async function acceptMail(db, userId, input) {
  const [clients, dossiers] = await Promise.all([
    db.collection(COL.CLIENTS).find({ userId }).toArray(),
    db.collection(COL.DOSSIERS).find({ userId }).toArray()
  ]);
  const result = acceptInbound({
    from: input.from,
    subject: input.subject,
    body: input.body,
    clients: clients.map((client) => ({ id: String(client._id), emails: client.emails, name: client.name })),
    dossiers: dossiers.map((dossier) => ({
      id: String(dossier._id),
      clientId: String(dossier.clientId),
      numero: dossier.numero
    }))
  });
  if (result.ignored) return result;
  const dossier = dossiers.find((item) => String(item._id) === String(result.dossier.id));
  return { ignored: false, numero: result.numero, dossier: pub(dossier) };
}

module.exports = { acceptMail };
