// Opt-in live desktop reads. Reuses the user's protected session without logging
// credentials or invoking any inspected target. No synthetic routes or IPC.
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { desktopRoot } from '../src/paths.mjs';
import { validateReaderSnapshot, projectReaderEstate } from '../../live-circuit/circuit/estate-readers-model.mjs';
import { filterEstateActivity } from '../../live-circuit/circuit/estate-model.mjs';
import { estateScreenshots } from './estate-screenshots.mjs';
const { values } = parseArgs({ options: { live: { type: 'boolean' }, start: { type: 'string' }, end: { type: 'string' }, 'expect-acceptance': { type: 'boolean' } } });
assert(values.live, 'Explicit --live required');
const output = process.env.SFX_ESTATE_EVIDENCE_DIR ? path.join(process.env.SFX_ESTATE_EVIDENCE_DIR, 'live-backend') : path.join(desktopRoot, '.test-output/estate-live'); await mkdir(output, { recursive: true });
const profile = await mkdtemp(path.join(os.tmpdir(), 'sfx-estate-connected-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile }; delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX;
const executablePath = process.env.SFX_DESKTOP_EXECUTABLE;
const app = await electron.launch({ ...(executablePath ? { executablePath } : {}), args: executablePath ? [] : [desktopRoot], env, chromiumSandbox: true, timeout: 60000 });
let page; const errors = [], writes = [];
try {
  page = await app.firstWindow(); page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 1600, height: 1100 });
  page.on('request', r => { if (!['GET', 'HEAD'].includes(r.method())) writes.push(r.method() + ' ' + new URL(r.url()).pathname); });
  await page.locator('#workspace-status').filter({ hasText: 'Session verified' }).waitFor({ timeout: 60000 });
  const first = page.waitForResponse(r => r.url().includes('/estate-execution/snapshot?'), { timeout: 90000 });
  await page.locator('[data-view=estate]').click();
  let response = await first; assert.equal(response.status(), 200);
  const estate = page.frameLocator('#estate-frame'); await estate.getByRole('button', { name: 'Running', exact: true }).waitFor();
  const evidence = estateScreenshots({ page, estate, output, basis: 'LIVE authenticated staging reads in packaged desktop; stored backend acceptance records, not a fresh parent/child execution' });
  const currentDoc = validateReaderSnapshot(await response.json());
  const freshReaderCapture = { readerRunId: currentDoc.reads.topology.runId, readerCompleted: true,
    activityInterval: currentDoc.interval, activityAsOf: currentDoc.asOf,
    presentInCurrentActivity: (currentDoc.reads.activity.output.instances ?? []).some(e => e.runId === currentDoc.reads.topology.runId),
    basis: 'The topology reader completed before the current activity cutoff. Check whether its fresh read invocation appears in activity; absence is a capture limitation, not proof of no execution.' };
  await evidence.capture('01-current-running', 'Running on the current live window; no counts are inferred for absent telemetry.');
  if (values.start && values.end) {
    await estate.locator('#mode').selectOption('retained'); await estate.locator('#start').fill(values.start); await estate.locator('#end').fill(values.end);
    const selected = page.waitForResponse(r => r.url().includes('/estate-execution/snapshot?') && new URL(r.url()).searchParams.get('start') === values.start, { timeout: 90000 });
    await estate.getByRole('button', { name: 'Read interval', exact: true }).click(); response = await selected;
  }
  assert.equal(response.status(), 200); const doc = validateReaderSnapshot(await response.json()), model = projectReaderEstate(doc);
  await estate.locator('#connection').filter({ hasText: values.start ? 'Retained observation' : 'Live observation' }).waitFor();
  const focused = filterEstateActivity(model);
  if (values['expect-acceptance']) {
    assert.equal(model.capabilities.length >= 2, true); assert.equal(focused.capabilities.length, 2);
    assert.deepEqual(model.counts, { distinct: 3, returned: 1, failed: 0, unconfirmed: 2 }); assert.equal(model.calls.length, 1);
    assert(model.executions.some(e => e.rootExecutionId === 'api-root-1'));
    assert(model.executions.some(e => e.rootExecutionId === 'api-child-root-1'));
    assert(model.executions.some(e => e.rootExecutionId === 'cli-root-1'));
  }
  assert.equal(await estate.getByRole('button', { name: 'Running', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.equal(await estate.locator('.cap-card').count(), focused.capabilities.length);
  await evidence.capture('02-running-tree', `Running displays ${focused.capabilities.length} of ${model.capabilities.length} capabilities from the selected backend capture, with reported nested context.`);
  assert.equal(await estate.locator('#review-label').isVisible(), false);
  await estate.getByRole('button', { name: 'All capabilities', exact: true }).click();
  assert.equal(await estate.locator('.cap-card').count(), model.capabilities.length);
  await evidence.capture('03-all-capabilities', `All capabilities restores ${model.capabilities.length} nodes; this screenshot shows the first viewport, with the full DOM count asserted.`);
  await estate.getByRole('button', { name: 'Invoked', exact: true }).click();
  assert.equal(await estate.locator('.cap-card').count(), filterEstateActivity(model, 'invoked').capabilities.length);
  await evidence.capture('04-invoked', 'Invoked includes the completed parent and all admitted instances in the selected capture.');
  await estate.getByRole('button', { name: 'Running', exact: true }).click();
  const selectedUrl = await page.locator('#estate-frame').evaluate(f => f.contentWindow.location.href);
  await page.locator('[data-view=providers]').click(); await page.locator('[data-view=estate]').click();
  assert.equal(await page.locator('#estate-frame').evaluate(f => f.contentWindow.location.href), selectedUrl);
  assert.equal(await estate.getByRole('button', { name: 'Running', exact: true }).getAttribute('aria-pressed'), 'true');
  await evidence.capture('05-tab-retention', 'The real desktop preserves Running and its selection across workspace tabs.');
  const nav = name => estate.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name, exact: true }).click();
  if (values['expect-acceptance']) for (const [name, root] of [['06-parent-provenance', 'api-root-1'], ['07-child-provenance', 'api-child-root-1'], ['08-separate-cli', 'cli-root-1']]) {
    await nav('Estate'); const execution = model.executions.find(e => e.rootExecutionId === root);
    const capability = model.capabilities.find(c => c.key === execution.capabilityKey);
    await estate.getByRole('button', { name: 'Inspect ' + (capability.label ?? capability.capabilityId), exact: true }).click();
    await estate.locator('tr').filter({ has: estate.getByRole('button', { name: root, exact: true }) }).getByRole('button', { name: 'Provenance →', exact: true }).click();
    const text = await estate.locator('#screen').innerText(); assert(text.includes(root));
    if (root === 'api-child-root-1') { assert(text.includes('api-root-1')); assert(text.includes('Call-site execution')); }
    if (root === 'cli-root-1') assert(!text.includes('api-root-1'), 'Independent CLI must not inherit the API parent');
    await evidence.capture(name, root === 'cli-root-1' ? 'The separate CLI instance has no invented API parent or ingress attribution.' : `Current reader provenance for ${root}; actual reported parent/call-site identity, not inferred correlation.`);
  }
  await nav('Coverage'); assert.match(await estate.locator('#screen').innerText(), /Partial capture coverage/);
  await evidence.capture('09-coverage', 'Live coverage is partial; historical source status and missing evidence stay explicit.');
  await nav('Intervals');
  assert.equal(await estate.locator('.time-track').count(), model.executions.length);
  await evidence.capture('10-retained-interval', `${model.executions.length} distinct retained execution tracks at the selected cutoff.`);
  const playbackReads = [];
  if (values['expect-acceptance']) for (const [name, at, count, returns] of [
    ['11-before-admissions', '2026-10-14T12:00:00.000Z', 0, 0],
    ['12-before-child', '2026-10-14T12:00:02.000Z', 1, 0],
    ['13-before-return', '2026-10-14T12:04:00.000Z', 3, 0],
    ['14-after-return', '2026-10-14T12:06:00.000Z', 3, 1]
  ]) {
    const read = page.waitForResponse(r => r.url().includes('/estate-execution/snapshot?') && new URL(r.url()).searchParams.get('at') === at, { timeout: 90000 });
    // Millisecond cutoffs are entered through the real range-input handler.
    // Pointer positioning cannot represent exact boundaries in a ten-minute range.
    await estate.getByRole('slider', { name: 'Selected instant' }).evaluate((slider, value) => {
      slider.value = value;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    }, String(Date.parse(at)));
    assert.equal(new URL(await page.locator('#estate-frame').evaluate(f => f.contentWindow.location.href)).searchParams.get('at'), at);
    const changed = await read; assert.equal(changed.status(), 200);
    const snapshot = validateReaderSnapshot(await changed.json()), projection = projectReaderEstate(snapshot);
    assert.equal(projection.counts.distinct, count); assert.equal(projection.counts.returned, returns);
    await estate.locator('#connection').filter({ hasText: 'Retained observation' }).waitFor();
    assert.equal(await estate.locator('.time-track').count(), count);
    assert.equal(await estate.locator('.time-track[aria-label*="Returned (reader report)"]').count(), returns);
    playbackReads.push({ at, counts: projection.counts, readerRunId: snapshot.reads.activity.runId,
      interaction: 'Exact range value and input event through the application slider handler' });
    await evidence.capture(name, `At ${at}: ${count} admitted instances and ${returns} reported returns; later evidence is withheld.`);
  }
  assert.deepEqual(errors, []); assert.deepEqual(writes, []);
  const result = { result: 'PASS', checkedAt: new Date().toISOString(), packaged: !!executablePath, basis: 'Authenticated native desktop; no route or IPC fixtures',
    estate: doc.estate, interval: doc.interval, asOf: doc.asOf, capabilities: model.capabilities.length, runningCapabilitiesDisplayed: focused.capabilities.length, relationships: model.relationships.length, counts: model.counts, calls: model.calls.length,
    sources: model.sources, partial: !model.complete, reads: Object.fromEntries(Object.entries(doc.reads).map(([name, r]) => [name, { capability: r.capability, runId: r.runId, readAt: r.readAt }])),
    rendererWrites: writes, errors, screenshots: evidence.screenshots, playbackReads, freshReaderCapture,
    selectedTargetInvocations: 0, semanticWrites: 0, userObservedFreshLiveFlow: 'pending' };
  await writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2) + '\n'); console.log({ ...result, screenshots: evidence.screenshots.length });
} catch (error) { await page?.screenshot({ path: path.join(output, 'failed.png') }).catch(() => {}); throw error;
} finally { await app.close(); }
