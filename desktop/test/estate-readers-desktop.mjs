// Real Electron and shared views, with authored declared-reader contract fixtures.
import assert from 'node:assert/strict';
import { _electron as electron } from 'playwright';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { desktopRoot } from '../src/paths.mjs';
import { readerFixture } from './estate-reader-fixture.mjs';
import { estateScreenshots } from './estate-screenshots.mjs';
import { admissionBody } from '../../live-circuit/circuit/objective-run.js';
const fixture = readerFixture(), connection = { endpoint: 'https://estate-fixture.invalid', token: 'test-only', epoch: 1 };
const reads = [];
const output = process.env.SFX_ESTATE_EVIDENCE_DIR ? path.join(process.env.SFX_ESTATE_EVIDENCE_DIR, 'declared-fixture') : path.join(desktopRoot, '.test-output/estate-readers'); await mkdir(output, { recursive: true });
const profile = await mkdtemp(path.join(os.tmpdir(), 'sfx-estate-readers-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_SESSION_HOME: path.join(profile, 'empty'), SFX_API_CONFIG: path.join(profile, 'empty.json') };
delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX; delete env.SFX_API_ENDPOINT;
const executablePath = process.env.SFX_DESKTOP_EXECUTABLE;
const app = await electron.launch({ ...(executablePath ? { executablePath } : {}), args: executablePath ? [] : [desktopRoot], env, chromiumSandbox: true, timeout: 60000 });
const errors = [], writes = [], checks = []; let page, refusal = 0;
try {
  page = await app.firstWindow(); page.on('pageerror', e => errors.push(e.message));
  page.on('request', r => { if (!['GET', 'HEAD'].includes(r.method())) writes.push(r.method() + ' ' + new URL(r.url()).pathname); });
  await page.setViewportSize({ width: 1500, height: 1000 }); await page.locator('#auth-change').click(); await page.locator('#endpoint').waitFor();
  await app.evaluate(({ ipcMain }) => {
    const metadata = () => ({ endpoint: 'https://estate-fixture.invalid', principalId: 'fixture-principal', expiresAt: new Date(Date.now() + 3600000).toISOString(), platform: process.platform });
    for (const [name, fn] of Object.entries({ connect: () => ({ ...metadata(), state: 'disconnected' }), login: metadata, verify: metadata })) {
      ipcMain.removeHandler('desktop:' + name); ipcMain.handle('desktop:' + name, async () => ({ ok: true, value: fn() }));
    }
  });
  await page.route(url => url.pathname === '/circuit/explorer', route => route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Explorer fixture</title>' }));
  // This suite qualifies retained reader inspection. Live is independently
  // exercised through the event-stream suite, never a reader fixture.
  await page.route('**/circuit/estate?view=linear&layout=combined', route => route.fulfill({ status: 302, headers: { location: '/circuit/estate?mode=retained&view=linear&layout=combined' } }));
  await page.route('**/workspace/session', route => route.fulfill({ json: { authenticated: true, sessionApi: 'declared', principalId: fixture.state.principalId } }));
  await page.route('**/workspace/estate-execution/**', async route => {
    const url = new URL(route.request().url()), name = url.pathname.split('/').pop();
    assert.equal(route.request().method(), 'GET');
    if (refusal) return route.fulfill({ status: refusal, json: { error: 'ESTATE_RESTRICTED' } });
    if (name === 'stream') return route.fulfill({ headers: { 'content-type': 'text/event-stream', 'x-observer-instance': 'reader-fixture-empty-feed' }, body: ': replay-complete\n\n' });
    if (name === 'scopes') {
      const topology = fixture.result('topology', {});
      return route.fulfill({ json: { contractId: 'estate-scopes.v1', status: 'READ', principalId: fixture.state.principalId,
        estates: [{ ...topology.estate, read: true, scopeId: topology.scope.namespaceId }],
        retained: { available: true, maximumIntervalMilliseconds: 86400000, reads: Object.fromEntries(['topology','activity','coverage','provenance','revision'].map(n => [n, '/sfx/v1/estate-execution/' + n])) },
        live: { available: true, stream: '/sfx/v1/estate-execution/stream' } } });
    }
    reads.push(name);
    return route.fulfill({ json: fixture.result(name, Object.fromEntries(url.searchParams)) });
  });
  await page.route('**/workspace/circuits/*/scenario**', route => route.fulfill({ status: 404, json: { error: 'Fixture has no owning scene' } }));
  await page.route('**/workspace/runs/**', route => route.fulfill({ status: 404, json: { error: 'Fixture has no owning receipts' } }));
  await page.locator('#endpoint').fill(connection.endpoint); await page.getByRole('button', { name: 'Use workspace', exact: true }).click();
  await page.locator('#username').fill('fixture-user'); await page.locator('#password').fill('fixture-password'); await page.locator('#auth-submit').click();
  await page.locator('#workspace-status').filter({ hasText: 'Session verified' }).waitFor();
  await page.locator('[data-view=estate]').click();
  const estate = page.frameLocator('#estate-frame'), nav = name => estate.getByRole('navigation', { name: 'Workspace' }).getByRole('link', { name, exact: true }).click();
  const evidence = estateScreenshots({ page, estate, output, basis: 'SYNTHETIC declared reader fixtures in packaged Electron; no live execution evidence' });
  await estate.getByRole('button', { name: 'Running', exact: true }).waitFor();
  assert.equal(await estate.getByRole('button', { name: 'Running', exact: true }).getAttribute('aria-pressed'), 'true');
  assert.equal(await estate.locator('.cap-card').count(), 0);
  await evidence.capture('01-running-empty', 'Running is selected by default; no admissions in the current interval means zero nodes.');
  await estate.locator('#mode').selectOption('retained'); await estate.locator('#start').fill(fixture.start); await estate.locator('#end').fill('2026-10-14T12:10:00.000Z');
  await estate.getByRole('button', { name: 'Read interval', exact: true }).click();
  await estate.locator('#connection').filter({ hasText: 'Retained observation' }).waitFor();
  assert.equal(await estate.locator('.cap-card').count(), 2);
  assert.match(await estate.locator('.activity-summary').innerText(), /Showing 2 of 3/);
  await estate.getByRole('button', { name: 'All capabilities', exact: true }).click(); assert.equal(await estate.locator('.cap-card').count(), 3);
  await evidence.capture('02-all-capabilities', 'All shows three fixture capabilities, including the uninvoked idle capability.');
  await estate.getByRole('button', { name: 'Invoked', exact: true }).click(); assert.equal(await estate.locator('.cap-card').count(), 2);
  await evidence.capture('03-invoked', 'Invoked shows two capabilities and three distinct instances; idle capability is excluded.');
  await estate.getByRole('button', { name: 'Running', exact: true }).click();
  await evidence.capture('04-running-tree', 'Running shows parent and nested child; the returned parent remains as invocation context.');
  await page.locator('[data-view=providers]').click(); await page.locator('[data-view=estate]').click();
  assert.equal(await estate.getByRole('button', { name: 'Running', exact: true }).getAttribute('aria-pressed'), 'true');
  await evidence.capture('05-tab-retention', 'Running and its two nodes survive switching away and back.');
  fixture.state.completed = true; await estate.locator('#refresh').click();
  await estate.locator('#connection').filter({ hasText: 'Retained observation' }).waitFor();
  assert.equal(await estate.locator('.cap-card').count(), 0);
  assert.match(await estate.locator('#screen').innerText(), /No running invocations are visible/);
  await evidence.capture('06-completed-running-empty', 'After the fixture reports all terminal outcomes, Running contains zero nodes.');
  await estate.getByRole('button', { name: 'Invoked', exact: true }).click(); assert.equal(await estate.locator('.cap-card').count(), 2);
  await evidence.capture('07-completed-invoked-retained', 'The same completed fixture tree remains under Invoked.');
  fixture.state.completed = false; await estate.getByRole('button', { name: 'Running', exact: true }).click(); await estate.locator('#refresh').click();
  await estate.locator('.cap-card').first().waitFor();
  checks.push('Running default excludes idle capabilities, retains nested context, refreshes after completion, and persists across tabs; Invoked and All remain available');
  await estate.getByRole('button', { name: 'Inspect fixture-reader-parent', exact: true }).click();
  assert.match(await estate.locator('#screen').innerText(), /Returned \(reader report\)/);
  await estate.getByRole('button', { name: 'Provenance →', exact: true }).first().click();
  assert.match(await estate.locator('#screen').innerText(), /fixture-ingress-0/);
  await evidence.capture('08-provenance', 'Parent provenance shows the fixture ingress receipt and reported nested child.');
  await nav('Sessions'); assert.equal(await estate.locator('.session-group').count(), 0);
  await evidence.capture('09-untimed-sessions', 'Untimed correlations do not invent session grouping.');
  await nav('Coverage'); assert.match(await estate.locator('#screen').innerText(), /Historical source status is unavailable/);
  assert.match(await estate.locator('#screen').innerText(), /withheld from playback grouping/);
  await evidence.capture('10-coverage', 'Coverage remains partial and discloses missing history and withheld untimed correlations.');
  checks.push('Declared topology, reported outcomes, admission provenance and explicit untimed coverage/correlation limits');
  await nav('Intervals');
  const slider = () => estate.getByRole('slider', { name: 'Selected instant' });
  await Promise.all([
    page.waitForResponse(r => r.url().includes('/estate-execution/activity?') && new URL(r.url()).searchParams.get('asOf') === '2026-10-14T12:00:02.000Z'),
    slider().fill(String(Date.parse('2026-10-14T12:00:02Z')))
  ]);
  await estate.locator('.time-track').nth(1).waitFor({ state: 'detached' });
  assert.equal(await estate.locator('.time-track').count(), 1);
  assert.match(await estate.locator('.time-track').getAttribute('aria-label'), /Outcome unconfirmed/);
  assert(!await estate.locator('#screen').innerText().then(t => t.includes('Returned (reader report)')));
  await evidence.capture('11-playback-before-child', 'At 12:00:02 UTC only the parent admission is visible; no later child or outcome.');
  await slider().fill(String(Date.parse('2026-10-14T12:06:00Z')));
  await estate.locator('.time-track[aria-label="api-root-1: Returned (reader report)"]').waitFor();
  assert.equal(await estate.locator('.time-track').count(), 3);
  await evidence.capture('12-playback-after-return', 'At 12:06 UTC three execution tracks are visible, with one reported return.');
  checks.push('Moving cutoff fetches fresh activity; later admissions and outcomes hidden before new owner read');
  await estate.getByRole('button', { name: 'fixture-reader-parent', exact: false }).first().click();
  await estate.getByText('Declared reader evidence for this instance', { exact: true }).waitFor();
  await estate.getByText('Declared reader evidence for this instance', { exact: true }).click();
  assert.equal(await estate.locator('.estate-circuit-viewer .deck-image').count(), 0);
  assert.match(await estate.locator('#screen').innerText(), /sha256:captured/);
  assert(!await estate.locator('#screen').innerText().then(t => t.includes('untimed-current-correlation')));
  await evidence.capture('13-reader-evidence', 'Reader references are disclosed without fabricating circuit receipts or a historical scene.');
  checks.push('Selected execution exposes retained reader references without fabricated circuit receipts');
  const selected = await page.locator('#estate-frame').evaluate(f => f.contentWindow.location.href);
  await page.locator('[data-view=providers]').click(); await page.locator('[data-view=estate]').click();
  assert.equal(await page.locator('#estate-frame').evaluate(f => f.contentWindow.location.href), selected);
  assert.deepEqual(writes, [], 'Inspecting and refreshing Estate never invokes a target');
  const admissions = [], admittedId = '4d0ce766-e4f4-420d-9b4e-87676e1724be';
  let releaseAdmission;
  const heldAdmission = new Promise(resolve => { releaseAdmission = resolve; });
  await page.route('**/workspace/runs', async route => {
    admissions.push(route.request().postDataJSON());
    await heldAdmission;
    await route.fulfill(admissions.length === 1 ? { status: 202, json: { runId: admittedId } } : { status: 403, json: { error: 'INVOCATION_RESTRICTED' } });
  });
  await estate.locator('#estate-objective-input').fill("What's MSFT price today?");
  const admitted = page.waitForResponse(r => new URL(r.url()).pathname === '/workspace/runs');
  await estate.locator('#estate-objective-run').click();
  assert.equal(await estate.locator('#estate-objective-run').isDisabled(), true, 'Duplicate submit disabled while admission is pending');
  releaseAdmission(); await admitted;
  await estate.locator('#estate-objective-status').filter({ hasText: admittedId }).waitFor();
  assert.deepEqual(admissions, [admissionBody("What's MSFT price today?")]);
  assert.equal(await estate.locator('#mode').inputValue(), 'live', 'Explicit Run leaves retained review and watches live');
  await estate.getByRole('button', { name: 'Running', exact: true }).waitFor();
  assert.equal(await estate.getByRole('button', { name: 'Running', exact: true }).getAttribute('aria-pressed'), 'true');
  await estate.locator('#connection').filter({ hasText: 'remote execution feed' }).waitFor();
  assert.equal(await estate.locator('#estate-open-run').isDisabled(), true, 'Missing Estate admission cannot open an invented execution');
  await estate.locator('#refresh').click(); await estate.locator('#connection').filter({ hasText: 'remote execution feed' }).waitFor();
  assert.equal(await estate.locator('#estate-objective-input').inputValue(), "What's MSFT price today?");
  assert.equal(admissions.length, 1, 'Refresh preserves the draft without resubmission');
  await evidence.capture('14-objective-admitted', 'Exact objective-v3 request submitted once; live Running selected; no invented fixture membership.', '#estate-objective-form');
  await estate.locator('#estate-objective-run').click();
  await estate.locator('#estate-objective-status').filter({ hasText: 'INVOCATION_RESTRICTED' }).waitFor();
  assert.equal(admissions.length, 2, 'Refused invocation is not automatically retried');
  checks.push('Estate Run submits the exact objective-v3 envelope once, guards pending submission, switches to live Running, preserves draft and surfaces invocation refusal');
  refusal = 403; await estate.locator('#refresh').click(); await estate.getByRole('heading', { name: 'An authorized estate read is needed' }).waitFor();
  assert.equal(await estate.locator('.estate-circuit').count(), 0);
  assert(!await estate.locator('#screen').innerText().then(t => t.includes('sha256:captured')));
  assert.equal(await estate.locator('#estate-objective-run').isDisabled(), true);
  await evidence.capture('15-access-denied', 'Resource refusal removes all private instance evidence and disables objective submission.');
  checks.push('Tab retention and resource denial clears private reader evidence');
  assert.deepEqual(writes, ['POST /workspace/runs', 'POST /workspace/runs']); assert.deepEqual(errors, []);
  assert.deepEqual([...new Set(reads)].sort(), ['activity','coverage','provenance','revision','topology']);
  const result = { result: 'PASS', checkedAt: new Date().toISOString(), packaged: !!executablePath, checks, errors, rendererWrites: writes, screenshots: evidence.screenshots, basis: 'Synthetic declared reader contracts; not live acceptance' };
  await writeFile(path.join(output, 'result.json'), JSON.stringify(result, null, 2) + '\n'); console.log({ ...result, screenshots: evidence.screenshots.length });
} catch (error) { await page?.screenshot({ path: path.join(output, 'failed.png') }).catch(() => {}); throw error;
} finally { await app.close(); }
