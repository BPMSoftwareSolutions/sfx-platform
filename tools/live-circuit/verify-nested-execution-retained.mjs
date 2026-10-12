// Acceptance against existing, attributed retained runs. The checked-out
// Explorer is served locally; a loopback-only GET gateway reads staging using
// the installed user's SFX session. No admission, write, or credential reaches
// the browser. This proves the candidate UI, not deployment of that candidate.
// node tools/live-circuit/verify-nested-execution-retained.mjs <origin> <root-run> <comparison-run> <output>
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { configuration } from '../sfx-api/sfx-api.mjs';
import { apiRecord } from '../../live-circuit/circuit/observe-panel.js';
import { newRun, applyRecord, capturedTimestamp, replayTimeline } from '../../live-circuit/circuit/deck-trace.js';
import { executionGraph, scopeExecution, nestedInvocations } from '../../live-circuit/circuit/nested-execution.js';

const [origin, rootId, comparisonId, output] = process.argv.slice(2);
assert(origin && rootId && comparisonId && output, 'Supply origin, root run, standalone comparison run and output directory');
const config = configuration({ endpoint: origin, auth: 'user' });
const directory = path.resolve(output); await mkdir(directory, { recursive: true });
const read = async route => {
  const response = await fetch(config.endpoint + route, { redirect: 'error', signal: AbortSignal.timeout(45000),
    headers: { authorization: `Bearer ${config.token}`, cookie: `__Host-sfx-session=${config.token}` } });
  return { status: response.status, type: response.headers.get('content-type'), body: await response.text() };
};
const json = async route => { const response = await read(route); assert.equal(response.status, 200, `Retained read failed: ${route} (${response.status})`); return JSON.parse(response.body); };
const rootState = await json(`/v1/runs/${rootId}`), comparison = await json(`/v1/runs/${comparisonId}`);
assert.equal(rootState.state, 'completed'); assert.equal(comparison.state, 'completed');
const events = []; let cursor = 0;
for (;;) {
  const page = await json(`/v1/runs/${rootId}/events?after=${cursor}&limit=500`);
  assert(!page.gap, 'Retained run has an event gap'); events.push(...page.events);
  const next = page.nextCursor ?? page.events.at(-1)?.cursor ?? cursor;
  if (page.hasMore === false || (Number.isSafeInteger(page.latestCursor) && next >= page.latestCursor)) break;
  assert(next > cursor, 'Retained event cursor must advance'); cursor = next;
}
let run; const records = [], graphReads = new Map();
for (const event of events) {
  let graph;
  if (event.kind === 'graph.captured') {
    const query = event.payload?.rootExecutionId ? '?rootExecutionId=' + encodeURIComponent(event.payload.rootExecutionId) : '';
    graph = await json(`/v1/runs/${rootId}/graph${query}`); graphReads.set(event.payload?.rootExecutionId, graph);
  }
  const record = apiRecord(event, graph); if (!record) continue;
  records.push(record);
  if (record.kind === 'run-start') run = newRun(record); else { assert(run); applyRecord(run, record); }
}
const rootCapability = 'request-capability-from-objective-v3', childCapability = 'resolve-equity-market-price-evidence';
const parentGraph = executionGraph(run, rootCapability);
const invocation = nestedInvocations(run, parentGraph?.rootExecutionId).find(item => item.capabilityId === childCapability);
if (!invocation) console.error(JSON.stringify({ events: events.length, ended: run?.ended, ambiguous: run?.ambiguous,
  graph: parentGraph && { id: parentGraph.graphId, root: parentGraph.rootExecutionId },
  graphs: [...graphReads.values()].map(graph => ({ keys: Object.keys(graph), id: graph.graphId, root: graph.rootExecutionId })),
  nested: events.filter(event => event.payload?.observationType === 'nested-capability-invocation.v1').map(event => event.payload) }));
