/**
 * Chrome onglet / modal / page autour des champs atelier.
 * Les widgets viennent de fieldDisplay (même règles que l’app).
 */

const {
  escapeHtml,
  asList,
  fieldValue,
  formHtml
} = require('./fieldDisplay');
const { cssVars, normalizeTheme } = require('./siteTheme');

const SHELLS = new Set(['page', 'tab', 'modal']);

function normalizeShell(raw) {
  const s = String(raw || 'page').trim();
  return SHELLS.has(s) ? s : 'page';
}

function pageCss(c) {
  return `.atelier-page{${cssVars(c)};font-family:var(--viz-font,Inter,Segoe UI,system-ui,sans-serif);font-size:var(--viz-body,1rem);line-height:var(--viz-line,1.55);color:var(--viz-text);background:var(--viz-bg);min-height:100%;margin:0;}
.atelier-page *{box-sizing:border-box;}
.atelier-page header{padding:var(--viz-space,18px) 24px;background:var(--viz-primary);color:#fff;font-family:var(--viz-font-title,inherit);font-weight:800;}
.atelier-page main{padding:22px 24px 32px;max-width:var(--viz-maxw,640px);}
.atelier-page .lead{color:var(--viz-muted);margin:0 0 16px;}
.atelier-page .atelier-field{display:block;margin:0 0 12px;background:var(--viz-surface);border:1px solid var(--viz-border,#1f2937);border-radius:var(--viz-radius,12px);padding:12px 14px;}
.atelier-page .atelier-field span{display:block;font-size:.78rem;font-weight:700;margin-bottom:4px;}
.atelier-page .atelier-field small{display:block;color:var(--viz-muted);font-size:.72rem;margin-bottom:6px;}
.atelier-page .atelier-choice{display:flex;gap:8px;align-items:center;font-weight:400;margin:6px 0;}
.atelier-page input,.atelier-page textarea,.atelier-page select{width:100%;border:1px solid var(--viz-border,#334155);border-radius:var(--viz-radius-field,8px);padding:8px 10px;font:inherit;background:var(--viz-field-bg,#0f172a);color:var(--viz-text);}
.atelier-page input[type=color]{height:36px;padding:2px;width:72px;}
.atelier-page input[type=checkbox]{width:auto;}
.atelier-page .viz-cta,.atelier-page button[type=submit]{padding:var(--viz-btn-pad-y,10px) var(--viz-btn-pad-x,16px);border-radius:var(--viz-radius-btn,10px);background:var(--viz-primary);color:#fff;border:0;font-weight:700;}`;
}

function modalCss(c) {
  return `.atelier-modal{${cssVars(c)};font-family:var(--viz-font,Inter,Segoe UI,system-ui,sans-serif);color:var(--viz-text);background:transparent;margin:0;}
.atelier-modal *{box-sizing:border-box;}
.atelier-modal .atelier-modal-card{background:var(--viz-surface);border-radius:var(--viz-radius,16px);border:1px solid var(--viz-border,#1f2937);overflow:hidden;max-width:640px;margin:0 auto;box-shadow:var(--viz-shadow,none);}
.atelier-modal header{padding:16px 20px;background:var(--viz-primary);color:#fff;font-family:var(--viz-font-title,inherit);font-weight:800;}
.atelier-modal main{padding:18px 20px 24px;}
.atelier-modal .lead{color:var(--viz-muted);margin:0 0 14px;}
.atelier-modal .atelier-field{display:block;margin:0 0 12px;}
.atelier-modal .atelier-field span{display:block;font-size:.78rem;font-weight:700;margin-bottom:4px;}
.atelier-modal .atelier-field small{display:block;color:var(--viz-muted);font-size:.72rem;margin-bottom:6px;}
.atelier-modal .atelier-choice{display:flex;gap:8px;align-items:center;font-weight:400;margin:6px 0;}
.atelier-modal input,.atelier-modal textarea,.atelier-modal select{width:100%;border:1px solid var(--viz-border,#334155);border-radius:var(--viz-radius-field,8px);padding:8px 10px;font:inherit;background:var(--viz-field-bg,#0f172a);color:var(--viz-text);}
.atelier-modal input[type=color]{height:36px;padding:2px;width:72px;}
.atelier-modal input[type=checkbox]{width:auto;}`;
}

