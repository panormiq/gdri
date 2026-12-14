/**
 * Pièces HTML à poser dans la page (même chrome que le run).
 * Groupées comme un ruban : Structure / Texte / Actions / Formulaire.
 * Header / Body / Nav / Footer = squelette de page (toujours proposés).
 * « Page » crée une page du projet (template frère), pas un bloc dans la page ouverte.
 * « Item » crée un item du projet, posé dans la page courante.
 * Fiche / Créer restent des gabarits (édition vs création), hors palette : un Formulaire suffit.
 * Un bouton se pose vide : texte, titre et action se règlent à droite (Configuration).
 */

export const INSERT_GROUPS = [
  { id: 'page', label: 'Structure' },
  { id: 'texte', label: 'Texte' },
  { id: 'actions', label: 'Actions' },
  { id: 'formulaire', label: 'Formulaire' }
];

const HOOK = ' data-viz-hook="data"';

export const FORM_BTNS = {
  accueil: '<button type="button" class="viz-btn viz-btn-ghost" data-viz-nav="page" data-viz-page="accueil" data-viz-view="list"'
    + HOOK + '>Accueil</button>',
  enregistrer: '<button type="button" class="viz-btn" data-viz-crud="create" data-viz-then-page="focus" data-viz-then-view="focus"'
    + HOOK + '>Enregistrer</button>',
  sauver: '<button type="button" class="viz-btn" data-viz-crud="save"' + HOOK + '>Sauver</button>',
  supprimer: '<button type="button" class="viz-btn viz-btn-danger" data-viz-crud="delete"'
    + HOOK + '>Supprimer</button>'
};

function formBar(start, end) {
  return '<div class="viz-crud-bar viz-crud-bar--form"><div class="viz-crud-start">'
    + (start || '') + '</div><div class="viz-crud-end">' + (end || '') + '</div></div>';
}

function sheet(mode, kicker, title, fields, bar) {
  const form = '<form data-viz-form="item" autocomplete="off" novalidate>' + fields + '</form>';
  return '<div class="viz-item viz-form-sheet" data-viz-mode="' + mode + '" data-crud-kind="'
    + (mode === 'create' ? 'creer' : 'fiche') + '">'
    + '<p class="viz-form-kicker">' + kicker + '</p>'
    + '<h2 class="viz-item-title">' + title + '</h2>'
    + form
    + bar
    + '</div>';
}

const FIELD = '<label class="atelier-field"><span>Titre</span><input type="text" name="name" value=""></label>';

export const HTML_INSERTS = [
  {
    id: 'header',
    label: 'Header',
    group: 'page',
    html: '<header class="viz-top" data-zone="header"><div class="viz-brand">Header</div></header>'
  },
  {
    id: 'body',
    label: 'Body',
    group: 'page',
    html: '<main class="viz-body" data-zone="body"></main>'
  },
  {
    id: 'nav',
    label: 'Nav',
    group: 'page',
    html: '<nav class="viz-nav" data-zone="nav" aria-label="Navigation"></nav>'
  },
  {
    id: 'footer',
    label: 'Footer',
    group: 'page',
    html: '<footer class="viz-foot" data-zone="footer"></footer>'
  },
  {
    id: 'page',
    label: 'Page',
    group: 'page',
    crud: true,
    html: ''
  },
  {
    id: 'section',
    label: 'Section',
    group: 'page',
    html: '<section class="pw-section"><h3>Section</h3><p>Contenu.</p></section>'
  },
  {
    id: 'item',
    label: 'Item',
    group: 'page',
    crud: true,
    html: '<div class="viz-item"><h2 class="viz-item-title">Item</h2><p>Contenu.</p></div>'
  },
  {
    id: 'heading',
    label: 'Titre',
    group: 'texte',
    html: '<h2 class="viz-item-title">Titre</h2>'
  },
  {
    id: 'button',
    label: 'Bouton',
    group: 'actions',
    html: '<button type="button" class="viz-btn" title="">Bouton</button>'
  },
  {
    id: 'field',
    label: 'Champ',
    group: 'formulaire',
    html: '<label class="atelier-field"><span>Libellé</span><input type="text" name="champ" value=""></label>'
  },
  {
    id: 'form',
    label: 'Formulaire',
    group: 'formulaire',
    html: sheet('create', 'Formulaire', 'Nouveau', FIELD, formBar('', FORM_BTNS.enregistrer))
  },
  {
    id: 'fiche',
    label: 'Fiche',
    group: 'formulaire',
    crud: true,
    palette: false,
    html: sheet('edit', 'Fiche', 'Élément', FIELD, formBar(FORM_BTNS.accueil, FORM_BTNS.supprimer + FORM_BTNS.sauver))
  },
  {
    id: 'creer',
    label: 'Créer',
    group: 'formulaire',
    crud: true,
    palette: false,
    html: sheet('create', 'Créer', 'Nouvel élément', FIELD, formBar(FORM_BTNS.accueil, FORM_BTNS.enregistrer))
  }
];

const BLOCK_IDS = {
  fiche: 1, creer: 1, form: 1, section: 1, item: 1,
  header: 1, body: 1, nav: 1, footer: 1
};

export function isBlockInsert(id) {
  return !!BLOCK_IDS[String(id || '')];
}

export function isPageInsert(id) {
  return String(id || '') === 'page';
}

export function isItemInsert(id) {
  return String(id || '') === 'item';
}

export function insertsOf(crud) {
  return HTML_INSERTS.filter((item) => {
    if (item.palette === false) return false;
    return !item.crud || crud;
  });
}

export function groupedInserts(crud) {
  const items = insertsOf(crud);
  return INSERT_GROUPS.map((g) => ({
    id: g.id,
    label: g.label,
    items: items.filter((item) => item.group === g.id)
  })).filter((g) => g.items.length);
}

export function insertHtmlOf(id, extra) {
  const found = HTML_INSERTS.find((item) => item.id === String(id || ''));
  if (!found) return '';
  let html = found.html;
  const itemId = extra && extra.itemId ? String(extra.itemId) : '';
  if (itemId && /class="viz-item/.test(html)) {
    html = html.replace(/class="viz-item/, 'data-crud-item="' + itemId + '" class="viz-item');
  }
  return html;
}
