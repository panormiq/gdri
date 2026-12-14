/**
 * FICHIER : modules/gderpi/backend/services/pdf/htmlToPdfBuffer.js
 * RÔLE : Convertit un document HTML en buffer PDF (A4).
 *
 * ENTRÉES : html string, options { format, margin }
 * SORTIES : Buffer PDF
 *
 * DÉPEND DE : resolvePuppeteer.js
 * NE PAS : chargement devis, templates métier
 *
 * APPELÉ PAR : generateDevisPdf.js
 */

const resolvePuppeteer = require('./resolvePuppeteer');
const fs = require('fs');

function resolveChromeExecutable() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    process.platform === 'win32' && 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    process.platform === 'win32' && 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.platform === 'win32' && process.env.LOCALAPPDATA &&
      process.env.LOCALAPPDATA + '\\Google\\Chrome\\Application\\chrome.exe',
    process.platform === 'win32' && 'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    process.platform === 'linux' && '/usr/bin/google-chrome',
    process.platform === 'linux' && '/usr/bin/chromium',
    process.platform === 'linux' && '/usr/bin/chromium-browser'
  ].filter(Boolean);

  return candidates.find((candidate) => fs.existsSync(candidate)) || '';
}

async function htmlToPdfBuffer(html, options) {
  const opts = options && typeof options === 'object' ? options : {};
  const puppeteer = resolvePuppeteer();
  const executablePath = resolveChromeExecutable();
  const browser = await puppeteer.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });

  try {
    const page = await browser.newPage();
    await page.setContent(String(html || ''), {
      waitUntil: 'networkidle0',
      timeout: 60000
    });
    return await page.pdf({
      format: opts.format || 'A4',
      printBackground: opts.printBackground !== false,
      preferCSSPageSize: true,
      margin: opts.margin || {
        top: '0',
        right: '0',
        bottom: '0',
        left: '0'
      }
    });
  } finally {
    await browser.close();
  }
}

module.exports = htmlToPdfBuffer;
