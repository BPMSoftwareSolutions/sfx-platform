// Drives the declared-page observe-result path in Chromium against a stub workspace.
// The shell's own page.html reads a probe declaration. Opening it admits nothing. A
// submitted form runs an observe action whose input carries the caller from the
// session source beside form values. The page follows the run on its event stream,
// reads its output once, then renders and gates sections on that output.
//
// usage: SFX_PLAYWRIGHT=<playwright-core dir> SFX_CHROMIUM=<chrome executable> \
//          node tools/live-circuit/verify-observe-results-browser.mjs        (exits 1 on a failure)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const circuit = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../live-circuit/circuit');
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.SFX_PLAYWRIGHT ?? 'playwright-core');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const SESSION = { authenticated: true, principalId: 'p-1', sessionId: 's-1', expiresAt: '2026-11-04T00:00:00Z', observeRequiresSession: true };
const caller = { principalId: { source: 'session', pointer: '/principalId' }, sessionId: { source: 'session', pointer: '/sessionId' } };
const PATH = '/circuit/observe-probe';
const declaration = {
  contractId: 'ui-page.v1', status: 'READ', path: PATH, pageId: 'ui-page-observe-probe', revision: 1, pageDigest: 'a'.repeat(64),
  sources: [{ sourceId: 'session', reader: 'session' }],
  sections: [
    { sectionId: 'search', component: { kind: 'form', version: 1 },
      props: { fields: [{ name: 'search', label: 'Search' }], submit: 'Search' },
      actions: [{ actionId: 'browse', kind: 'observe', subject: 'nerdery-browse-animal-collection', namespace: 'sidefx:capabilities', result: 'browse',
        input: { input: { caller, request: { search: { form: 'search', optional: true } } } } }],
      events: [{ on: 'submit', actionId: 'browse' }] },
    { sectionId: 'browse-outcome', component: { kind: 'stat', version: 1 }, props: { label: 'Animals listed' },
      when: { result: 'browse', pointer: '/status', equals: 'LISTED' },
      bindings: { value: { kind: 'read', reader: 'run', result: 'browse', pointer: '/total' } } },
    { sectionId: 'browse-outcome', component: { kind: 'notice', version: 1 }, props: { tone: 'error', title: 'Refused' },
      when: { result: 'browse', pointer: '/status', equals: 'REFUSED' } },
    { sectionId: 'browse-rows', component: { kind: 'table', version: 1 },
      props: { columns: [{ key: 'number', label: 'No.' }, { key: 'name', label: 'Animal' }, { key: 'state', label: 'State' }] },
      when: { result: 'browse' },
      bindings: { rows: { kind: 'read', reader: 'run', result: 'browse', pointer: '/items',
        map: { number: '/animal/collectionNumber', name: '/animal/commonName', state: { label: '/collectionState', state: { literal: 'planned' } } } } } },
    { sectionId: 'upload', component: { kind: 'form', version: 1 },
      props: { fields: [{ name: 'photo', label: 'Photo', kind: 'file', accept: 'image/*' }], submit: 'Upload' },
      actions: [{ actionId: 'upload', kind: 'observe', subject: 'nerdery-upload-encounter-photo', namespace: 'sidefx:capabilities', result: 'upload',
        input: { input: { caller, request: { fileName: { form: 'photo', as: 'file-name' }, mediaType: { form: 'photo', as: 'media-type' },
          contentBase64: { form: 'photo', as: 'base64' } } } } }],
      events: [{ on: 'submit', actionId: 'upload' }] },
    { sectionId: 'record', component: { kind: 'form', version: 1 }, when: { result: 'upload' },
      props: { fields: [{ name: 'photoRef', label: 'Photo reference' }], submit: 'Record' },
      bindings: { values: { kind: 'read', reader: 'run', result: 'upload', pointer: '/photo' } } },
    { sectionId: 'pick', component: { kind: 'form', version: 1 }, when: { result: 'browse' },
      bindings: { fields: { kind: 'read', reader: 'run', result: 'browse', pointer: '/items',
        map: { name: 'ids', kind: 'checkbox', id: '/definitionId', label: '/animal/commonName', value: '/definitionId', checked: { literal: false } } } },
      props: { submit: 'Save' },
      actions: [{ actionId: 'save', kind: 'observe', subject: 'nerdery-set-animal-team', namespace: 'sidefx:capabilities',
        input: { input: { caller, request: { expectedRevision: { source: 'run', result: 'browse', pointer: '/total' }, ids: { form: 'ids', as: 'list' } } } } }],
      events: [{ on: 'submit', actionId: 'save' }] }
  ]
};
const OUTPUTS = {
  'nerdery-browse-animal-collection': { contractId: 'nerdery-browse-animal-collection-result.v1', status: 'LISTED', total: 2, items: [
    { definitionId: 'animal-001', collectionState: 'UNCOLLECTED', animal: { commonName: 'Demo Heron', collectionNumber: 1 } },
    { definitionId: 'animal-002', collectionState: 'UNCOLLECTED', animal: { commonName: 'Demo Fox', collectionNumber: 2 } }] },
  'nerdery-upload-encounter-photo': { contractId: 'nerdery-upload-encounter-photo-result.v1', status: 'UPLOADED', photo: { photoRef: 'photo-xyz', byteLength: 4 } }
};

