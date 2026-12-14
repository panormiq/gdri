/**
 * CSS des pages app / CRUD : variables de charte (--viz-*).
 */

const { crudNavCss } = require('./crudAppNav');

const VIZ_APP_CSS = `
.agent-viz-layout,.viz-collection{font-family:var(--viz-font,Inter,Segoe UI,system-ui,sans-serif);font-size:var(--viz-body,1rem);line-height:var(--viz-line,1.55);color:var(--viz-text,#e2e8f0);}
.agent-viz-layout{background:var(--viz-bg,#0f172a);min-height:100%;margin:0;padding:0 0 28px;}
.agent-viz-layout *{box-sizing:border-box;}
.agent-viz-layout .viz-top{display:flex;align-items:center;gap:12px;padding:var(--viz-space,18px) 28px;background:var(--viz-primary,#7c3aed);color:#fff;}
.agent-viz-layout .viz-logo{height:36px;width:auto;max-width:140px;object-fit:contain;background:#fff;border-radius:8px;padding:4px;}
.agent-viz-layout .viz-brand{font-family:var(--viz-font-title,inherit);font-weight:800;letter-spacing:-.03em;font-size:1.1rem;}
.agent-viz-layout .viz-nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 28px;min-height:44px;background:var(--viz-surface,#111827);border-bottom:1px solid var(--viz-border,#1f2937);}
.agent-viz-layout .viz-body{display:block;padding:24px 28px 36px;min-height:120px;max-width:var(--viz-maxw,1080px);}
.agent-viz-layout .viz-foot{padding:18px 28px;min-height:44px;color:var(--viz-muted,#94a3b8);font-size:.8rem;border-top:1px solid var(--viz-border,#1f2937);}
.agent-viz-layout [data-hook]{padding:24px 28px 36px;max-width:var(--viz-maxw,1080px);}
.viz-collection{padding:20px 28px 32px;}
.viz-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px;}
.viz-card-hit{-webkit-appearance:none;appearance:none;display:flex;flex-direction:column;align-items:center;gap:8px;margin:0;padding:16px 12px;border:1px solid var(--viz-border,#1f2937);border-radius:var(--viz-radius,14px);background:var(--viz-surface,#111827);color:var(--viz-text,#e2e8f0);cursor:pointer;text-align:center;font:inherit;box-shadow:var(--viz-shadow,none);width:auto;}
.viz-card-hit:hover{border-color:var(--viz-primary,#7c3aed);}
.viz-card-hit-new{border-color:var(--viz-primary,#7c3aed);box-shadow:0 0 0 1px var(--viz-primary,#7c3aed);}
.viz-card-logo{width:56px;height:56px;object-fit:cover;border-radius:12px;background:#fff;}
.viz-card-mark{width:56px;height:56px;border-radius:12px;background:var(--viz-primary,#7c3aed);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:1.4rem;}
.viz-card-title{font-weight:600;font-size:.9rem;word-break:break-word;}
.viz-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px;padding:0 2px;border-bottom:1px solid var(--viz-border,#1e293b);min-height:36px;}
.agent-viz-layout button.viz-tab,.viz-collection button.viz-tab,.agent-run-viz button.viz-tab{
  -webkit-appearance:none;appearance:none;display:inline-flex;align-items:center;
  box-sizing:border-box;width:auto;min-width:0;min-height:36px;margin:0;padding:8px 14px;
  border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--viz-muted,#94a3b8);
  font-family:var(--viz-font,Inter,Segoe UI,system-ui,sans-serif);font-size:.9rem;font-weight:600;line-height:1.2;
  box-shadow:none;text-shadow:none;cursor:pointer;
}
.agent-viz-layout button.viz-tab.is-active,.viz-collection button.viz-tab.is-active,.agent-run-viz button.viz-tab.is-active{color:var(--viz-secondary,#a78bfa);border-bottom-color:var(--viz-primary,#7c3aed);background:transparent;}
.agent-viz-layout button.viz-tab.viz-tab-new,.viz-collection button.viz-tab.viz-tab-new,.agent-run-viz button.viz-tab.viz-tab-new{color:var(--viz-secondary,#c4b5fd);}
.viz-tab-panel{padding:8px 2px 0;}
.viz-crud-bar{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px;align-items:center;}
.viz-crud-bar--form{margin:18px 0 0;padding-top:16px;border-top:1px solid var(--viz-border,#1e293b);justify-content:space-between;flex-wrap:nowrap;}
.viz-crud-start,.viz-crud-end{display:flex;gap:8px;align-items:center;flex-wrap:wrap;}
.viz-form-flash:empty{display:none;}
.agent-viz-layout button.viz-btn,.viz-collection button.viz-btn{
  -webkit-appearance:none;appearance:none;display:inline-flex;align-items:center;justify-content:center;
  box-sizing:border-box;width:auto;min-width:88px;min-height:40px;margin:0;padding:var(--viz-btn-pad-y,0) var(--viz-btn-pad-x,16px);
  border:1px solid transparent;border-radius:var(--viz-radius-btn,10px);background:var(--viz-primary,#7c3aed);color:#fff;
  font-family:var(--viz-font,Inter,Segoe UI,system-ui,sans-serif);font-size:.875rem;font-weight:650;line-height:1;
  letter-spacing:.01em;box-shadow:none;text-shadow:none;cursor:pointer;
}
.agent-viz-layout button.viz-btn-ghost,.viz-collection button.viz-btn-ghost{
  background:var(--viz-surface,#1e293b);color:var(--viz-text,#e2e8f0);border-color:var(--viz-border,#475569);
}
.agent-viz-layout button.viz-btn-danger,.viz-collection button.viz-btn-danger{
  background:var(--viz-danger,#b91c1c);color:#fff;border-color:var(--viz-danger,#b91c1c);
}
.agent-viz-layout button.viz-btn:hover{filter:brightness(1.08);}
.viz-btn:disabled,.viz-btn.is-busy{opacity:.55;cursor:wait;pointer-events:none;filter:none;}
.viz-crud-msg{margin:0 0 14px;padding:10px 12px;border-radius:8px;background:var(--viz-success,#14532d);color:#bbf7d0;font-size:.85rem;font-weight:600;}
.viz-crud-msg.is-err{background:var(--viz-danger,#7f1d1d);color:#fecaca;}
.viz-table-wrap{overflow:auto;}
.viz-table{width:100%;border-collapse:collapse;}
.viz-table th,.viz-table td{padding:10px 12px;border-bottom:1px solid var(--viz-border,#1f2937);text-align:left;font-size:.9rem;}
.viz-row-hit{cursor:pointer;}
.viz-row-hit:hover{background:var(--viz-surface,#111827);}
.viz-item{padding:4px 0 12px;}
.viz-item-title{margin:0 0 14px;font-family:var(--viz-font-title,inherit);font-size:var(--viz-h2,1.15rem);color:var(--viz-text,#f8fafc);}
.viz-empty{color:var(--viz-muted,#94a3b8);margin:0 0 12px;}
.viz-collection-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:0 0 18px;}
.viz-collection-head h2{margin:0;font-family:var(--viz-font-title,inherit);font-size:var(--viz-h2,1.05rem);}
.viz-form-sheet{max-width:640px;margin:0;background:var(--viz-surface,#111827);border:1px solid var(--viz-border,#293548);border-radius:var(--viz-radius,16px);padding:20px 22px 18px;box-shadow:var(--viz-shadow,0 16px 40px rgba(0,0,0,.28));}
.viz-form-kicker{margin:0 0 4px;font-size:.72rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--viz-secondary,#a78bfa);}
.viz-form-sheet .viz-item-title{margin:0 0 14px;font-size:1.22rem;font-weight:750;letter-spacing:-.02em;color:var(--viz-text,#f8fafc);}
.viz-form-sheet .viz-crud-bar{margin:18px 0 0;}
.viz-form-fields{display:flex;flex-direction:column;gap:0;}
.viz-item .atelier-field,.viz-item label.atelier-field,.viz-form-sheet .atelier-field{
  display:flex;flex-direction:column;gap:6px;margin:0 0 12px;padding:12px 14px;
  background:var(--viz-bg,#0b1220);border:1px solid var(--viz-border,#1e293b);border-radius:var(--viz-radius-field,12px);color:var(--viz-text,#e2e8f0);
}
.viz-item .atelier-field>span,.viz-form-sheet .atelier-field>span{
  display:block;font-size:.78rem;font-weight:700;color:var(--viz-text,#cbd5e1);letter-spacing:.02em;
}
.viz-item .atelier-field>small,.viz-form-sheet .atelier-field>small{color:var(--viz-muted,#94a3b8);font-size:.72rem;}
.viz-item input:not([type=checkbox]):not([type=radio]):not([type=color]),
.viz-item select,.viz-item textarea,
.viz-form-sheet input:not([type=checkbox]):not([type=radio]):not([type=color]),
.viz-form-sheet select,.viz-form-sheet textarea{
  width:100%;min-height:40px;padding:10px 12px;border-radius:var(--viz-radius-field,8px);border:1px solid var(--viz-border,#334155);
  background:var(--viz-field-bg,#020617);color:var(--viz-text,#e2e8f0);font:inherit;font-size:.95rem;appearance:none;
}
.viz-item textarea,.viz-form-sheet textarea{min-height:88px;resize:vertical;}
.viz-item input[type=color],.viz-form-sheet input[type=color]{width:48px;height:36px;padding:2px;border:1px solid var(--viz-border,#334155);border-radius:var(--viz-radius-field,8px);background:var(--viz-field-bg,#020617);}
.viz-field-thumb{width:48px;height:48px;object-fit:cover;border-radius:10px;background:#fff;border:1px solid var(--viz-border,#1e293b);}
.viz-field-control{display:flex;flex-direction:column;gap:8px;}
.viz-table-field{display:flex;flex-direction:column;gap:8px;}
.viz-table-rows{display:flex;flex-direction:column;gap:8px;}
.viz-table-row{display:flex;gap:8px;align-items:center;}
.viz-table-row input{flex:1;min-width:0;width:auto;}
.viz-table-remove{flex:none;width:40px;min-height:40px;border:1px solid var(--viz-border,#334155);border-radius:var(--viz-radius-field,8px);background:var(--viz-bg,#0b1220);color:var(--viz-danger,#fca5a5);cursor:pointer;font-size:1rem;line-height:1;}
.viz-table-add{align-self:flex-start;}
`;

function wrapVizApp(inner) {
  return `<article class="agent-viz-layout" data-viz-app="1" data-viz-page="accueil"><style>${VIZ_APP_CSS}${crudNavCss()}</style>${inner}</article>`;
}

module.exports = {
  VIZ_APP_CSS,
  wrapVizApp
};
