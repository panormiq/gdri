/**
 * Bandeau titre des e-mails document (compatibilité Outlook / mode sombre).
 */

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const HEADER_THEMES = {
  devis: { bg: '#1e3a5f', label: 'Devis' },
  commande_client: { bg: '#ea580c', label: 'Accusé de réception' },
  facture: { bg: '#1e40af', label: 'Facture' },
  avoir: { bg: '#b45309', label: 'Avoir' },
  commande_fournisseur: { bg: '#1e3a5f', label: 'Commande fournisseur' },
  commande_confirmation: { bg: '#16a34a', label: 'Confirmation commande' }
};

function renderDocumentEmailHead() {
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
</head>`;
}

function clientOrderNumber(doc) {
  const row = doc && typeof doc === 'object' ? doc : {};
  const value = String(row.documentClient || row.referenceClient || '').trim();
  const own = String(row.numero || row.commandeClientNumero || '').trim();
  if (!value || value === own) return '';
  return value;
}

function orderLines(numero, clientNumero, commandeNumero) {
  const own = String(numero || '').trim();
  const client = String(clientNumero || '').trim();
  const commande = String(commandeNumero || '').trim();
  const lines = [];
  if (commande && commande !== own) lines.push('Commande ' + commande);
  if (client && client !== own && client !== commande) lines.push('N° cmd client ' + client);
  return lines;
}

function renderDocumentEmailHeader({ type, numero, boutique, label, clientNumero, commandeNumero }) {
  const theme = HEADER_THEMES[type] || HEADER_THEMES.devis;
  const bg = theme.bg;
  const titleLabel = String(label || theme.label || '').trim();
  const extra = orderLines(numero, clientNumero, commandeNumero).map(function (line) {
    return `<div style="font-size:16px;font-weight:600;margin-top:8px;color:#ffffff;">${esc(line)}</div>`;
  }).join('');

  return `
        <tr>
          <td bgcolor="${bg}" style="padding:28px 32px;background-color:${bg};color:#ffffff;">
            <div style="font-size:13px;color:#e2e8f0;text-transform:uppercase;letter-spacing:.06em;">${esc(titleLabel)}</div>
            <div style="font-size:24px;font-weight:700;margin-top:6px;color:#ffffff;">${esc(numero)}</div>
            ${extra}
            ${boutique ? `<div style="font-size:14px;margin-top:8px;color:#e2e8f0;">${esc(boutique)}</div>` : ''}
          </td>
        </tr>`;
}

function stampClientOrder(html, clientNumero, commandeNumero) {
  const source = String(html || '');
  if (!source) return source;
  const extra = orderLines('', clientNumero, commandeNumero).filter(function (line) {
    return !source.includes(line);
  }).map(function (line) {
    return '<div style="font-size:16px;font-weight:600;margin-top:8px;color:#ffffff;">' + esc(line) + '</div>';
  }).join('');
  if (!extra) return source;
  const needle = '<div style="font-size:14px;margin-top:8px;color:#e2e8f0;">';
  if (source.includes(needle)) return source.replace(needle, extra + needle);
  const big = 'font-size:24px;font-weight:700;margin-top:6px;color:#ffffff;">';
  const at = source.indexOf(big);
  if (at < 0) return source;
  const close = source.indexOf('</div>', at);
  if (close < 0) return source;
  return source.slice(0, close + 6) + extra + source.slice(close + 6);
}

function renderDocumentEmailIntroRow(introHtml) {
  return `<tr><td bgcolor="#ffffff" style="padding:28px 32px 8px;font-size:15px;line-height:1.6;background-color:#ffffff;color:#334155;">${introHtml}</td></tr>`;
}

function renderDocumentEmailMetaRow(label, value) {
  if (!String(value || '').trim()) return '';
  return `<tr><td bgcolor="#ffffff" style="padding:8px 32px 0;font-size:14px;background-color:#ffffff;color:#64748b;"><strong style="color:#334155;">${esc(label)} :</strong> ${esc(value)}</td></tr>`;
}

function renderDocumentEmailFooterRow(text = 'Ce message a été envoyé automatiquement.') {
  return `<tr><td bgcolor="#ffffff" style="padding:16px 32px 32px;font-size:12px;background-color:#ffffff;color:#94a3b8;">${esc(text)}</td></tr>`;
}

module.exports = {
  renderDocumentEmailHead,
  renderDocumentEmailHeader,
  renderDocumentEmailIntroRow,
  renderDocumentEmailMetaRow,
  renderDocumentEmailFooterRow,
  clientOrderNumber,
  stampClientOrder
};
