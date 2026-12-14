/**
 * FICHIER : apps/relation-edge/contact-map.js
 * RÔLE : Met au format Li-Loo un contact envoyé par Relation.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.RelationLilooMap = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var TITLES = {
    m: 'Monsieur',
    mr: 'Monsieur',
    monsieur: 'Monsieur',
    mme: 'Madame',
    mlle: 'Madame',
    madame: 'Madame'
  };

  function clean(value) {
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function titleOf(value) {
    var raw = clean(value);
    if (!raw) return '';
    var key = raw.toLowerCase().replace(/\./g, '');
    return TITLES[key] || raw;
  }

  function phoneNational(value) {
    var raw = clean(value).replace(/[^\d+]/g, '');
    if (!raw) return '';
    if (raw.charAt(0) === '+') raw = raw.slice(1);
    if (raw.indexOf('00') === 0) raw = raw.slice(2);
    if (raw.indexOf('33') === 0 && (raw.length === 11 || raw.length === 12)) raw = raw.slice(2);
    if (raw.length === 9) raw = '0' + raw;
    return raw;
  }

  function dateFr(value) {
    var raw = clean(value);
    if (!raw) return '';
    var iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return iso[3] + '/' + iso[2] + '/' + iso[1];
    var fr = raw.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (!fr) return raw;
    var day = fr[1].length === 1 ? '0' + fr[1] : fr[1];
    var month = fr[2].length === 1 ? '0' + fr[2] : fr[2];
    return day + '/' + month + '/' + fr[3];
  }

  function firstText() {
    for (var i = 0; i < arguments.length; i += 1) {
      var value = clean(arguments[i]);
      if (value) return value;
    }
    return '';
  }

  function normalize(input) {
    var src = input && typeof input === 'object' ? input : {};
    var contact = {
      titre: titleOf(firstText(src.titre, src.civilite, src.title)),
      nomUsage: firstText(src.nomUsage, src.nom, src.commonName),
      nomNaissance: firstText(src.nomNaissance, src.birthLastName),
      prenom: firstText(src.prenom, src.firstName),
      email: firstText(src.email),
      telephone: phoneNational(firstText(src.telephone, src.phone)),
      represente: src.represente === true || src.represente === 1 || src.represente === '1' || src.represente === 'true',
      nationalite: firstText(src.nationalite, src.citizenshipCountry),
      dateNaissance: dateFr(firstText(src.dateNaissance, src.birthDate)),
      villeNaissance: firstText(src.villeNaissance, src.birthCity),
      codePostalNaissance: firstText(src.codePostalNaissance, src.birthCityZipCode),
      paysNaissance: firstText(src.paysNaissance, src.birthCountry),
      adresse: firstText(src.adresse, src.address),
      complementAdresse: firstText(src.complementAdresse, src.addressComplement),
      ville: firstText(src.ville, src.addressCity),
      codePostal: firstText(src.codePostal, src.addressCityZipCode),
      pays: firstText(src.pays, src.addressCountry)
    };
    if ((contact.adresse || contact.ville || contact.codePostal) && !contact.pays) contact.pays = 'France';
    if ((contact.villeNaissance || contact.codePostalNaissance) && !contact.paysNaissance) {
      contact.paysNaissance = 'France';
    }
    return contact;
  }

  function hasIdentity(contact) {
    return !!(contact && (contact.nomUsage || contact.prenom || contact.email || contact.telephone));
  }

  function hasStep2(contact) {
    if (!contact) return false;
    return !!(contact.nationalite || contact.dateNaissance || contact.villeNaissance
      || contact.codePostalNaissance || contact.paysNaissance || contact.adresse
      || contact.complementAdresse || contact.ville || contact.codePostal || contact.pays);
  }

  function labelOf(contact) {
    if (!contact) return 'Contact';
    return [contact.prenom, contact.nomUsage].filter(Boolean).join(' ') || contact.email || 'Contact';
  }

  return {
    normalize: normalize,
    hasIdentity: hasIdentity,
    hasStep2: hasStep2,
    labelOf: labelOf,
    phoneNational: phoneNational,
    dateFr: dateFr
  };
});
