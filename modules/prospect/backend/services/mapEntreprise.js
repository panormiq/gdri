/**
 * FICHIER : modules/prospect/backend/services/mapEntreprise.js
 * RÔLE : Réduit une entreprise Sirene au format affiché par Prospect.
 */

const EFFECTIF = {
  '00': '0 salarié',
  '01': '1 ou 2 salariés',
  '02': '3 à 5 salariés',
  '03': '6 à 9 salariés',
  '11': '10 à 19 salariés',
  '12': '20 à 49 salariés',
  '21': '50 à 99 salariés',
  '22': '100 à 199 salariés',
  '31': '200 à 249 salariés',
  '32': '250 à 499 salariés',
  '41': '500 à 999 salariés',
  '42': '1 000 à 1 999 salariés',
  '51': '2 000 à 4 999 salariés',
  '52': '5 000 à 9 999 salariés',
  '53': '10 000 salariés et plus'
};

function effectifLabel(code) {
  const key = String(code || '').trim().toUpperCase();
  if (!key || key === 'NN') return '';
  return EFFECTIF[key] || '';
}

function personneOf(person) {
  if (!person || typeof person !== 'object') return null;
  const denomination = person.denomination ? String(person.denomination).trim() : '';
  const prenom = denomination ? '' : String(person.prenoms || '').trim();
  const nom = denomination || String(person.nom || '').trim();
  if (!prenom && !nom) return null;
  return {
    prenom,
    nom,
    fonction: person.qualite ? String(person.qualite).trim() : ''
  };
}

function pickEtablissement(company) {
  const matches = Array.isArray(company.matching_etablissements) ? company.matching_etablissements : [];
  const open = matches.find((item) => item && item.etat_administratif !== 'C');
  return open || matches[0] || company.siege || {};
}

function latestCa(finances) {
  if (!finances || typeof finances !== 'object') return null;
  const years = Object.keys(finances).filter((year) => /^\d{4}$/.test(year)).sort();
  const year = years[years.length - 1];
  if (!year) return null;
  const montant = Number(finances[year] && finances[year].ca);
  if (!Number.isFinite(montant) || montant <= 0) return null;
  return { annee: year, montant };
}

function activiteLabel(code, labels) {
  const raw = String(code || '').trim().toUpperCase();
  if (!raw) return '';
  const book = labels || {};
  if (book[raw]) return book[raw];
  const withoutLetter = raw.replace(/[A-Z]$/, '');
  return book[withoutLetter] || '';
}

function mapEntreprise(company, labels) {
  const row = company || {};
  const etab = pickEtablissement(row);
  const siege = row.siege || {};
  const code = row.activite_principale || etab.activite_principale || '';
  const personnes = (Array.isArray(row.dirigeants) ? row.dirigeants : [])
    .map(personneOf)
    .filter(Boolean)
    .slice(0, 8);
  const dirigeants = personnes.slice(0, 3).map((person) => {
    const name = [person.prenom, person.nom].filter(Boolean).join(' ');
    return person.fonction ? name + ' — ' + person.fonction : name;
  });
  const siren = row.siren ? String(row.siren) : '';

  return {
    source: 'sirene',
    siren,
    siret: String(etab.siret || siege.siret || ''),
    nom: String(row.nom_complet || row.nom_raison_sociale || ''),
    enseigne: String(etab.nom_commercial || siege.nom_commercial || ''),
    adresse: String(etab.adresse || siege.adresse || ''),
    code_postal: String(etab.code_postal || siege.code_postal || ''),
    ville: String(etab.libelle_commune || siege.libelle_commune || ''),
    activite_code: String(code),
    activite: activiteLabel(code, labels),
    date_creation: String(row.date_creation || ''),
    effectif: effectifLabel(row.tranche_effectif_salarie),
    effectif_annee: row.annee_tranche_effectif_salarie ? String(row.annee_tranche_effectif_salarie) : '',
    categorie: row.categorie_entreprise ? String(row.categorie_entreprise) : '',
    etat: row.etat_administratif === 'C' ? 'cesse' : 'actif',
    dirigeants,
    personnes,
    prospection_commerciale: row.opposition_diffusion_commerciale !== true,
    fiche_url: siren ? 'https://annuaire-entreprises.data.gouv.fr/entreprise/' + siren : '',
    ca: latestCa(row.finances)
  };
}

module.exports = { mapEntreprise, effectifLabel, activiteLabel, personneOf };
