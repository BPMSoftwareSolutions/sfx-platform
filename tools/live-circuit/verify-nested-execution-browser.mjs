// Browser integration over verification fixtures, never a live SDA invocation.
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { startFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';
import { nestedFixture } from '../../live-circuit/circuit/nested-execution-fixture.mjs';
import { verifyDefaultSceneView } from './acceptance-scene.mjs';
import { readRegion } from '../../live-circuit/circuit/region-host.mjs';

assert(process.env.SFX_BROWSER_TEST_MODULE, 'SFX_BROWSER_TEST_MODULE_REQUIRED');
const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
const middleRegion = await readRegion({ regionId: 'middle' });
assert.equal(middleRegion.disposition, 'AUTHORED', 'Pinned middle region must be readable');
const fixture = await nestedFixture({ deep: true }), observer = await startFixtureObserver();
const browser = await chromium.launch({ headless: true, executablePath: process.env.SFX_BROWSER_EXECUTABLE })
  .catch(error => { observer.stop(); throw error; });
const output = path.resolve(process.argv[2] ?? 'artifacts/nested-execution-verification');
await mkdir(output, { recursive: true });
const errors = [], mutations = [], reads = [];
let page;
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (request.method() !== 'GET') mutations.push(`${request.method()} ${request.url()}`); });
  const html = (await readFile(new URL('../../live-circuit/circuit/explorer.html', import.meta.url), 'utf8'))
    .replace('<script type="module" src="/circuit/explorer.js"></script>', '')
    .replace('</head>', '<style>.workspace{display:block}#region-middle{max-width:1400px;margin:0 auto;padding:20px}#context,#tree,.splitter{display:none}</style></head>');
  await page.route('**/nested-fixture', route => route.fulfill({ contentType: 'text/html', body: html }));
  let failRead = false;
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/circuit/v1/region') return route.fulfill({ json: middleRegion });
    if (url.pathname === '/api/circuit/v1/session') return route.fulfill({ json: { authenticated: false } });
    if (url.pathname === '/api/circuit/v1/scenario') {
      const capability = url.searchParams.get('capabilityId'); reads.push(capability);
      if (capability === fixture.parent.capabilityId) return route.fulfill({ json: fixture.parent });
      return route.fulfill({ status: failRead ? 503 : 200, json: failRead ? { error: 'Fixture read unavailable' } : fixture.child });
    }
    return route.fulfill({ status: 404, json: { error: 'Fixture endpoint not supplied' } });
  });
  await page.goto(`${observer.base}/nested-fixture`);
  await page.evaluate(async data => {
    const { middleSlots, rightSidebarSlots } = await import('/circuit/explorer-shell.js');
    const { createCircuitRuntime } = await import('/circuit/circuit-runtime.js');
    const trace = await import('/circuit/deck-trace.js');
    const fixture = window.fixture = data;
    const { createRegionRuntime } = await import('/circuit/region-runtime.js');
    const region = await createRegionRuntime({ root: document.getElementById('region-middle'), regionId: 'middle', slots: middleSlots() });
    if (!region.ok) throw new Error(region.code);
    document.getElementById('context').replaceChildren(...Object.values(rightSidebarSlots()).flatMap(slot => slot()));
    const runtime = window.runtime = createCircuitRuntime({ selection: () => ({ capabilityId: fixture.parent.capabilityId, namespaceId: fixture.parent.namespaceId }),
      location: () => {}, component: () => {}, scenario: () => {}, loadRoot: async () => {} });
    runtime.state.apiOwned = true; runtime.state.apiId = fixture.start.runId;
    window.resetFixture = async () => {
      fixture.cursor = 0;
      await runtime.install(fixture.parent, { view: 'paged' });
      runtime.state.apiOwned = true; runtime.state.apiId = fixture.start.runId;
      runtime.state.apiRun = trace.newRun(fixture.start); runtime.render();
    };
    window.advance = at => {
      while (fixture.cursor < fixture.records.length) {
        const record = fixture.records[fixture.cursor], fact = record.payload ?? {};
        if (trace.capturedTimestamp(fact.completedAt ?? fact.observedAt ?? fact.at ?? record.receivedAt) > at) break;
        trace.applyRecord(runtime.state.apiRun, record); ++fixture.cursor;
      }
      runtime.render();
    };
    window.seek = at => {
      const playback = runtime.state.playback;
      playback.clock.pause();
      playback.clock.seek(at - playback.timeline.start, () => { playback.run = trace.newRun(playback.source.startRecord); playback.run.graph = playback.source.graph; });
      runtime.render();
    };
    await window.resetFixture();
  }, { parent: fixture.parent, start: fixture.start, records: fixture.records, children: fixture.children });
  const panel = page.locator('#nested-execution');
  const controls = panel.locator(':scope > .nested-controls');
  const ownReceipts = panel.locator(':scope > .nested-receipts');
  const combined = page.getByRole('button', { name: 'Combined', exact: true });
  const separate = page.getByRole('button', { name: 'Separate', exact: true });
  assert.equal(await combined.getAttribute('aria-pressed'), 'true', 'Combined is the default');
  await panel.getByText('Awaiting invocation', { exact: true }).waitFor();
  await page.evaluate(at => window.advance(at), fixture.children[0].returned + 2);
  await page.waitForFunction(() => document.querySelector('#nested-execution').dataset.state === 'variant');
  assert.match(await panel.locator(':scope > .nested-parent').innerText(), /in progress/, 'Child returns while root is still live');
  assert(await page.locator('#circuit-frame').isVisible());
  assert(await panel.locator(':scope > .nested-viewport .deck-image').isVisible(), 'The canonical child scene is actually rendered');
  const branch = panel.locator(':scope > .nested-execution');
  await branch.locator(':scope > .nested-viewport .deck-image').waitFor();
  assert.equal(await branch.getAttribute('data-child-root'), fixture.grandchild.rootExecutionId);
  assert.equal(await branch.getAttribute('data-parent-root'), fixture.children[0].rootExecutionId);
  assert.equal(await branch.getAttribute('data-mode'), 'live', 'Grandchild is rendered by live updates without replay');
  assert.equal(await branch.getAttribute('data-layout'), 'combined', 'Descendants share the parent layout');
  assert(!await controls.isVisible(), 'Combined hides duplicate child controls');
  assert(!await panel.locator(':scope > .nested-heading').isVisible(), 'Combined hides the child card header');
  const liveBefore = await page.evaluate(() => {
    window.liveBefore = window.runtime.state.apiRun;
    return { run: window.runtime.state.apiId, child: window.runtime.selection().child, receipts: document.querySelector('#nested-execution > .nested-receipts').textContent };
  });
  const readsBefore = reads.length;
  await page.screenshot({ path: path.join(output, 'combined-circuits.png'), fullPage: true });
  await separate.click();
  assert(await controls.isVisible(), 'Separate restores invocation controls');
  assert.equal(await branch.getAttribute('data-layout'), 'separate');
  assert.deepEqual(await page.evaluate(() => ({ run: window.runtime.state.apiId, child: window.runtime.selection().child,
    receipts: document.querySelector('#nested-execution > .nested-receipts').textContent })), liveBefore);
  assert(await page.evaluate(() => window.runtime.state.apiRun === window.liveBefore), 'Layout preserves the live run object');
  assert.equal(reads.length, readsBefore, 'Layout does not refetch a scene');
  await branch.locator(':scope > .nested-controls').getByRole('button', { name: 'Focus child', exact: true }).click();
  assert(!await panel.locator(':scope > .nested-viewport').isVisible());
  assert(await page.locator('#circuit-frame').isVisible(), 'Grandchild focus leaves the root circuit intact');
  await branch.locator(':scope > .nested-controls').getByRole('button', { name: 'Show both circuits', exact: true }).click();
  const firstCount = await ownReceipts.innerText();
  await controls.getByRole('button', { name: 'Focus child', exact: true }).click();
  assert(!await page.locator('#circuit-frame').isVisible());
  await combined.click();
  assert(await page.locator('#circuit-frame').isVisible(), 'Combined restores the parent after child focus');
  await separate.click();
  assert(await page.locator('#circuit-frame').isVisible());
  await page.evaluate(at => window.advance(at), fixture.children[1].admitted + 2);
  assert.equal(await panel.getAttribute('data-child-root'), fixture.children[0].rootExecutionId, 'New arrivals preserve the chosen child');
  await controls.getByLabel('Child invocation', { exact: true }).selectOption(fixture.children[1].rootExecutionId);
  await page.waitForFunction(() => document.querySelector('#nested-execution').dataset.state === 'running');
  assert(!/Child returned/.test(await ownReceipts.innerText()), 'Second child does not inherit first child outcome');
  assert(!await branch.isVisible(), 'First invocation descendants do not leak into its sibling');
  await page.evaluate(() => window.advance(Infinity));
  await page.waitForFunction(() => document.querySelector('#nested-execution').dataset.state === 'variant');
  await controls.getByLabel('Child invocation', { exact: true }).selectOption(fixture.children[0].rootExecutionId);
  assert.equal((await ownReceipts.innerText()).replace(/^Retained receipts/, 'Live receipts'), firstCount, 'Sibling receipts never inflate the first child counts');
  await panel.getByRole('link', { name: 'Open ui region header', exact: true }).first().click();
  await panel.getByRole('region', { name: 'Child component evidence' }).waitFor();
  await page.screenshot({ path: path.join(output, 'stacked-circuits.png'), fullPage: true });

  await page.locator('#replay').click();
  await page.evaluate(at => window.seek(at), fixture.children[0].admitted - 1);
  assert.equal(await panel.getAttribute('data-child-root'), '', 'Rewind hides future child identity');
  assert(!await panel.locator(':scope > .nested-viewport').isVisible());
  assert(!await branch.isVisible(), 'Rewind also hides descendant circuits');
  await page.evaluate(at => window.seek(at), fixture.children[0].returned + 2);
  await page.waitForFunction(() => document.querySelector('#nested-execution').dataset.state === 'variant');
  assert.equal(await panel.getAttribute('data-mode'), 'replay');
  assert.match(await panel.locator(':scope > .nested-parent').innerText(), /in progress/);
  const replayBefore = await page.evaluate(() => {
    window.replayBefore = window.runtime.state.playback;
    return { position: window.replayBefore.clock.position, child: window.runtime.selection().child };
  });
  await combined.click();
  assert(await page.locator('#circuit-frame').isVisible());
  assert(await panel.locator(':scope > .nested-viewport .deck-image').isVisible());
  await separate.click();
  assert(await page.evaluate(() => window.runtime.state.playback === window.replayBefore), 'Layout retains the same replay clock');
  assert.deepEqual(await page.evaluate(() => ({ position: window.runtime.state.playback.clock.position, child: window.runtime.selection().child })), replayBefore);
  await page.locator('#live').click();
  assert.equal(await panel.getAttribute('data-mode'), 'live');

  failRead = true;
  await combined.click();
  await page.evaluate(async at => { await window.resetFixture(); window.advance(at); }, fixture.children[0].returned + 2);
  await panel.getByText('Circuit unavailable', { exact: true }).waitFor();
  assert.equal(await panel.getAttribute('data-state'), 'unavailable', 'An unavailable child never retains the previous completed state');
  assert(!await panel.locator(':scope > .nested-viewport').isVisible());
  failRead = false;
  await panel.getByRole('button', { name: 'Retry child circuit read' }).click();
  await page.waitForFunction(() => document.querySelector('#nested-execution').dataset.state === 'variant');
  await page.setViewportSize({ width: 600, height: 950 });
  await page.screenshot({ path: path.join(output, 'narrow-layout.png'), fullPage: true });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'Narrow layout does not overflow the page');
  // A circuit re-read clears the parent deck while its run keeps streaming
  // nested admissions (the Observe button re-reads the scene before admission).
  await page.evaluate(at => { window.runtime.clear('Reading the circuit from the database…'); window.advance(at); }, fixture.children[1].admitted + 2);
  assert(!await panel.isVisible(), 'Without its parent deck the nested surface waits instead of throwing');
  await page.evaluate(() => window.runtime.install(window.fixture.parent, { view: 'paged' }));
  await panel.waitFor();
  await page.evaluate(async () => { await window.runtime.install({ ...window.fixture.parent, operationBindings: [] }); });
  assert(await panel.isVisible(), 'Actual nested admissions remain visible without a NodePlatform declaration');
  await page.evaluate(() => { window.runtime.state.apiRun = null; window.runtime.render(); });
  assert(!await panel.isVisible(), 'No declaration and no admission means no nested panel');
  assert(!await page.getByRole('group', { name: 'Nested circuit layout' }).isVisible(), 'No nested circuit means no layout toggle');
  // The live OV3 fixture now has only a paged projection. Qualify both supported
  // declarations and prove the acceptance check still rejects a wrong view.
  await page.evaluate(() => window.runtime.install(window.fixture.parent, { view: 'linear' }));
  assert.equal(await verifyDefaultSceneView(page, fixture.parent), 'paged');
  const linearScene = JSON.parse(await readFile(new URL('../../docs/ui-landing-acceptance/scene.json', import.meta.url), 'utf8'));
  await page.evaluate(scene => window.runtime.install(scene, { view: 'linear' }), linearScene);
  assert.equal(await verifyDefaultSceneView(page, linearScene), 'linear');
  await page.getByRole('button', { name: 'Paged', exact: true }).click();
  await assert.rejects(verifyDefaultSceneView(page, linearScene), /Default view/);
  // Session expiry clears the declared <main> before navigation commits.
  // Mutation delivery forces the pending-render ordering without a sleep.
  let expiryEvidence;
  await page.exposeFunction('recordExpiry', value => { expiryEvidence = value; });
  await page.route(url => url.pathname === '/circuit/login', async route => {
    await route.fulfill({ contentType: 'text/html', body: '<title>Signed out fixture</title>' });
  });
  await page.evaluate(() => {
    const main = document.querySelector('main.region-middle');
    if (!main) throw new Error('Declared middle region must own the protected canvas');
    const observer = new MutationObserver(() => {
      if (main.childNodes.length) return;
      observer.disconnect();
      // Force the render that an already queued receipt/frame would request.
      // Mutation delivery runs before the replacement document can commit.
      try { window.runtime.render(); }
      finally { void window.recordExpiry({ cleared: main.childNodes.length === 0,
        controlsRemoved: !document.getElementById('view-paged') }); }
    });
    observer.observe(main, { childList: true });
    void import('/circuit/session-guard.js');
  });
  await page.waitForURL(url => url.pathname === '/circuit/login', { timeout: 15000 });
  assert.deepEqual(expiryEvidence, { cleared: true, controlsRemoved: true }, 'Private canvas is cleared before redirect');
  assert.deepEqual(mutations, [], 'Inspection never admits another run or sends a write');
  assert.deepEqual(errors, [], 'No browser exceptions');
  assert(reads.includes(fixture.child.capabilityId));
  assert(reads.every(capability => [fixture.child.capabilityId, fixture.parent.capabilityId].includes(capability)));
  console.log(JSON.stringify({ checked: 'nested browser integration', stacked: true, repeatedInvocations: true, independentReturn: true,
    combinedDefault: true, layoutPreservesLiveAndReplay: true, declaredDefaultView: true, wrongViewRejected: true, sessionExpiryRetiresCanvas: true,
    focus: true, inspector: true, replay: true, descendants: true, providerIndependent: true, retry: true, narrowLayout: true, readOnly: true, output,
    fixture: 'synthetic composition; no staging acceptance claim' }));
} catch (error) {
  await page?.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }).catch(() => {});
  console.error(JSON.stringify({ browserErrors: errors, panel: await page?.evaluate(() => document.getElementById('nested-execution')?.innerText ?? '').catch(() => '') }));
  throw error;
} finally { await browser.close(); observer.stop(); }
