// Installed CLI execution is authoritative; the observer feed and browser are
// independent delivery/UI assertions about the exact run returned by that CLI.
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { visibleOutcomeIds } from './acceptance-scene.mjs';
import { acceptanceEvidence, observeDelivery, requireCliExecution } from './acceptance-evidence.mjs';
import { recordSessionChecks, sampleBrowserFrames } from './browser-acceptance-evidence.mjs';
import { recordBrowserPageErrors } from './browser-page-errors.mjs';
import { submitBrowserSession } from './browser-session-submission.mjs';

const [origin, capability, variant, directory, command, ...args] = process.argv.slice(2);
let input = ''; for await (const chunk of process.stdin) input += chunk;
const fixture = JSON.parse(input); input = '';
assert(origin && capability && variant && directory && command, 'Supply origin, capability, variant, evidence and command');
assert.equal(fixture.endpoint, origin, 'MATCHING_PRIVATE_FIXTURE_REQUIRED');
const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
const browser = await chromium.launch({ executablePath: process.env.SFX_BROWSER_EXECUTABLE, headless: true });
let cookie, delivery, sampler, runId, commandTask, child;
const proof = acceptanceEvidence(directory, { secrets: () => [fixture.identifier, fixture.password, cookie?.split('=').slice(1).join('=')] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
const sessions = recordSessionChecks(page, proof), errors = recordBrowserPageErrors(page, () => 'External live acceptance');
try {
  await proof.check('session', 'Sign in the independent observer', async () => {
    await page.goto(origin + '/circuit/login');
    await page.locator('#identifier').fill(fixture.identifier); await page.locator('#password').fill(fixture.password);
    const login = await submitBrowserSession(page, origin, { phase: 'external', onProgress: state => proof.write('authentication.json', state) });
    assert.equal(login.status(), 200);
    const session = (await page.context().cookies()).find(c => c.name === '__Host-sfx-session'); assert(session);
    cookie = `${session.name}=${session.value}`;
    await page.waitForURL(url => url.pathname === '/circuit/explorer');
  });
  const selection = new URLSearchParams({ capabilityId: capability, namespaceId: 'sidefx:capabilities', scenarioId: capability });
  const response = await fetch(origin + '/api/circuit/v1/scenario?' + selection, { headers: { cookie }, signal: AbortSignal.timeout(90000) });
  assert.equal(response.status, 200); const scene = await response.json();
  const expectedOutcomeIds = visibleOutcomeIds(scene, variant.split(',')); proof.write('scene.json', scene);
  // explorer.js holds the load event on its top-level catalog/home reads, which
  // are cold right after the restart. The painted circuit is the readiness signal.
  await page.goto(origin + '/circuit/explorer?' + new URLSearchParams({ capability, namespace: scene.namespaceId, scenario: capability, page: 'scenario-1' }),
    { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.component-hit', { timeout: 90000 }); await page.locator('#follow').check();
  delivery = await observeDelivery({ origin, cookie, evidence: proof });
  sampler = await sampleBrowserFrames(page, proof, { graph: 'graph:' + capability });
  child = spawn(command, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  commandTask = new Promise((resolve, reject) => {
    let stdout = '', stderr = '', timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, 450000);
    child.stdout.on('data', value => { stdout += value; }); child.stderr.on('data', value => { stderr += value; });
    child.on('error', error => { clearTimeout(timer); reject(error); });
    child.on('close', code => {
      clearTimeout(timer); proof.write('command.json', { code, timedOut, stdout, stderr });
      resolve({ code, timedOut, stdout });
    });
  });
  // No browser await or DOM access can stop command evidence collection.
  const result = await commandTask;
  let record;
  try { record = JSON.parse(result.stdout); }
  catch { throw Object.assign(new Error('COMMAND_EXECUTION_EVIDENCE_UNAVAILABLE'), { boundary: 'execution' }); }
  runId = record.runId;
  await requireCliExecution(record, proof);
  await proof.check('execution', 'External command accepted the expected capability outcome', async () => {
    assert.equal(result.code, 0, 'External acceptance command failed'); assert(!result.timedOut, 'External command timed out');
  });
  await delivery.requireRun(runId);
  await proof.check('ui', 'Browser renders the command run while live and its declared outcome', async () => {
    sampler.assertMounted();
    // Exact CLI identity, never the newest run of this capability on a shared feed.
    const observerId = 'sda-api:' + runId;
    await sampler.waitFor(frames => frames.some(frame => frame.runId === observerId && frame.renderedRun.includes(observerId) &&
      frame.current.some(n => n.kind === 'variant' && expectedOutcomeIds.includes(n.id))));
    sampler.assertMounted(); await sampler.stop();
    const selected = sampler.frames.filter(s => s.runId === observerId && s.renderedRun.includes(observerId) && s.graph === 'graph:' + capability);
    const live = selected.filter(s => s.open), providers = [...new Set(live.flatMap(s => s.current.filter(n => n.kind === 'provider').map(n => n.id)))];
    const outcomes = [...new Set(selected.flatMap(s => s.current.filter(n => n.kind === 'variant').map(n => n.id)))];
    const receipt = { checkedAt: new Date().toISOString(), origin, capability, runId, exitCode: result.code,
      errors: errors.snapshot(proof.redact), frames: sampler.frames.length, liveFrames: live.length, providers, outcomes, expectedOutcomeIds,
      replayUsed: selected.some(s => s.mode.includes('REPLAY')), basis: 'Exact installed CLI run; independent observed delivery and live browser frames' };
    proof.write('receipt.json', receipt);
    assert.equal(errors.count, 0, 'Browser JavaScript errors'); assert(!receipt.replayUsed);
    assert(providers.length, 'Provider must be painted current while the exact external run is open');
    assert(outcomes.some(id => expectedOutcomeIds.includes(id)), 'Expected exact scenario outcome must be painted');
    await page.screenshot({ path: path.join(directory, 'external.png'), fullPage: true });
  });
  console.log('External observed execution, exact-run delivery and browser visibility passed.');
} catch (error) {
  await commandTask?.catch(() => {});
  proof.failure(error, { runId, pageErrors: errors.snapshot(proof.redact) }); process.exitCode = 1;
  console.error('EXTERNAL_ACCEPTANCE_FAILED: ' + (error.boundary ?? 'setup') + '; see external/failed.json');
} finally {
  await sampler?.stop(); await sessions.close(); await delivery?.close();
  if (cookie) await fetch(origin + '/api/circuit/v1/session/logout', { method: 'POST', headers: { cookie, origin, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(30000) }).catch(() => {});
  await browser.close();
}
