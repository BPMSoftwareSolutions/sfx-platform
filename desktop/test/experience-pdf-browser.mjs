// Exercise the browser download and a missing writer using retained API reads.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
import { RUNS, keptReads } from '../../live-circuit/circuit/experience-kept.mjs';
import { W, fill } from '../../live-circuit/circuit/experience-data.js';

const run = RUNS[0], read = await keptReads(run);
const root = new URL('../../live-circuit/circuit/', import.meta.url);
const origin = 'http://localhost';
const browser = await chromium.launch({ channel:process.env.CHROME_CHANNEL || 'chrome' });
try {
  const page = await browser.newPage({ serviceWorkers:'block' });
  let missing = true, prints = 0, downloads = 0;
  await page.exposeFunction('unexpectedPrint', () => { prints++; });
  await page.addInitScript(() => { window.print = window.unexpectedPrint; });
  page.on('download', () => { downloads++; });
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || route.request().method() !== 'GET') return route.abort();
    if (url.pathname.startsWith('/workspace/')) {
      try { return route.fulfill({ json:await read(url.pathname + url.search) }); }
      catch (e) {
        if (url.pathname.startsWith('/workspace/circuits/') && url.searchParams.has('namespaceId')) {
          const namespace = url.searchParams.get('namespaceId');
          url.searchParams.delete('namespaceId');
          const data = await read(url.pathname + url.search).catch(() => null);
          if (data?.namespaceId === namespace) return route.fulfill({ json:data });
        }
        return route.fulfill({ status:e.status || 404, json:e.body || {} });
      }
    }
    const file = CIRCUIT_FILES.get(url.pathname);
    if (!file || (missing && file[1] === 'application/wasm')) return route.fulfill({ status:404 });
    return route.fulfill({ contentType:file[1], body:await readFile(new URL(file[0],root)) });
  });
  await page.goto(new URL(fill(W.runPage,{run:run.id}),origin).href);
  const button = page.getByRole('link',{name:W.export.pdf,exact:true});
  await page.locator('#experience-body svg.cx-svg').waitFor();
  await button.click();
  await page.getByText(W.export.pdfFailed.split('{why}')[0],{exact:false}).first().waitFor();
  assert.equal(downloads,0);
  missing = false;
  const [download] = await Promise.all([page.waitForEvent('download',{timeout:120000}),button.click()]);
  assert.equal(download.suggestedFilename(),fill(W.export.pdfFile,{short:run.id.slice(0,8)}));
  const bytes = await readFile(await download.path());
  assert(bytes.includes('/Producer (PdfCraft)'));
  assert(bytes.includes('/Outlines'));
  assert(bytes.includes('/ToUnicode'));
  assert.equal(prints,0);
  assert.equal(downloads,1);
  console.log('PASS browser PDFCraft failure, retry and direct download');
} finally {
  await browser.close();
}
