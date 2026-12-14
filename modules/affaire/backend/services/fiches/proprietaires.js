/**
 * FICHIER : modules/affaire/backend/services/fiches/proprietaires.js
 * RÔLE : Contacts propriétaires d'un bien, même forme que la fiche client GDERPI.
 */

const normalizeClientContact = require('../../../../gderpi/backend/services/clients/normalizeClientContact');

function ensurePrincipal(list) {
  if (!list.length) return [];
  const chosen = list.findIndex(function (item) { return item.principal; });
  const keep = chosen >= 0 ? chosen : 0;
  return list.map(function (item, index) {
    return Object.assign({}, item, {
      principal: index === keep,
      fonction: item.fonction || 'Propriétaire'
    });
  });
}

function proprietairesOf(row) {
  const src = row && typeof row === 'object' ? row : {};
  const raw = Array.isArray(src.contacts) ? src.contacts : [];
  let list = raw.map(normalizeClientContact);
  if (!list.length && (src.mandantNom || src.mandantTelephone)) {
    list = [normalizeClientContact({
      id: 'legacy-mandant',
      nom: src.mandantNom,
      telephone: src.mandantTelephone,
      fonction: 'Propriétaire',
      principal: true
    })];
  }
  return ensurePrincipal(list);
}

function contactsFromRaw(list) {
  const mapped = (Array.isArray(list) ? list : []).map(function (item) {
    const src = item && typeof item === 'object' ? item : {};
    const fresh = String(src._key || '').indexOf('new-') === 0;
    return normalizeClientContact({
      id: fresh ? '' : src.id,
      prenom: src.prenom,
      nom: src.nom,
      service: src.service,
      fonction: src.fonction || 'Propriétaire',
      email: src.email,
      telephone: src.telephone,
      principal: src.principal === true
    });
  }).filter(function (item) {
    return item.prenom || item.nom || item.email || item.telephone;
  });
  return ensurePrincipal(mapped);
}

module.exports = { proprietairesOf, ensurePrincipal, contactsFromRaw };