assert(invocation, 'The root run must itself admit the equity capability');
const scene = await json(`/api/circuit/v1/scenario?${new URLSearchParams({ capabilityId: rootCapability, namespaceId: 'sidefx:capabilities' })}`);
const child = await json(`/api/circuit/v1/scenario?${new URLSearchParams({ capabilityId: childCapability, namespaceId: invocation.namespaceId, scenarioId: invocation.scenarioId })}`);
const rootTimeline = replayTimeline({ ...scene, linear: true, slides: scene.slides.filter(s => s.blueprint?.role !== 'scenario-blueprint') }, scopeExecution(run, parentGraph));
const childRun = scopeExecution(run, executionGraph(run, childCapability, invocation.rootExecutionId));
assert(childRun.cells.size > 0 && childRun.edges.size > 0, 'Child cell and edge testimony must both be retained');
assert.equal(scopeExecution(run, parentGraph).edges.size + childRun.edges.size, run.edges.size, 'Every edge in this example belongs to exactly one of its two circuits');
const childTimeline = replayTimeline({ ...child, linear: true, slides: child.slides.filter(s => s.blueprint?.role !== 'scenario-blueprint') }, childRun);
assert(childTimeline.start + childTimeline.duration < rootTimeline.start + rootTimeline.duration, 'Child must return before the root completes');
await Promise.all([writeFile(path.join(directory, 'capture.sse'), records.map(record => 'data: ' + JSON.stringify(record) + '\n\n').join('')),
  writeFile(path.join(directory, 'scene.json'), JSON.stringify(scene)), writeFile(path.join(directory, 'child-scene.json'), JSON.stringify(child))]);

