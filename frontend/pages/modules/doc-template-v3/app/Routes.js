import CollectionListPage from '../collection/CollectionListPage.js?v=sat-join-3';
import CollectionElementListPage from '../collection/CollectionElementListPage.js?v=sat-join-3';
import CreateCollectionPage from '../collection/CollectionCreatePage.js?v=sat-join-4';
import CollectionElementManagePage from '../collection/CollectionElementManagePage.js?v=sat-join-3';
import HomePage from '../pages/HomePage.js';
import DocumentListPage from '../document/DocumentListPage.js';
import DocumentViewPage from '../document/DocumentViewPage.js';
import DocumentCreatePage from '../document/DocumentCreatePage.js';
import DocumentEditorPage from '../document/DocumentEditorPage.js';
import TemplateListPage from '../template/TemplateListPage.js?v=tpl-prospect-2';
import TemplateCreatePage from '../template/TemplateCreatePage.js?v=tpl-app-html-1';
import TemplateHtmlPage from '../template/TemplateHtmlPage.js?v=tpl-html-ed-69';
import TemplatePromptPage from '../template/TemplatePromptPage.js?v=variable-1';
import TemplateBuilderPage from '../templateBuilder/TemplateBuilderPage.js?v=tpl-html-builder-1';

import { collectionApi } from '../shared/api/CollectionApi.js?v=sat-join-3';
import { collectionElementApi } from '../shared/api/CollectionElementApi.js';
import { elementIdOf, parentElementIdOf, findSatelliteForParent } from '../collection/satelliteJoin.js?v=sat-join-3';
import { templateApi } from '../shared/api/TemplateApi.js';
import { normalizeTemplateKind, editorPath } from '../template/templateKinds.js?v=tpl-wys-1';
import { canvasEditorUrl, canvasNamespaceForTemplate } from './canvasEditor.js';

async function resolveCollection(collectionId) {
  const wanted = elementIdOf({ _id: collectionId }) || String(collectionId || '').trim();
  const byId = await collectionApi.getById(wanted);
  if (byId.success && byId.data && (byId.data._id || byId.data.fields)) return byId;
  const all = await collectionApi.getAll();
  const list = (all.success && Array.isArray(all.data)) ? all.data : [];
  const found = list.find((c) => {
    const cid = elementIdOf(c);
    return cid === wanted
      || String(c.slug || '') === wanted
      || String(c.name || '') === wanted;
  });
  if (found) return { success: true, data: found };
  return byId;
}

async function loadCollectionWithTypes(collectionId) {
  const typesRes = await collectionApi.getFieldTypes();
  const collectionRes = await resolveCollection(collectionId);
  if (!typesRes.success || !collectionRes.success) return null;
  const types = typesRes.data;
  const fields = (collectionRes.data.fields || []).map((field) => ({
    ...field,
    uiType: fieldUiType(field, types),
  }));
  return {
    types,
    collection: { ...collectionRes.data, fields },
  };
}

async function loadParentContext(collection, types) {
  const raw = collection && collection.satelliteParentId;
  const parentId = raw && typeof raw === 'object' && raw.$oid ? String(raw.$oid) : String(raw || '');
  if (!parentId || parentId === 'null' || parentId === 'undefined') {
    return { parentCollection: null, parentElements: [] };
  }
  const parentRes = await resolveCollection(parentId);
  if (!parentRes.success || !parentRes.data) {
    return { parentCollection: null, parentElements: [] };
  }
  const parentFields = (parentRes.data.fields || []).map((field) => ({
    ...field,
    uiType: fieldUiType(field, types),
  }));
  const parentEls = await collectionElementApi.getByCollection(parentId);
  return {
    parentCollection: { ...parentRes.data, fields: parentFields },
    parentElements: parentEls.success ? parentEls.data : [],
  };
}

function findParentElement(parentElements, parentElementId) {
  const id = String(parentElementId || '');
  if (!id) return null;
  return (parentElements || []).find((el) => elementIdOf(el) === id) || null;
}

function fieldUiType(field, types) {
  const catalog = (types && types.types) || {};
  if (field && field.uiType && catalog[field.uiType]) return field.uiType;
  if (field && field.type && catalog[field.type]) return field.type;
  const base = types && types.baseTypes && field && field.typeRef
    ? types.baseTypes[field.typeRef]
    : null;
  return (base && base.uiType) || 'Texte';
}

