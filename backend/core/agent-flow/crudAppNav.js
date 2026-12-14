/**
 * Projet CRUD : pages + Sauver / Supprimer dans une barre à droite.
 */

const CRUD_PAGES = [
  { id: 'accueil', label: 'Accueil' },
  { id: 'focus', label: 'Fiche' },
  { id: 'creer', label: 'Créer' }
];

function crudNavCss() {
  return `
.viz-app-body{display:flex;align-items:stretch;min-height:calc(100% - 72px);}
.viz-app-main{flex:1;min-width:0;}
.viz-app-nav{width:188px;flex:none;padding:16px 12px 28px;border-left:1px solid var(--viz-border,#1e293b);background:var(--viz-bg,#0b1220);display:flex;flex-direction:column;gap:6px;}
.viz-app-nav-kicker{margin:8px 8px 8px;font-size:.68rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--viz-muted,#64748b);}
.viz-app-nav-kicker:first-child{margin-top:0;}
.agent-viz-layout button.viz-app-nav-btn,.agent-run-viz button.viz-app-nav-btn{
  -webkit-appearance:none;appearance:none;display:flex;align-items:center;
  width:100%;min-height:40px;margin:0;padding:8px 12px;border:1px solid transparent;border-radius:10px;
  background:transparent;color:var(--viz-text,#cbd5e1);font:650 .9rem var(--viz-font,Inter,Segoe UI,system-ui,sans-serif);text-align:left;cursor:pointer;
}
.agent-viz-layout button.viz-app-nav-btn:hover{background:var(--viz-surface,#111827);border-color:var(--viz-border,#334155);}
.agent-viz-layout button.viz-app-nav-btn.is-active,.agent-run-viz button.viz-app-nav-btn.is-active{
  background:var(--viz-primary,#7c3aed);color:#fff;border-color:var(--viz-primary,#7c3aed);
}
.agent-viz-layout button.viz-app-nav-btn-danger,.agent-run-viz button.viz-app-nav-btn-danger{color:var(--viz-danger,#fecaca);}
.agent-viz-layout button.viz-app-nav-btn-danger:hover,.agent-run-viz button.viz-app-nav-btn-danger:hover{
  background:var(--viz-danger,#7f1d1d);border-color:var(--viz-danger,#b91c1c);color:#fff;
}
.agent-viz-layout:not([data-viz-page="focus"]):not([data-viz-page="creer"]) .viz-app-nav [data-viz-crud],
.agent-viz-layout:not([data-viz-page="focus"]):not([data-viz-page="creer"]) .viz-app-nav-kicker-fiche{
  display:none;
}
.agent-viz-layout[data-viz-page="creer"] .viz-app-nav [data-viz-crud="save"],
.agent-viz-layout[data-viz-page="creer"] .viz-app-nav [data-viz-crud="delete"]{display:none;}
.agent-viz-layout[data-viz-page="focus"] .viz-app-nav [data-viz-crud="create"]{display:none;}
@media (max-width:720px){
  .viz-app-body{flex-direction:column;}
  .viz-app-nav{width:auto;border-left:0;border-top:1px solid var(--viz-border,#1e293b);flex-direction:row;flex-wrap:wrap;}
  .agent-viz-layout button.viz-app-nav-btn{width:auto;}
}`;
}

function crudActionHtml() {
  return ''
    + '<button type="button" class="viz-app-nav-btn" data-viz-crud="create" data-viz-hook="data" data-viz-then-page="focus" data-viz-then-view="focus">Enregistrer</button>'
    + '<button type="button" class="viz-app-nav-btn" data-viz-crud="save" data-viz-hook="data">Sauver</button>'
    + '<button type="button" class="viz-app-nav-btn viz-app-nav-btn-danger" data-viz-crud="delete" data-viz-hook="data">Supprimer</button>';
}

function crudNavHtml(active) {
  const current = String(active || 'accueil');
  const btns = CRUD_PAGES.map((p) => {
    const on = p.id === current ? ' is-active' : '';
    const view = p.id === 'creer' ? 'create' : p.id === 'focus' ? 'focus' : 'list';
    return `<button type="button" class="viz-app-nav-btn${on}" data-viz-nav="page" data-viz-page="${p.id}" data-viz-view="${view}" data-viz-hook="data">${p.label}</button>`;
  }).join('');
  return `<nav class="viz-app-nav" aria-label="Pages du projet"><p class="viz-app-nav-kicker">Projet</p>${btns}<p class="viz-app-nav-kicker viz-app-nav-kicker-fiche">Formulaire</p>${crudActionHtml()}</nav>`;
}

function navActiveOf(html) {
  const s = String(html || '');
  const m = /is-active[^>]*data-viz-page="(accueil|focus|creer)"|data-viz-page="(accueil|focus|creer)"[^>]*is-active/.exec(s);
  return (m && (m[1] || m[2])) || 'accueil';
}

function ensureCrudNav(html) {
  const s = String(html || '');
  if (!s) return s;
  if (/class="viz-app-nav"|class='viz-app-nav'/.test(s)) {
    if (/data-viz-crud="save"/.test(s) && /data-viz-crud="delete"/.test(s) && /data-viz-crud="create"/.test(s)) return s;
    return s.replace(/<nav class="viz-app-nav"[^>]*>[\s\S]*?<\/nav>/i, crudNavHtml(navActiveOf(s)));
  }
  const nav = crudNavHtml('accueil');
  if (/viz-app-body/.test(s)) {
    return s.replace(/<\/div>\s*<\/article>/i, nav + '</div></article>');
  }
  if (/<\/header>/i.test(s) && /<\/article>/i.test(s)) {
    return s.replace(/<\/header>/i, '</header><div class="viz-app-body"><div class="viz-app-main">')
      .replace(/<\/article>/i, '</div>' + nav + '</div></article>');
  }
  if (/<\/article>/i.test(s)) return s.replace(/<\/article>/i, nav + '</article>');
  return s + nav;
}

module.exports = {
  CRUD_PAGES,
  crudNavCss,
  crudNavHtml,
  crudActionHtml,
  ensureCrudNav
};
