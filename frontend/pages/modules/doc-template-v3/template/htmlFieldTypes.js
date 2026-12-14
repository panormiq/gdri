/**
 * Types de champs collection → widget dans Créer / Fiche.
 * Aligné sur backend/core/agent-flow/fieldDisplay.js et collectionFields.js.
 */

export const FIELD_TYPES = [
  {
    id: 'text',
    label: 'Texte',
    aliases: ['texte', 'string', 'Texte'],
    form: 'Une ligne : champ texte.',
    page: 'La valeur s’écrit telle quelle dans le {{slot}}.'
  },
  {
    id: 'textarea',
    label: 'Zone de texte',
    aliases: ['textarea', 'TextArea', 'html'],
    form: 'Plusieurs lignes : zone de saisie.',
    page: 'Le paragraphe s’affiche en texte.'
  },
  {
    id: 'number',
    label: 'Nombre',
    aliases: ['number', 'Number', 'nombre', 'integer', 'currency'],
    form: 'Champ numérique (incréments, min / max si définis).',
    page: 'Le nombre s’affiche en texte.'
  },
  {
    id: 'boolean',
    label: 'Oui / Non',
    aliases: ['boolean', 'Boolean', 'bool'],
    form: 'Case à cocher.',
    page: 'Valeur oui / non (true / false).'
  },
  {
    id: 'date',
    label: 'Date',
    aliases: ['date', 'Date'],
    form: 'Sélecteur de date.',
    page: 'La date s’affiche en texte.'
  },
  {
    id: 'datetime',
    label: 'Date & heure',
    aliases: ['datetime', 'DateTime', 'date-time'],
    form: 'Sélecteur date et heure.',
    page: 'La date-heure s’affiche en texte.'
  },
  {
    id: 'url',
    label: 'Lien',
    aliases: ['url', 'Lien', 'lien', 'uri'],
    form: 'Champ URL ; aperçu image si le lien est une image.',
    page: 'L’URL (ou l’image si le lien est une image).'
  },
  {
    id: 'image',
    label: 'Image',
    aliases: ['image', 'Image'],
    form: 'Champ URL + miniature si c’est une image.',
    page: 'L’URL ; miniature dans un formulaire.'
  },
  {
    id: 'file',
    label: 'Fichier',
    aliases: ['file', 'Fichier', 'fichier'],
    form: 'Champ URL de fichier ; miniature si image.',
    page: 'L’URL du fichier.'
  },
  {
    id: 'color',
    label: 'Couleur',
    aliases: ['color', 'Couleur', 'couleur'],
    form: 'Sélecteur de couleur.',
    page: 'Le code couleur (ex. #1d4ed8).'
  },
  {
    id: 'enum',
    label: 'Liste de choix',
    aliases: ['enum', 'Enum', 'select'],
    form: 'Menu déroulant (cases si plusieurs choix).',
    page: 'La valeur choisie en texte.'
  },
  {
    id: 'array',
    label: 'Liste (tags)',
    aliases: ['array', 'tags'],
    form: 'Liste : bouton Ajouter, une ligne et une croix par valeur.',
    page: 'Les valeurs, séparées.'
  },
  {
    id: 'connection',
    label: 'Connexion',
    aliases: ['connection', 'Connection', 'connector'],
    form: 'Menu déroulant de compte / connecteur.',
    page: 'L’identifiant de la connexion.'
  },
  {
    id: 'secret',
    label: 'Secret',
    aliases: ['secret', 'Secret', 'password'],
    form: 'Champ mot de passe (valeur masquée).',
    page: 'Ne pas poser en clair sur la page.'
  }
];

const BY_ID = {};
FIELD_TYPES.forEach((item) => {
  BY_ID[item.id] = item;
  (item.aliases || []).forEach((alias) => {
    BY_ID[String(alias)] = item;
    BY_ID[String(alias).toLowerCase()] = item;
  });
});

export function fieldTypeId(raw) {
  const key = String(raw || 'text').trim();
  const hit = BY_ID[key] || BY_ID[key.toLowerCase()];
  return hit ? hit.id : 'text';
}

export function fieldTypeSpec(raw) {
  return BY_ID[fieldTypeId(raw)] || BY_ID.text;
}

export function fieldTypeLabel(raw) {
  return fieldTypeSpec(raw).label;
}

export function fieldTypeHint(raw) {
  const spec = fieldTypeSpec(raw);
  return spec.label + ' — Créer / Fiche : ' + spec.form + ' Page : ' + spec.page;
}

export function fieldTypeOfField(field) {
  if (!field || typeof field !== 'object') return 'text';
  return fieldTypeId(field.display || field.uiType || field.type || 'text');
}
