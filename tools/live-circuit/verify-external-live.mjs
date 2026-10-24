// Watch a selected circuit while an external acceptance command executes.
// No events, API responses, renderer, or timing are substituted. The command
// owns invocation and cleanup. A separately authenticated observer receives
// its credentials over stdin and never persists them.
// node verify-external-live.mjs <origin> <capability> <visible-variants,comma-separated> <evidence> <command> [...args]
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { visibleOutcomeIds } from './acceptance-scene.mjs';

const [origin, capability, variant, evidence, command, ...args] = process.argv.slice(2);
let input = ''; for await (const chunk of process.stdin) input += chunk;
const fixture = JSON.parse(input); input = '';
assert(origin && capability && variant && evidence && command, 'Supply origin, capability, variant, evidence and command');
const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
fs.mkdirSync(evidence, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.SFX_BROWSER_EXECUTABLE, headless: true });
let cookie;
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
  await page.goto(origin + '/circuit/login');
  await page.locator('#identifier').fill(fixture.identifier);
  await page.locator('#password').fill(fixture.password);
  const login = page.waitForResponse(r => r.url() === origin + '/api/circuit/v1/session' && r.request().method() === 'POST', { timeout: 145000 });
  await page.locator('#submit').click(); assert.equal((await login).status(), 200);
  await page.waitForURL(url => url.pathname === '/circuit/explorer');
  const session = (await page.context().cookies()).find(c => c.name === '__Host-sfx-session'); assert(session);
  cookie = `${session.name}=${session.value}`;
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  const selection = new URLSearchParams({ capabilityId: capability, namespaceId: 'sidefx:capabilities', scenarioId: capability });
  const response = await fetch(origin + '/api/circuit/v1/scenario?' + selection, { headers: { cookie } });
  assert.equal(response.status, 200); const scene = await response.json();
  // These are outcomes of the displayed scenario. The command independently
  // requires the capability's final successful disposition after routing.
  const expectedOutcomeIds = visibleOutcomeIds(scene, variant.split(','));
  fs.writeFileSync(path.join(evidence, 'scene.json'), JSON.stringify(scene));
  await page.goto(origin + '/circuit/explorer?' + new URLSearchParams({ capability, namespace: scene.namespaceId, scenario: capability, page: 'scenario-1' }));
  await page.waitForSelector('.component-hit', { timeout: 90000 });
  await page.locator('#follow').check();
  await page.evaluate(async graph => {
    window.externalSamples = []; window.externalRecords = []; window.externalRuns = new Map(); window.externalRun = null;
    const source = window.externalSource = new EventSource('/events');
    source.onmessage = event => {
      const record = JSON.parse(event.data); window.externalRecords.push(record);
      if (!record.runId) return;
      if (record.kind === 'run-start') window.externalRuns.set(record.runId, { id: record.runId, open: true, graph: null });
      const run = window.externalRuns.get(record.runId);
      if (!run) return;
      if (record.kind === 'run-end') run.open = false;
      // A child capture belongs to this run without changing the circuit
      // selected by this observer. Keep later parent outcome frames attributed
      // to the selected graph after a nested invocation publishes its graph.
      if (record.payload?.graphId === graph) {
        run.graph = graph;
        window.externalRun = run;
      }
    };
    const sample = () => {
      window.externalSamples.push({ at: Date.now(), runId: window.externalRun?.id, open: window.externalRun?.open, graph: window.externalRun?.graph,
        mode: document.querySelector('#mode').textContent, page: document.querySelector('#slide').value,
        current: [...document.querySelectorAll('.component-hit[data-current=true]')].map(n => ({ id: n.dataset.nodeId, kind: n.dataset.kind })) });
      window.externalFrame = requestAnimationFrame(sample);
    };
    window.externalFrame = requestAnimationFrame(sample);
    await new Promise((resolve, reject) => { source.onopen = resolve; source.onerror = () => reject(new Error('External SSE failed')); });
  }, 'graph:' + capability);
  const child = spawn(command, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.pipe(process.stdout); child.stderr.pipe(process.stderr);
  const exitCode = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve); });
  const commandCompletedAt = Date.now();
  // The CLI response and the browser's SSE transport finish independently.
  // Keep sampling until the actual terminal receipt is painted; command exit
  // alone does not establish that the viewer has consumed its final receipt.
  let terminalObserved = false;
  if (exitCode === 0) {
    try {
      await page.waitForFunction(({graph, expectedOutcomeIds}) =>
        window.externalRun?.open === false &&
        window.externalSamples.some(s => s.runId === window.externalRun.id && s.graph === graph && s.current.some(n => n.kind === 'variant' && expectedOutcomeIds.includes(n.id))),
        {graph:'graph:' + capability, expectedOutcomeIds}, {timeout:90000});
      terminalObserved = true;
    } catch {} // Preserve the captured receipts and frames before refusing.
  }
  const { samples, records, runId } = await page.evaluate(() => {
    cancelAnimationFrame(window.externalFrame); window.externalSource.close();
    return { samples: window.externalSamples, records: window.externalRecords, runId: window.externalRun?.id };
  });
  fs.writeFileSync(path.join(evidence, 'frames.json'), JSON.stringify(samples));
  fs.writeFileSync(path.join(evidence, 'capture.sse'), records.map(r => 'data: ' + JSON.stringify(r) + '\n\n').join(''));
  await page.screenshot({ path: path.join(evidence, 'external.png'), fullPage: true });
  const selected = samples.filter(s => s.runId === runId && s.graph === 'graph:' + capability);
  const live = selected.filter(s => s.open);
  const providers = [...new Set(live.flatMap(s => s.current.filter(n => n.kind === 'provider').map(n => n.id)))];
  const declared = [...new Set(scene.nodes.filter(n => n.kind === 'provider').map(n => n.id))];
  const outcomes = [...new Set(selected.flatMap(s => s.current.filter(n => n.kind === 'variant').map(n => n.id)))];
  const receipt = { checkedAt: new Date().toISOString(), origin, capability, runId, exitCode, errors,
    frames: samples.length, liveFrames: live.length, providers, declaredProviders: declared,
    pages: [...new Set(live.map(s => s.page))], outcomes, expectedOutcomeIds, terminalObserved, commandCompletedAt,
    outcomePaintedAt: selected.find(s => s.current.some(n => n.kind === 'variant' && expectedOutcomeIds.includes(n.id)))?.at ?? null,
    replayUsed: samples.some(s => s.mode.includes('REPLAY')) };
  fs.writeFileSync(path.join(evidence, 'receipt.json'), JSON.stringify(receipt, null, 2));
  assert.equal(exitCode, 0); assert.equal(errors.length, 0); assert(!receipt.replayUsed);
  assert(providers.length, 'Provider must be painted current while external run is open');
  assert(terminalObserved, 'Browser must receive run-end and paint the exact outcome within 90 seconds');
  assert(outcomes.some(id => expectedOutcomeIds.includes(id)), 'Expected exact scenario outcome must be painted');
  console.log(JSON.stringify(receipt));
} finally {
  if (cookie) await fetch(origin + '/api/circuit/v1/session/logout', { method: 'POST', headers: { cookie, origin, 'content-type': 'application/json' }, body: '{}' }).catch(() => {});
  await browser.close();
}
