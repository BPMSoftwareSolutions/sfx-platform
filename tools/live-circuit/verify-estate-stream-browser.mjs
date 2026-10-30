// Actual observer SSE and shared Estate UI; fixture producer and identity only.
// The database activity route is not configured, and any attempted read fails.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { startIdentityFixture } from '../../live-circuit/circuit/identity-fixture.mjs';
import { startFixtureObserver } from '../../live-circuit/circuit/fixture-observer.mjs';
import { observerRecord } from '../../live-circuit/circuit/observer-record.mjs';
import { watchEstateExecution } from './estate-live-acceptance.mjs';
import { nestedFixture } from '../../live-circuit/circuit/nested-execution-fixture.mjs';
import { routeDeclaredReads } from './declared-reads-fixture.mjs';
const desktop = process.argv.includes('--desktop');
const output = path.resolve(process.env.SFX_ESTATE_EVIDENCE_DIR ?? (desktop
  ? fileURLToPath(new URL('../../desktop/.test-output/estate-stream/', import.meta.url))
  : 'artifacts/estate-stream-browser'));
await fs.mkdir(output, { recursive: true });
const playwright = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE || fileURLToPath(new URL('../../desktop/node_modules/playwright/index.mjs', import.meta.url))).href);
const identity = await startIdentityFixture(), session = identity.issue();
identity.accounts.set('fixture-user', 'fixture-password');
const observer = await startFixtureObserver({ SFX_IDENTITY_ENDPOINT: identity.endpoint, SFX_LOCAL_DESKTOP_AUTH: '1', SDA_API_ENDPOINT: 'http://127.0.0.1:1', SDA_API_TOKEN: 'fixture-no-run-service' });
let browser, app, page, estate, storage = 'browser session cookie';
const requests = [], errors = [];
const publish = async records => {
  const response = await fetch(observer.base + '/events/batch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(records) });
  assert.equal(response.status, 202);
};
const runId = '11111111-1111-4111-8111-111111111111'; let cursor = 0;
const fixture = await nestedFixture();
const childGraph = structuredClone(fixture.run.graphs.get('fixture:child:1'));
childGraph.rootExecutionId = 'child'; childGraph.graphId = 'graph:nested-reader';
const cellReceipt = structuredClone(fixture.records.find(r => r.payload?.testimonyType === 'cell-execution-testimony.v1' && r.payload.rootExecutionId === 'fixture:child:1').payload);
cellReceipt.rootExecutionId = 'child';
function event(root, kind, extra = {}) {
  const id = ++cursor, now = new Date().toISOString();
  return observerRecord({ kind: kind === 'admission' && !extra.parentRootExecutionId ? 'execution-ingress-capture.v1' : 'execution-fact', cursor: id,
    eventId: `urn:sda-api:run-event:${runId}:${id}`, occurredAt: now, recordedAt: now, rootExecutionId: root,
    payload: { kind, rootExecutionId: root, ...extra } }, { runId }, { object: 'capability', operation: 'observe', subject: 'read-law-registry' });
}
try {
  if (desktop) {
    const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'sfx-estate-stream-'));
    const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_SESSION_HOME: path.join(profile, 'sessions'), SFX_API_CONFIG: path.join(profile, 'empty.json') };
    delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX; delete env.SFX_API_ENDPOINT;
    const desktopRoot = path.resolve(fileURLToPath(new URL('../../desktop/', import.meta.url)));
    app = await playwright._electron.launch({ args: [desktopRoot, '--endpoint=' + observer.base], env, chromiumSandbox: true, timeout: 60000 });
    page = await app.firstWindow();
    await routeDeclaredReads(page);
    storage = await app.evaluate(({ safeStorage }) => {
      if (process.platform === 'win32' || (safeStorage.isEncryptionAvailable() && safeStorage.getSelectedStorageBackend?.() !== 'basic_text')) return 'OS protected storage';
      // Headless Linux has no credential service. This isolated fixture keeps
      // its synthetic token only in process memory; disk holds opaque handles.
      // auth-desktop.mjs separately proves production refuses an unsafe store.
      const values = new Map(), { randomUUID } = process.getBuiltinModule('node:crypto');
      safeStorage.isEncryptionAvailable = () => true;
      safeStorage.getSelectedStorageBackend = () => 'test-memory';
      safeStorage.encryptString = value => { const key = randomUUID(); values.set(key, value); return Buffer.from(key); };
      safeStorage.decryptString = value => { const key = value.toString(); if (!values.has(key)) throw new Error('FIXTURE_SESSION_NOT_FOUND'); return values.get(key); };
      return 'test-only process memory; no persistence qualification';
    });
    await page.locator('#username').fill('fixture-user'); await page.locator('#password').fill('fixture-password');
    await page.locator('#auth-submit').click();
    await page.locator('#workspace-status').filter({ hasText: 'Session verified' }).waitFor({ timeout: 30000 });
    estate = page.frameLocator('#estate-frame');
  } else {
    browser = await playwright.chromium.launch({ headless: true, executablePath: process.env.SFX_BROWSER_EXECUTABLE });
    const context = await browser.newContext();
    await context.addCookies([{ name: '__Host-sfx-session', value: session.token, domain: 'localhost', path: '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
    page = await context.newPage(); estate = page;
    await routeDeclaredReads(page);
  }
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => requests.push({ method: r.method(), path: new URL(r.url()).pathname }));
  // Only declaration reads are stubbed. Execution graphs and receipts travel
  // over the real shared SSE endpoint; no per-run polling can make this pass.
  await page.route('**/api/circuit/v1/scenario?*', route => {
    const q = new URL(route.request().url()).searchParams;
    return route.fulfill({ json: { ...fixture.child, capabilityId: q.get('capabilityId'), namespaceId: q.get('namespaceId') } });
  });
  await page.setViewportSize({ width: 1500, height: 1100 });
  if (desktop) await page.locator('[data-view=estate]').click(); else await page.goto(observer.base + '/circuit/estate');
  await estate.locator('#connection').filter({ hasText: 'Connected to remote execution feed' }).waitFor();
  const watch = await watchEstateExecution({ page, estate, origin: observer.base, directory: output, open: async () => {} });
  watch.admit(runId);
  const start = event(null, 'unrelated'); start.kind = 'run-start';
  await publish([start, event('parent', 'admission')]);
  await estate.getByRole('button', { name: 'Inspect read-law-registry', exact: true }).waitFor();
  const delivered = watch.verify({ graphs: [{ rootExecutionId: 'parent' }, { rootExecutionId: 'child' }] });
  await estate.locator('button[aria-pressed=true]').filter({ hasText: /^Invoked$/ }).waitFor();
  await publish([event('child', 'admission', { capabilityId: 'nested-reader', parentRootExecutionId: 'parent', invokingCellId: 'mcp', invokingCellExecutionId: 'mcp-call' })]);
  await delivered;
  await estate.getByRole('button', { name: 'Running', exact: true }).click();
  await estate.getByRole('button', { name: 'Inspect nested-reader', exact: true }).waitFor();
  assert.equal(await estate.locator('.cap-card').count(), 2);
  const parent = estate.locator('.cap-card').filter({ has: estate.getByRole('button', { name: 'Inspect read-law-registry', exact: true }) });
  const child = estate.locator('.cap-card').filter({ has: estate.getByRole('button', { name: 'Inspect nested-reader', exact: true }) });
  assert.equal(await parent.getAttribute('data-phase'), 'input');
  assert.equal(await child.locator('[data-phase=input].phase-current').count(), 1);
  await page.screenshot({ path: path.join(output, '01-live-parent-child.png'), fullPage: true });
  const now = new Date().toISOString();
  await publish([event('child', 'graph', childGraph), event('child', 'testimony', { ...cellReceipt, observedAt: now, startedAt: now, completedAt: now })]);
  await child.locator('[data-phase=event].phase-current').waitFor();
  assert.equal(await parent.getAttribute('data-phase'), 'input', 'Child testimony never illuminates its parent as own activity');
  await publish([event('parent', 'testimony', { testimonyType: 'cell-execution-testimony.v1', cellId: 'fixture-parent-cell' })]);
  await parent.locator('[data-phase=event].phase-current').waitFor();
  const toggle = child.getByRole('button', { name: 'Toggle execution trace for nested-reader' });
  await toggle.click();
  await child.locator('.cap-trace .deck-image').waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(await parent.getAttribute('data-view'), 'compact', 'Each chip toggles independently');
  assert.equal(await estate.locator('#title').textContent(), 'Estate execution topology', 'Toggle stays on the canvas');
  await page.screenshot({ path: path.join(output, '04-inline-trace.png'), fullPage: true });
  await estate.locator('.estate-canvas-section').screenshot({ path: path.join(output, 'canvas-inline-trace.png') });
  const canvas = estate.getByRole('region', { name: 'Session canvas', exact: true });
  await estate.getByRole('button', { name: 'Zoom in on canvas' }).click();
  const zoom = await canvas.getAttribute('data-zoom');
  await canvas.focus(); await canvas.press('ArrowLeft');
  const pan = await canvas.getAttribute('data-pan');
  await estate.getByRole('button', { name: 'Expand canvas to full screen', exact: true }).click();
  await estate.locator('[data-fullscreen="true"]').waitFor();
  await publish([event('child', 'testimony', { ...cellReceipt, observedAt: new Date().toISOString() })]);
  await estate.locator('#connection').filter({ hasText: `event cursor ${cursor}` }).waitFor();
  assert.equal(await estate.locator('[data-fullscreen="true"]').count(),1,'Live receipts preserve fullscreen');
  await page.keyboard.press('Escape');
  await estate.locator('[data-fullscreen="false"]').waitFor();
  assert.equal(await canvas.getAttribute('data-zoom'), zoom, 'Live receipts preserve zoom');
  assert.equal(await canvas.getAttribute('data-pan'), pan, 'Live receipts preserve pan');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true', 'Live receipts preserve chip view');
  await canvas.scrollIntoViewIfNeeded();
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds.x + 10, bounds.y + bounds.height - 10); await page.mouse.down();
  await page.mouse.move(bounds.x + 45, bounds.y + bounds.height - 30); await page.mouse.up();
  assert.notEqual(await canvas.getAttribute('data-pan'), pan, 'Dragging the background pans without toggling a chip');
  await toggle.focus(); await toggle.press('Enter');
  await child.locator('[data-phase=event].phase-current').waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false', 'Second activation restores compact view');
  await child.locator('.cap-label').click();
  await child.locator('.cap-trace .deck-image').waitFor();
  assert.equal(await toggle.getAttribute('aria-expanded'), 'true', 'Clicking the chip body opens its trace');
  await page.screenshot({ path: path.join(output, '06-zoomed-trace.png'), fullPage: true });
  await child.locator('.cap-label').click();
  await canvas.dispatchEvent('wheel', { deltaY: -100, clientX: 100, clientY: 100 });
  assert(Number(await canvas.getAttribute('data-zoom')) > Number(zoom), 'Wheel zooms the canvas');
  await estate.getByRole('button', { name: 'Fit session canvas' }).click();
  await publish([event('child', 'return')]);
  await child.locator('[data-phase=outcome].phase-current').waitFor();
  assert.equal(await parent.getAttribute('data-phase'), 'event');
  await page.screenshot({ path: path.join(output, '05-child-outcome.png'), fullPage: true });
  assert.equal(requests.filter(r => r.path === '/api/circuit/v1/scenario').length, 1, 'Live trace reads its declaration once');
  assert(!requests.some(r => r.path.startsWith('/api/circuit/v1/runs/')), 'Inline trace comes from the shared feed, not run polling');
  await publish([event('parent', 'return')]);
  await estate.getByRole('heading', { name: 'Recently completed', exact: true }).waitFor();
  await assert.rejects(watch.verify({ graphs: [{ rootExecutionId: 'parent' }, { rootExecutionId: 'missing-child' }] }, { membershipTimeoutMs: 100 }), /ESTATE_FRESH_RUN_MISSING/);
  await watch.verify({ graphs: [{ rootExecutionId: 'parent' }, { rootExecutionId: 'child' }] });
  assert(watch.instances.every(e => e.state === 'returned'));
  await watch.close();
  await estate.getByRole('button', { name: 'Invoked', exact: true }).click();
  assert.equal(await estate.locator('.cap-card').count(), 2);
  await page.screenshot({ path: path.join(output, '02-completed-parent-child.png'), fullPage: true });
  await publish([event('second-parent', 'admission')]);
  await parent.locator('[data-phase=input].phase-current').waitFor();
  await parent.getByRole('combobox').selectOption(JSON.stringify([runId, 'parent']));
  await parent.locator('[data-phase=outcome].phase-current').waitFor();
  await publish([event('second-parent', 'failure')]);
  await parent.getByRole('combobox').selectOption(JSON.stringify([runId, 'second-parent']));
  await parent.locator('.cap-phase').filter({ hasText: 'Failure received' }).waitFor();
  assert.equal(await parent.getAttribute('data-phase'), 'failed', 'Concurrent roots keep distinct selected outcomes');
  await estate.getByRole('button', { name: 'Running', exact: true }).click();
  assert.equal(await estate.locator('.cap-card').count(), 0);
  // A whole short execution arrives in one transport batch and remains visible.
  await publish([event('short-root', 'admission'), event('short-root', 'return')]);
  await estate.getByText('short-root', { exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, '03-short-execution.png'), fullPage: true });
  assert(!requests.some(r => r.path.startsWith('/api/circuit/v1/estate-execution/')), 'Live must not request database activity');
  const recentRow = estate.getByRole('row').filter({ has: estate.getByText('short-root', { exact: true }) });
  assert.equal(await recentRow.locator('time').count(), 2, 'Completed runs expose admission and outcome time');
  assert(await recentRow.locator('time').first().getAttribute('datetime'));
  assert.match(await recentRow.locator('.run-duration').textContent(), /ms|s/);
  await estate.getByRole('columnheader', { name: 'Started (UTC)', exact: true }).waitFor();
  await page.screenshot({ path: path.join(output, '08-run-timing.png'), fullPage: true });
  // The user explicitly selects the default; later chip clicks remain independent.
  await estate.getByRole('button', { name: 'Invoked', exact: true }).click();
  const defaultView = estate.getByRole('group', { name: 'Default view for this session' });
  await defaultView.getByRole('button', { name: 'Execution trace', exact: true }).click();
  assert.equal(await estate.locator('.cap-card[data-view=compact]').count(), 0);
  await parent.locator('.cap-label').click();
  assert.equal(await parent.getAttribute('data-view'), 'compact', 'A chip click overrides only its own view');
  await publish([event('future-root', 'admission', { capabilityId: 'future-reader', parentRootExecutionId: 'parent', invokingCellId: 'mcp', invokingCellExecutionId: 'future-call' })]);
  const future = estate.locator('.cap-card').filter({ has: estate.getByRole('button', { name: 'Inspect future-reader', exact: true }) });
  await future.waitFor();
  assert.equal(await future.getAttribute('data-view'), 'trace', 'New chips inherit the chosen default');
  await child.locator('.cap-trace .deck-image').waitFor();
  await estate.getByRole('button', { name: 'Zoom in on canvas' }).click();
  const rememberedZoom = await canvas.getAttribute('data-zoom'), rememberedPan = await canvas.getAttribute('data-pan');
  await estate.locator('body').evaluate(() => { location.href = '/circuit/estate'; });
  await estate.locator('#connection').filter({ hasText: 'Connected to remote execution feed' }).waitFor();
  await child.locator('.cap-trace .deck-image').waitFor();
  assert.equal(await estate.getByRole('button', { name: 'Invoked', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.equal(await canvas.getAttribute('data-zoom'), rememberedZoom, 'Same login restores zoom');
  assert.equal(await canvas.getAttribute('data-pan'), rememberedPan, 'Same login restores pan');
  assert.equal(await defaultView.getByRole('button', { name: 'Execution trace', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.equal(await future.getAttribute('data-view'), 'trace', 'Saved default applies after reopening Estate');
  assert.equal(await parent.getAttribute('data-view'), 'compact', 'Saved per-chip override survives reopening');
  await page.screenshot({ path: path.join(output, '07-session-default.png'), fullPage: true });
  await estate.locator('.canvas-controls').screenshot({ path: path.join(output, 'default-view-toolbar.png') });
  await defaultView.getByRole('button', { name: 'Input / Event / Outcome', exact: true }).click();
  assert.equal(await estate.locator('.cap-card[data-view=trace]').count(), 0, 'Switch back applies compact view to every chip');
  await estate.getByRole('button', { name: 'Running', exact: true }).click();
  // Explicitly enter history, then return to the independent live subscription.
  await estate.locator('#mode').selectOption('retained');
  await estate.locator('#return-live').click();
  await estate.locator('#connection').filter({ hasText: 'Connected to remote execution feed' }).waitFor();
  await estate.getByText('short-root', { exact: true }).waitFor();
  assert(requests.some(r => r.path.startsWith('/api/circuit/v1/estate-execution/')), 'The explicit history selection attempted its separate reader');
  assert(!requests.some(r => r.method === 'POST'), 'Observing live events never invokes a reader or target from the renderer');
  assert.deepEqual(errors, []);
  const result = { result: 'PASS', desktop, storage, basis: 'Synthetic producer; real observer SSE, session and application UI', checks: ['live parent/child without database', 'Input/Event/Outcome receipts', 'independent inline trace toggle and keyboard activation', 'zoom/pan survives live receipts', 'same login restores filter, chip views and camera', 'explicit default-view switch applies to existing and future chips', 'completed run timestamps and duration', 'one declaration read; no run polling', 'terminal receipts', 'short run visible', 'replay after return to live'], requests, errors };
  await fs.writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ ...result, requests: requests.length, output }));
} catch (error) {
  await page?.screenshot({ path: path.join(output, 'failed.png'), fullPage: true }).catch(() => {});
  const authError = await page?.locator('#auth-error').textContent({ timeout: 1000 }).catch(() => null);
  await fs.writeFile(path.join(output, 'result.json'), JSON.stringify({ result: 'FAIL', desktop, storage, error: error.message, authError, requests, errors }, null, 2));
  throw error;
}
finally { await app?.close(); await browser?.close(); observer.stop(); identity.stop(); }