function pageForTemplateKind(router, templateId, kind) {
  const k = normalizeTemplateKind(kind);
  if (k === 'canvas') {
    window.location.href = canvasEditorUrl({
      template: `v3:${templateId}`,
    });
    return null;
  }
  if (k === 'html') return new TemplateHtmlPage(router, templateId);
  if (k === 'prompt') return new TemplatePromptPage(router, templateId);
  return new TemplateBuilderPage(router, templateId, 'word');
}

async function pageForStoredTemplate(router, templateId) {
  const res = await templateApi.getById(templateId);
  if (!res.success || !res.data) {
    const wrap = {
      render(container) {
        container.innerHTML = `<p style="padding:2rem;text-align:center;">Template introuvable.</p>`;
      },
    };
    return wrap;
  }
  const kind = normalizeTemplateKind(res.data);
  if (kind === 'canvas') {
    window.location.href = canvasEditorUrl({
      template: canvasNamespaceForTemplate(res.data),
    });
    return null;
  }
  return pageForTemplateKind(router, templateId, kind);
}

export default [

  /* =====================================================
     HOME – Page d'accueil avec 3 cartes
  ===================================================== */
  {
    regex: /^\/$/,
    component: HomePage,
  },

  /* =====================================================
     TEMPLATES – Liste des templates
  ===================================================== */
  {
    regex: /^\/templates$/,
    component: TemplateListPage,
  },

  /* =====================================================
     TEMPLATES – Créer un nouveau template
  ===================================================== */
  {
    regex: /^\/templates\/create$/,
    component: router => new TemplateCreatePage(router),
  },
  {
    regex: /^\/templates\/create\/word$/,
    component: router => new TemplateBuilderPage(router, null, 'word'),
  },
  {
    regex: /^\/templates\/create\/prompt$/,
    component: router => new TemplateCreatePage(router, 'prompt'),
  },

  /* =====================================================
     TEMPLATES – Éditer (éditeur imposé par le kind)
  ===================================================== */
  {
    regex: /^\/templates\/edit\/(prompt|html|word)\/([^/]+)$/,
    component: async (router, params) => {
      const urlKind = params[0];
      const templateId = params[1];
      const res = await templateApi.getById(templateId);
      const storedKind = res.success && res.data
        ? normalizeTemplateKind(res.data)
        : urlKind;
      if (storedKind !== urlKind) {
        if (storedKind === 'canvas') {
          window.location.href = canvasEditorUrl({
            template: canvasNamespaceForTemplate(res.data || { _id: templateId }),
          });
          return null;
        }
        router.navigate(editorPath(storedKind, templateId));
        return null;
      }
      return pageForTemplateKind(router, templateId, urlKind);
    },
  },
  {
    regex: /^\/templates\/edit\/([^/]+)$/,
    component: async (router, params) => pageForStoredTemplate(router, params[0]),
  },

  /* =====================================================
     DOCUMENTS – Liste des documents
  ===================================================== */
  {
    regex: /^\/documents$/,
    component: DocumentListPage,
  },

  /* =====================================================
     DOCUMENTS – Créer un nouveau document
  ===================================================== */
  {
    regex: /^\/documents\/create$/,
    component: (router, params) => {
      // Vérifier si on a des paramètres de retour (depuis création élément)
      const urlParams = new URLSearchParams(window.location.search);
      const templateId = urlParams.get('templateId');
      const alias = urlParams.get('alias');
      return new DocumentCreatePage(router, templateId);
    },
  },

  /* =====================================================
     DOCUMENTS – Voir un document
  ===================================================== */
  {
    regex: /^\/documents\/([^/]+)$/,
    component: (router, params) => {
      const documentId = params[0];
      return new DocumentViewPage(router, documentId);
    },
  },

  /* =====================================================
     DOCUMENTS – Éditer un document
  ===================================================== */
  {
    regex: /^\/documents\/edit\/([^/]+)$/,
    component: (router, params) => {
      const documentId = params[0];
      return new DocumentEditorPage(router, documentId);
    },
  },

  /* =====================================================
     COLLECTIONS – Liste des collections
  ===================================================== */
  {
    regex: /^\/collections$/,
    component: CollectionListPage,
  },

  /* =====================================================
     CRÉATION DE COLLECTION
  ===================================================== */
  {
    regex: /^\/collections\/create$/,
    component: router => new CreateCollectionPage(router),
  },

  /* =====================================================
     ÉDITION D'UNE COLLECTION
  ===================================================== */
  {
    regex: /^\/collections\/edit\/([^/]+)$/,
    component: async (router, params) => {
      const collectionId = params[0];

      const res = await resolveCollection(collectionId);
      const typesRes = await collectionApi.getFieldTypes();

      if (!res.success || !typesRes.success) {
        router.outlet.innerHTML = '<h2>Collection non trouvée</h2>';
        return null;
      }

      const types = typesRes.data;

      // Normalisation backend → builder
      const normalizedFields = (res.data.fields || []).map(field => ({
        ...field,
        uiType: fieldUiType(field, types),
      }));

      return new CreateCollectionPage(router, {
        ...res.data,
        fields: normalizedFields,
      });
    },
  },

  /* =====================================================
     LISTE DES ÉLÉMENTS D’UNE COLLECTION
     (PAGE distincte)
  ===================================================== */
  {
    regex: /^\/collections\/([^/]+)\/elements\/list$/,
    component: async (router, params) => {
      const collectionId = params[0];
      const loaded = await loadCollectionWithTypes(collectionId);
      if (!loaded) {
        router.outlet.innerHTML = '<h2>Collection non trouvée</h2>';
        return null;
      }

      const elementsRes = await collectionElementApi.getByCollection(collectionId);
      const elements = elementsRes.success ? elementsRes.data : [];
      const parent = await loadParentContext(loaded.collection, loaded.types);

      return new CollectionElementListPage(router, {
        collection: loaded.collection,
        elements,
        types: loaded.types,
        parentCollection: parent.parentCollection,
        parentElements: parent.parentElements,
      });
    },
  },

  /* =====================================================
     CREATION / EDITION D'UN ELEMENT
     (même page pour créer ou modifier)
  ===================================================== */
  {
    regex: /^\/collections\/([^/]+)\/elements\/?$/,
    component: async (router, params) => {
      const collectionId = params[0];
      const loaded = await loadCollectionWithTypes(collectionId);
      if (!loaded) {
        router.outlet.innerHTML = '<h2>Erreur de chargement</h2>';
        return null;
      }

      if (loaded.collection.satelliteParentId) {
        router.navigate(`/collections/${collectionId}/elements/list`);
        return null;
      }

      return new CollectionElementManagePage(router, {
        collection: loaded.collection,
        elements: [],
        types: loaded.types,
      });
    },
  },
  {
    regex: /^\/collections\/([^/]+)\/elements\/for\/([^/]+)\/?$/,
    component: async (router, params) => {
      const collectionId = params[0];
      const parentElementId = params[1];
      const loaded = await loadCollectionWithTypes(collectionId);
      if (!loaded) {
        router.outlet.innerHTML = '<h2>Erreur de chargement</h2>';
        return null;
      }

      const elementsRes = await collectionElementApi.getByCollection(collectionId);
      const elements = elementsRes.success ? elementsRes.data : [];
      const existing = findSatelliteForParent(elements, parentElementId);
      if (existing) {
        router.navigate(`/collections/${collectionId}/elements/${elementIdOf(existing)}`);
        return null;
      }

      const parent = await loadParentContext(loaded.collection, loaded.types);
      const parentElement = findParentElement(parent.parentElements, parentElementId);
      if (!parentElement) {
        router.outlet.innerHTML = '<h2>Entrée parente introuvable</h2>';
        return null;
      }

      return new CollectionElementManagePage(router, {
        collection: loaded.collection,
        elements: [],
        types: loaded.types,
        parentCollection: parent.parentCollection,
        parentElement,
        parentElementId,
      });
    },
  },
  {
    regex: /^\/collections\/([^/]+)\/elements\/([^/]+)\/?$/,
    component: async (router, params) => {
      const collectionId = params[0];
      const elementId = params[1];
      const loaded = await loadCollectionWithTypes(collectionId);
      if (!loaded) {
        router.outlet.innerHTML = '<h2>Collection non trouvée</h2>';
        return null;
      }

      const elementsRes = await collectionElementApi.getByCollection(collectionId);
      const element = elementsRes.success
        ? elementsRes.data.find((e) => elementIdOf(e) === String(elementId))
        : null;

      if (!element) {
        router.outlet.innerHTML = '<h2>Élément non trouvé</h2>';
        return null;
      }

      const parent = await loadParentContext(loaded.collection, loaded.types);
      const parentElementId = parentElementIdOf(element);
      const parentElement = findParentElement(parent.parentElements, parentElementId);

      return new CollectionElementManagePage(router, {
        collection: loaded.collection,
        elements: [element],
        types: loaded.types,
        parentCollection: parent.parentCollection,
        parentElement,
        parentElementId: parentElementId || undefined,
      });
    },
  },

  /* =====================================================
     REDIRECTION /collections/:id → /elements/list
  ===================================================== */
  {
    regex: /^\/collections\/([^/]+)$/,
    component: (router, params) => {
      router.navigate(`/collections/${params[0]}/elements/list`);
      return null;
    },
  },

];
