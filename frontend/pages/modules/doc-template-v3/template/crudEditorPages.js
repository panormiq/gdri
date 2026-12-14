/**
 * Compat : pages / widgets CRUD → projet (variante + items + pages).
 */

export {
  isCrudProdId,
  siblingByProdId
} from './crudProject.js?v=7';

export const CRUD_EDITOR_PAGES = [
  { id: 'accueil', label: 'Accueil', productionTemplateId: 'page-layout' },
  { id: 'focus', label: 'Fiche', productionTemplateId: 'collection-items' },
  { id: 'creer', label: 'Créer', productionTemplateId: 'collection-form' }
];

export const CRUD_EDITOR_WIDGETS = [
  { id: 'tabs', label: 'Onglets', productionTemplateId: 'collection-tabs' },
  { id: 'cards', label: 'Cards', productionTemplateId: 'collection-card' }
];
