// Offline export. Chromium lays out the same vector sheets as the console. PDFCraft
// writes the final document and reopens it before anything is copied to the destination.
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { finishPdf } from '../src/pdfcraft.mjs';
import { fileURLToPath } from 'node:url';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
import { verifyExport } from '../../live-circuit/circuit/experience-export.js';

const [input, output] = process.argv.slice(2);
if (!input || !output) throw Error('Usage: node desktop/scripts/export-experience-pdf.mjs playback.json destination.pdf');
const doc = JSON.parse(await readFile(input, 'utf8'));
const check = await verifyExport(doc);
if (!check.reproduces || !check.digests || !check.recorded) throw Error('Use a playback export that verifies against this checkout.');
if (!check.tieOut.tiedOut) console.warn('The original playback records %d findings.', check.tieOut.findings.length);
const root = fileURLToPath(new URL('../../live-circuit/circuit/', import.meta.url));
const destination = resolve(output);
let bytes;
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
let title;
try {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const origin = 'http://localhost';
  // Never send a retained report, credentials or asset requests over the network.
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html',
      body: '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/circuit/site.css"><link rel="stylesheet" href="/circuit/experience.css"><body></body>' });
    const file = CIRCUIT_FILES.get(url.pathname);
    if (!file) return route.abort();
    return route.fulfill({ path: join(root, file[0]), contentType: file[1] });
  });
  await page.goto(origin);
  title = await page.evaluate(async doc => {
    const { mountSprite } = await import('/circuit/console-blocks.js');
    const { paper } = await import('/circuit/experience-print.js');
    mountSprite();
    const host = await paper(doc);
    return document.title = host.querySelector('header strong').textContent + ' ' + doc.run.short;
  }, doc);
  bytes = await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
} finally { await browser.close(); }
await writeFile(destination, await finishPdf(bytes, title), { flag: 'wx' });
console.log(destination);
