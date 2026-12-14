import Page from '../shared/components/page/Page.js';
import ListPage from '../shared/components/listPage/ListPage.js';
import { templateApi } from '../shared/api/TemplateApi.js?v=tpl-relation-1';
import { canvasEditorUrl, canvasNamespaceForTemplate, templateIdOf } from '../app/canvasEditor.js';
import { kindLabel, normalizeTemplateKind, editorPath } from './templateKinds.js?v=tpl-wys-1';

function isCrudTemplate(template) {
  const id = String((template && template.productionTemplateId) || '');
  if (/^(page-layout|collection-card|collection-items|collection-tabs|collection-form)$/.test(id)) return true;
  return /crud/i.test(String((template && template.name) || ''));
}

function isCrudInner(template) {
  const id = String((template && template.productionTemplateId) || '');
  if (/^(collection-card|collection-items|collection-tabs|collection-form)$/.test(id)) return true;
  return id.indexOf('page:') === 0;
}

function crudRank(template) {
  const id = String((template && template.productionTemplateId) || '');
  if (id === 'page-layout') return 0;
  return 50;
}

export default class TemplateListPage extends Page {
  constructor(router) {
    super(router);
    this.items = [];
  }

  async render(container) {
    container.innerHTML = '';
    await templateApi.ensureAgents();
    await templateApi.ensureViz();
    await templateApi.ensureProspect();
    await templateApi.ensureRelation();
    const res = await templateApi.getAll();
    this.items = res.success ? res.data : [];
    this.renderList(container, this.sorted(this.visible(this.items)));
  }

  visible(items) {
    return (items || []).filter((t) => !isCrudInner(t));
  }

  sorted(items) {
    return (items || []).slice().sort((a, b) => {
      const ac = isCrudTemplate(a) ? 0 : 1;
      const bc = isCrudTemplate(b) ? 0 : 1;
      if (ac !== bc) return ac - bc;
      if (ac === 0) return crudRank(a) - crudRank(b);
      return String(a.name || '').localeCompare(String(b.name || ''), 'fr');
    });
  }

  openEditor(template) {
    const id = templateIdOf(template);
    const kind = normalizeTemplateKind(template);
    if (kind === 'canvas') {
      window.location.href = canvasEditorUrl({
        template: canvasNamespaceForTemplate(template),
      });
      return;
    }
    this.navigate(editorPath(kind, id));
  }

  cardOf(template) {
    const kind = normalizeTemplateKind(template);
    const crud = isCrudTemplate(template);
    const collection = template.defaultCollection
      ? ` · Collection: ${template.defaultCollection.alias || 'Non définie'}`
      : '';
    return {
      title: template.name || 'Sans nom',
      badge: crud ? 'CRUD' : '',
      subtitle: `${kindLabel(kind)}${crud ? ' · projet' : ''}${collection}`,
      onClick: () => this.openEditor(template),
      actions: [
        {
          label: 'Éditer',
          onClick: (e) => {
            e.stopPropagation();
            this.openEditor(template);
          },
        },
        {
          label: 'Supprimer',
          onClick: async (e) => {
            e.stopPropagation();
            await this.deleteTemplate(template);
          },
        },
      ],
    };
  }

  sectionsOf(items) {
    const agents = [];
    const prospect = [];
    const relation = [];
    const rest = [];
    (items || []).forEach((template) => {
      if (template && template.section === 'relation') {
        relation.push(template);
      } else if (template && template.section === 'prospect') {
        prospect.push(template);
      } else if (template && (template.section === 'agents' || normalizeTemplateKind(template) === 'prompt')) {
        agents.push(template);
      } else {
        rest.push(template);
      }
    });
    return [
      { title: 'Relation', items: this.sorted(relation), emptyText: 'Aucun modèle Relation.' },
      { title: 'Prospect', items: this.sorted(prospect), emptyText: 'Aucun modèle de prospection.' },
      { title: 'Agents', items: this.sorted(agents), emptyText: 'Aucun template d’agent.' },
      { title: 'Templates', items: this.sorted(rest), emptyText: 'Aucun template. Le projet CRUD apparaît ici.' }
    ];
  }

  renderList(container, items) {
    const listPage = new ListPage({
      title: 'Templates',
      sections: this.sectionsOf(items),
      items,
      emptyText: 'Aucun template. Le projet CRUD apparaît ici. Onglets et cards sont des variantes, pas des cartes séparées.',
      formAction: {
        placeholder: 'Rechercher (CRUD, HTML, Word…)',
        buttonText: 'Créer un template',
        onButtonClick: () => this.createTemplate(),
        onInput: q => this.filter(q),
      },
      mapItemToCard: template => this.cardOf(template),
    });
    listPage.render(container);
  }

  createTemplate() {
    this.navigate('/templates/create');
  }

  async deleteTemplate(template) {
    if (!confirm(`Supprimer le template "${template.name}" ?`)) return;
    const res = await templateApi.delete(template._id);
    if (res.success) {
      this.items = this.items.filter(t => t._id !== template._id);
      await this.render(this.router.outlet);
    } else {
      alert(res.error || 'Erreur lors de la suppression');
    }
  }

  filter(query) {
    const q = query.toLowerCase();
    const filtered = this.items.filter(template =>
      (template.name || '').toLowerCase().includes(q)
      || kindLabel(normalizeTemplateKind(template)).toLowerCase().includes(q)
      || String(template.productionTemplateId || '').toLowerCase().includes(q)
      || (isCrudTemplate(template) && 'crud app collection'.includes(q))
    );
    this.renderList(this.router.outlet, this.sorted(this.visible(filtered)));
  }
}