const circuit = fileURLToPath(new URL('../../live-circuit/circuit/', import.meta.url));
const requests = [], failures = [], cached = new Map();
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') { failures.push(`Write rejected: ${req.method} ${url.pathname}`); res.writeHead(405).end(); return; }
    if (url.pathname === '/events') { res.writeHead(200, { 'content-type': 'text/event-stream' }).end(); return; }
    if (url.pathname.startsWith('/circuit/')) {
      const file = url.pathname === '/circuit/explorer' ? 'explorer.html' : url.pathname.slice('/circuit/'.length);
      const absolute = path.resolve(circuit, file);
      assert(absolute.startsWith(circuit));
      const body = await readFile(absolute);
      const type = file.endsWith('.css') ? 'text/css' : /\.(mjs|js)$/.test(file) ? 'text/javascript' : file.endsWith('.png') ? 'image/png' : 'text/html';
      res.writeHead(200, { 'content-type': type }).end(body); return;
    }
    if (!url.pathname.startsWith('/api/circuit/v1/') && !['/health', '/healthz'].includes(url.pathname)) { res.writeHead(404).end(); return; }
    const route = (url.pathname.startsWith('/api/circuit/v1/runs/') ? url.pathname.replace('/api/circuit/v1/runs/', '/v1/runs/') : url.pathname) + url.search;
    if (/\/v1\/runs\//.test(route)) assert([rootId, comparisonId].some(id => route.startsWith(`/v1/runs/${id}`)));
    requests.push(route);
    if (!cached.has(route)) cached.set(route, read(route));
    const response = await cached.get(route);
    res.writeHead(response.status, { 'content-type': response.type ?? 'application/json' }).end(response.body);
  } catch (error) { failures.push(error.message); res.writeHead(502).end('Retained read unavailable'); }
});
server.listen(0, '127.0.0.1'); await once(server, 'listening');
const local = `http://127.0.0.1:${server.address().port}`;
const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
let browser, page;
const errors = [];
try {
  browser = await chromium.launch({ executablePath: process.env.SFX_BROWSER_EXECUTABLE, headless: true });
  page = await browser.newPage({ viewport: { width: 1920, height: 2200 }, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`${local}/circuit/explorer?${new URLSearchParams({ capability: rootCapability, namespace: 'sidefx:capabilities', run: rootId })}`);
  const panel = page.locator('#nested-execution');
  await page.waitForFunction(() => document.querySelector('#nested-execution')?.dataset.state === 'variant', null, { timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('#meta')?.textContent.trim() &&
    document.querySelector('#requested-capabilities [data-state="completed"]'), null, { timeout: 60000 });
  assert.equal(await page.locator('#view-linear').getAttribute('aria-pressed'), 'true', 'Linear is the default without a view URL parameter');
  assert.equal(await page.locator('#nested-combined').getAttribute('aria-pressed'), 'true', 'Combined is the default without a layout URL parameter');
  assert(!await panel.locator(':scope > .nested-heading').isVisible());
  assert.equal(await panel.getAttribute('data-child-root'), invocation.rootExecutionId);
  assert.equal(await panel.getAttribute('data-variant'), 'EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED');
  assert.match(await panel.locator('.nested-receipts').innerText(), new RegExp(`${childRun.cells.size} cell / ${childRun.edges.size} edge`));
  assert(await page.locator('#circuit-frame').isVisible()); assert(await panel.locator('.deck-image').isVisible());
  assert.match(await panel.locator('.deck-image').getAttribute('alt'), /linear/);
  await page.locator('#expand').click();
  await page.screenshot({ path: path.join(directory, 'root-and-nested-linear.png'), fullPage: true });
  await page.locator('.circuit-scene').screenshot({ path: path.join(directory, 'nested-circuits-detail.png') });
  assert(Number(await panel.locator('.nested-viewer').getAttribute('data-content-top')) > 0, 'Combined crops the redundant child title');
  await page.getByRole('button', { name: 'Separate', exact: true }).click();
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#nested-execution')?.dataset.state === 'variant', null, { timeout: 60000 });
  assert.equal(await page.locator('#nested-separate').getAttribute('aria-pressed'), 'true', 'Explicit Separate URL survives reload');
  assert(await panel.locator(':scope > .nested-heading').isVisible());
  await page.locator('#replay').click(); await page.locator('#pause').click();
  const seek = async absolute => {
    await page.locator('#replay-seek').fill(String(Math.round(absolute - rootTimeline.start)));
  };
  await seek(capturedTimestamp(invocation.observedAt) - 100);
  await page.waitForFunction(() => document.querySelector('#nested-execution')?.dataset.childRoot === '');
  await seek(childTimeline.start + childTimeline.duration + 300);
  await page.waitForFunction(() => document.querySelector('#nested-execution')?.dataset.state === 'variant');
  assert.match(await panel.locator('.nested-parent').innerText(), /in progress/, 'Root still runs after the nested equity result');
  await page.screenshot({ path: path.join(directory, 'child-returned-parent-running.png'), fullPage: true });
  await page.locator('#live').click();
  await panel.getByRole('button', { name: 'Focus child', exact: true }).click();
  assert(!await page.locator('#circuit-frame').isVisible());
  await panel.getByRole('button', { name: 'Show both circuits', exact: true }).click();
  assert(await page.locator('#circuit-frame').isVisible());
  assert(!requests.some(route => route.includes(comparisonId)), 'Nested panel never borrows the standalone run');
  await page.goto(`${local}/circuit/explorer?${new URLSearchParams({ capability: childCapability, namespace: 'sidefx:capabilities', run: comparisonId })}`);
  await page.waitForFunction(id => document.querySelector('#run')?.textContent.includes(`Run ended · exit 0 · ${id}`), comparisonId);
  assert.equal(await page.locator('#viewer').getAttribute('data-terminal'), 'variant');
  await page.screenshot({ path: path.join(directory, 'standalone-equity-comparison.png'), fullPage: true });
  assert.deepEqual(errors, []); assert.deepEqual(failures, []);
  const receipt = { checkedAt: new Date().toISOString(), candidate: 'local checked-out Explorer; staging read services', deployed: false,
    origin, rootRunId: rootId, comparisonRunId: comparisonId, invocation, rootCapture: { cells: scopeExecution(run, parentGraph).cells.size, edges: scopeExecution(run, parentGraph).edges.size },
    childCapture: { cells: childRun.cells.size, edges: childRun.edges.size }, rootTimeline: { start: rootTimeline.start, duration: rootTimeline.duration },
    childTimeline: { start: childTimeline.start, duration: childTimeline.duration },
    checks: ['actual retained root admits equity child', 'linear default', 'combined default', 'compact child boundary', 'separate reload', 'both canonical circuits visible', 'own child identity and receipts',
      'rewind hides child', 'child returns while root continues', 'focus and restore', 'standalone comparison renders', 'no standalone evidence borrowed', 'read-only'], errors };
  await writeFile(path.join(directory, 'acceptance.json'), JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify(receipt));
} catch (error) {
  await page?.screenshot({ path: path.join(directory, 'failure.png'), fullPage: true }).catch(() => {});
  await writeFile(path.join(directory, 'failed.json'), JSON.stringify({ error: error.message, failures, errors, requests }, null, 2));
  throw error;
} finally { await browser?.close(); server.closeAllConnections(); server.close(); }
