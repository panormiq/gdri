/**
 * Détail d'un e-mail envoyé par GDERPI (corps HTML).
 */

const { ObjectId } = require('mongodb');
const getGderpiSentEmailsCollection = require('./getGderpiSentEmailsCollection');
const { serializeGderpiSentEmail } = require('./gderpiMailDocumentTypes');
const { clientOrderNumber, stampClientOrder } = require('./renderDocumentEmailHeader');

async function findRow(db, name, entrepriseId, field, id) {
  if (!db || !id || typeof db.collection !== 'function') return null;
  const key = String(id).trim();
  if (!key) return null;
  try {
    const col = db.collection(name);
    const scoped = { entrepriseId: String(entrepriseId) };
    const byField = await col.findOne(Object.assign({ [field]: key }, scoped));
    if (byField) return byField;
    return col.findOne(Object.assign({ id: key }, scoped));
  } catch (error) {
    return null;
  }
}

async function orderRefs(db, entrepriseId, item) {
  const ctx = item.context || {};
  const commande = await findRow(db, 'gderpi_commandes_client', entrepriseId, 'commandeClientId', ctx.commandeClientId);
  const devis = await findRow(
    db,
    'gderpi_devis',
    entrepriseId,
    'devisId',
    ctx.devisId || (item.documentType === 'devis' ? item.documentId : '')
  );
  const source = commande || devis || {};
  return {
    clientNumero: clientOrderNumber(source),
    commandeNumero: String((commande && commande.numero) || (devis && devis.commandeClientNumero) || '').trim()
  };
}

async function getGderpiSentEmailById(db, entrepriseId, emailId) {
  const id = String(emailId || '').trim();
  if (!id || !ObjectId.isValid(id) || String(new ObjectId(id)) !== id) {
    throw new Error('E-mail introuvable');
  }

  const collection = await getGderpiSentEmailsCollection(entrepriseId);
  let doc = await collection.findOne({
    _id: new ObjectId(id),
    module_name: 'gderpi'
  });
  if (!doc) {
    const { getMailService } = require('./MailHelper');
    const mail = getMailService();
    const prospect = mail.database.getCollection('emails_' + String(entrepriseId) + '_prospect');
    doc = await prospect.findOne({ _id: new ObjectId(id) });
  }
  if (!doc) throw new Error('E-mail introuvable');
  const item = serializeGderpiSentEmail(doc, { includeBody: true });
  const refs = await orderRefs(db, entrepriseId, item);
  item.clientCommandeNumero = refs.clientNumero;
  item.commandeNumero = refs.commandeNumero && refs.commandeNumero !== item.documentNumero
    ? refs.commandeNumero
    : '';
  if (item.bodyHtml) item.bodyHtml = stampClientOrder(item.bodyHtml, item.clientCommandeNumero, item.commandeNumero);
  return item;
}

module.exports = getGderpiSentEmailById;
