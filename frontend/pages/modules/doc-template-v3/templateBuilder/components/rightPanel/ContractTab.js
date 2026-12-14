/**
 * Onglet contrat du template (loi du bloc + trous {{slots}}).
 */

(function loadCSS() {
  if (document.getElementById('contract-tab-styles')) return;
  const link = document.createElement('link');
  link.id = 'contract-tab-styles';
  link.rel = 'stylesheet';
  const baseUrl = window.BASE_URL || '/';
  link.href = baseUrl + 'pages/modules/doc-template-v3/templateBuilder/components/rightPanel/ContractTab.css?v=1';
  document.head.appendChild(link);
})();

function agentApi(path) {
  const base = String(window.API_BASE_URL || '').replace(/\/$/, '');
  return base + '/agent-flows' + path;
}

function brickIdOf(template) {
  const fromDoc = template && template.blockContract && template.blockContract.brickId;
  if (fromDoc) return String(fromDoc);
  if (template && template.productionTemplateId) return 'visualization';
  return String(template && template.kind) === 'html' ? 'output' : '';
}

export function rightPanelTabIds(template) {
  const base = ['collections', 'section', 'layout', 'image'];
  const brick = brickIdOf(template);
  if (brick || (template && template.kind === 'html')) return ['contract'].concat(base);
  return base;
}

function listHtml(title, items) {
  if (!items || !items.length) return '';
  const lis = items.map((s) => '<li>' + escape(s) + '</li>').join('');
  return '<h4>' + escape(title) + '</h4><ul>' + lis + '</ul>';
}

function escape(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export default class ContractTab {
  constructor({ template, onFieldDrop, compact }) {
    this.template = template;
    this.onFieldDrop = onFieldDrop;
    this.compact = compact != null
      ? !!compact
      : String(template && template.kind) === 'html';
    this.role = null;
    this.prod = null;
  }

  setTemplate(template) {
    this.template = template;
  }

  async render(container) {
    this.container = container;
    this.container.className = 'contract-tab';
    this.container.innerHTML = '<p class="contract-tab-muted">Chargement du contrat…</p>';
    await this.load();
    this.paint();
  }

  async load() {
    this.role = null;
    if (!this.compact) {
      const brickId = brickIdOf(this.template) || 'visualization';
      try {
        const res = await fetch(agentApi('/block-contracts/' + encodeURIComponent(brickId)), {
          credentials: 'include'
        });
        const raw = await res.json();
        this.role = (raw && (raw.role || (raw.contract && raw.contract.role))) || null;
      } catch (_) {
        this.role = null;
      }
    }
    const prodId = String((this.template && this.template.productionTemplateId) || '').trim();
    if (!prodId) {
      this.prod = null;
      return;
    }
    try {
      const res = await fetch(agentApi('/production-templates/' + encodeURIComponent(prodId)), {
        credentials: 'include'
      });
      const raw = await res.json();
      this.prod = (raw && raw.template) || null;
    } catch (_) {
      this.prod = null;
    }
  }

  paint() {
    const role = this.role || {};
    const prod = this.prod || {};
    const slots = (prod.map && prod.map.length)
      ? prod.map
      : (prod.fields || []).map((key) => ({ key, label: key }));
    let html = '';
    if (!this.compact) {
      html += '<h3>Contrat</h3>';
      html += '<p class="contract-tab-kicker">'
        + escape(role.name || brickIdOf(this.template) || 'Bloc')
        + (role.version ? ' · v' + escape(role.version) : '')
        + '</p>';
      if (role.purpose) html += '<p class="contract-tab-purpose">' + escape(role.purpose) + '</p>';
      html += listHtml('Fait', role.does);
      html += listHtml('Ne fait pas', role.doesNot);
      html += listHtml('Contraintes', role.constraints);
      if (prod.title) {
        html += '<h4>Gabarit</h4><p>' + escape(prod.title)
          + (prod.description ? ' — ' + escape(prod.description) : '')
          + '</p>';
      }
      html += '<h4>Trous à poser</h4>';
    }
    if (!slots.length) {
      html += '<p class="contract-tab-muted">Aucun champ à poser.</p>';
    } else {
      html += '<div class="contract-tab-slots"></div>';
    }
    this.container.innerHTML = html;
    const host = this.container.querySelector('.contract-tab-slots');
    if (!host) return;
    slots.forEach((slot) => {
      const key = String((slot && (slot.key || slot)) || '').trim();
      if (!key) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'contract-tab-slot';
      btn.draggable = true;
      btn.textContent = (slot.label || key) + '  {{' + key + '}}';
      btn.onclick = () => {
        if (this.onFieldDrop) this.onFieldDrop(key);
      };
      btn.ondragstart = (e) => {
        e.dataTransfer.setData('text/plain', '{{' + key + '}}');
      };
      host.appendChild(btn);
    });
  }
}