const admitted = [];
const runs = new Map();
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://local');
  const send = (status, body, type = 'application/json') => { res.writeHead(status, { 'content-type': type }); res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
  if (url.pathname === '/workspace/session') return send(200, SESSION);
  if (url.pathname === '/workspace/pages') return url.searchParams.get('path') === PATH ? send(200, { ...declaration, source: 'database' }) : send(404, { error: 'PAGE_NOT_FOUND' });
  if (url.pathname === '/workspace/runs' && req.method === 'POST') {
    let text = ''; for await (const chunk of req) text += chunk;
    const body = JSON.parse(text);
    const runId = `run-${admitted.length + 1}`;
    admitted.push(body); runs.set(runId, OUTPUTS[body.subject]);
    return send(202, { runId });
  }
  const run = /^\/workspace\/runs\/(run-\d+)(\/events\/stream|\/output)?$/.exec(url.pathname);
  if (run && runs.has(run[1])) {
    if (run[2] === '/events/stream') {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.write(`event: run.admitted\ndata: ${JSON.stringify({ eventId: `urn:sfx-api:run-event:${run[1]}:1`, cursor: 1, runId: run[1], kind: 'run.admitted' })}\n\n`);
      setTimeout(() => { res.end(`event: end\ndata: ${JSON.stringify({ runId: run[1] })}\n\n`); }, 150);
      return;
    }
    if (run[2] === '/output') return send(200, runs.get(run[1]));
    return send(200, { runId: run[1], state: 'completed' });
  }
  if (url.pathname === PATH) return send(200, await readFile(path.join(circuit, 'page.html')), TYPES['.html']);
  if (url.pathname.startsWith('/circuit/')) {
    const file = path.join(circuit, url.pathname.slice('/circuit/'.length));
    if (!file.startsWith(circuit)) return send(404, { error: 'NOT_FOUND' });
    try { return send(200, await readFile(file), TYPES[path.extname(file)] ?? 'application/octet-stream'); } catch { return send(404, { error: 'NOT_FOUND' }); }
  }
  return send(404, { error: 'NOT_FOUND' });
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

let failures = 0;
const check = (name, pass, detail = '') => { if (!pass) failures += 1; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` · ${detail}` : ''}`); };
const browser = await chromium.launch({ executablePath: process.env.SFX_CHROMIUM, headless: true });
const errors = [];
try {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin + PATH);
  await page.waitForSelector('#search form');
  check('opening-admits-nothing', admitted.length === 0);
  check('result-sections-start-hidden', await page.$eval('#browse-rows', node => node.hidden && node.style.display === 'none'));

  await page.fill('#search input[name=search]', 'Heron');
  await page.click('#search button[type=submit]');
  await page.waitForSelector('#browse-rows tbody tr', { timeout: 10000 });
  const input = admitted[0]?.input ?? {};
  check('caller-from-session', input.caller?.principalId === 'p-1' && input.caller?.sessionId === 's-1', JSON.stringify(input.caller));
  check('request-from-form', input.request?.search === 'Heron', JSON.stringify(input.request));
  check('admission-subject', admitted[0]?.subject === 'nerdery-browse-animal-collection' && admitted[0]?.namespace === 'sidefx:capabilities');
  const cells = await page.$$eval('#browse-rows tbody tr:first-child td', nodes => nodes.map(node => node.textContent.trim()));
  check('rows-mapped-from-output', cells.join('|') === '1|Demo Heron|UNCOLLECTED', cells.join('|'));
  check('row-chip-state', await page.$eval('#browse-rows tbody tr:first-child .status-chip', node => node.dataset.state === 'planned'));
  check('variant-gated-on-status', await page.$eval('#browse-outcome', node => !node.hidden && node.textContent.includes('Animals listed') && !node.textContent.includes('Refused')));
  const status = await page.$eval('#search .run-status', node => ({ text: node.textContent, state: node.dataset.state, href: node.querySelector('a')?.getAttribute('href') }));
  check('run-status-line', status.state === 'completed' && status.text.includes('LISTED') && status.text.includes('run run-1'), status.text);
  check('run-circuit-link', status.href === '/circuit/explorer?capability=nerdery-browse-animal-collection&namespace=sidefx%3Acapabilities&run=run-1', status.href);

  await page.setInputFiles('#upload input[type=file]', { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from([137, 80, 78, 71]) });
  await page.click('#upload button[type=submit]');
  await page.waitForSelector('#record input[name=photoRef]', { timeout: 10000 });
  const request = admitted[1]?.input?.request ?? {};
  check('file-read-as-base64', request.contentBase64 === 'iVBORw==' && request.fileName === 'photo.png' && request.mediaType === 'image/png', JSON.stringify(request));
  check('next-form-prefilled-from-result', await page.$eval('#record input[name=photoRef]', node => node.value) === 'photo-xyz');
  check('earlier-result-kept', (await page.$$('#browse-rows tbody tr')).length === 2);

  const boxes = await page.$$eval('#pick input[type=checkbox]', nodes => nodes.map(node => `${node.value}:${node.checked}`));
  check('fields-mapped-from-output', boxes.join(',') === 'animal-001:false,animal-002:false', boxes.join(','));
  await page.check('#pick input[value=animal-002]');
  await page.click('#pick button[type=submit]');
  await page.waitForFunction(() => document.querySelectorAll('.run-status').length >= 2);
  await new Promise(resolve => setTimeout(resolve, 300));
  const team = admitted[2]?.input?.request ?? {};
  check('list-from-checked-boxes-and-value-from-earlier-run', JSON.stringify(team) === '{"expectedRevision":2,"ids":["animal-002"]}', JSON.stringify(team));
  check('no-page-errors', errors.length === 0, errors.join(' | '));
} finally {
  await browser.close();
  server.close();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