function tabCss(c) {
  return `.atelier-tab{${cssVars(c)};font-family:var(--viz-font,Inter,Segoe UI,system-ui,sans-serif);color:var(--viz-text);background:transparent;margin:0;}
.atelier-tab *{box-sizing:border-box;}
.atelier-tab .lead{color:var(--viz-muted);margin:0 0 14px;}
.atelier-tab .atelier-field{display:block;margin:0 0 12px;background:var(--viz-surface);border:1px solid var(--viz-border,#e2e8f0);border-radius:var(--viz-radius,12px);padding:12px 14px;}
.atelier-tab .atelier-field span{display:block;font-size:.78rem;font-weight:700;margin-bottom:4px;}
.atelier-tab .atelier-field small{display:block;color:var(--viz-muted);font-size:.72rem;margin-bottom:6px;}
.atelier-tab .atelier-choice{display:flex;gap:8px;align-items:center;font-weight:400;margin:6px 0;}
.atelier-tab input,.atelier-tab textarea,.atelier-tab select{width:100%;border:1px solid var(--viz-border,#cbd5e1);border-radius:var(--viz-radius-field,8px);padding:8px 10px;font:inherit;background:var(--viz-field-bg,#fff);color:var(--viz-text);}
.atelier-tab input[type=color]{height:36px;padding:2px;width:72px;}
.atelier-tab input[type=checkbox]{width:auto;}`;
}

function themeFrom(values, title) {
  const vals = values && typeof values === 'object' ? values : {};
  const t = normalizeTheme(vals);
  t.brand = escapeHtml(String(vals.brand || title || 'Atelier'));
  t.primary = escapeHtml(t.primary);
  t.secondary = escapeHtml(t.secondary);
  t.background = escapeHtml(t.background);
  t.surface = escapeHtml(t.surface);
  t.text = escapeHtml(t.text);
  t.muted = escapeHtml(t.muted);
  t.border = escapeHtml(t.border);
  t.fieldBg = escapeHtml(t.fieldBg);
  t.fontFamily = escapeHtml(t.fontFamily);
  t.headingFont = escapeHtml(t.headingFont);
  return t;
}

function renderAtelierPage({ title, instructions, fields, values, shell } = {}) {
  const kind = normalizeShell(shell);
  const list = Array.isArray(fields) ? fields : [];
  const vals = values && typeof values === 'object' ? values : {};
  const c = themeFrom(vals, title);
  const lead = escapeHtml(instructions || 'Renseignez les champs, puis validez.');
  const rows = formHtml(list, vals);
  const form = `<form class="atelier-form" data-atelier="1" data-shell="${kind}">
${rows}
    </form>`;

  if (kind === 'modal') {
    return `<article class="atelier-modal" data-shell="modal">
<style>
${modalCss(c)}
</style>
  <div class="atelier-modal-card">
    <header>${c.brand}</header>
    <main>
      <p class="lead">${lead}</p>
      ${form}
    </main>
  </div>
</article>`;
  }

  if (kind === 'tab') {
    return `<article class="atelier-tab" data-shell="tab">
<style>
${tabCss(c)}
</style>
  <p class="lead">${lead}</p>
  ${form}
</article>`;
  }

  return `<article class="atelier-page" data-shell="page">
<style>
${pageCss(c)}
</style>
  <header>${c.brand}</header>
  <main>
    <p class="lead">${lead}</p>
    ${form}
  </main>
</article>`;
}

module.exports = {
  renderAtelierPage,
  normalizeShell,
  asList,
  fieldValue
};
