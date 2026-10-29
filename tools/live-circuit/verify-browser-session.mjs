// Real-host acceptance with a caller-owned identity fixture (disposable or CI).
// Credentials arrive over stdin and are never persisted or printed. The browser
// uses the normal product UI and revokes the session in cleanup. Declared-home
// presentation captures are separate (verify-presentation.mjs).
// SFX_EXPECTED_SNAPSHOT_DIGEST pins the scenario snapshot the release smoke read:
// an estate edit during the release fails as changed input, not a product defect.
// A live Azure log sample that cannot be obtained is recorded as omitted scope;
// a secret found in any sample obtained fails the gate.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { estateEvidenceSnapshot } from './estate-evidence.mjs';
import { recordBrowserPageErrors } from './browser-page-errors.mjs';
import { submitBrowserSession } from './browser-session-submission.mjs';
import { watchEstateExecution, acceptEstateObjective } from './estate-live-acceptance.mjs';
import { acceptanceEvidence, observeExecution, observeDelivery } from './acceptance-evidence.mjs';
import { recordSessionChecks, sampleBrowserFrames } from './browser-acceptance-evidence.mjs';

let input = ''; for await (const chunk of process.stdin) input += chunk;
const fixture = JSON.parse(input); input = '';
const origin = process.env.SFX_BROWSER_ORIGIN || fixture.endpoint;
const evidence = process.env.SFX_BROWSER_EVIDENCE;
if (!evidence) throw new Error('SFX_BROWSER_EVIDENCE_REQUIRED');
const request = JSON.parse(fs.readFileSync(process.env.SFX_BROWSER_OBSERVE_REQUEST, 'utf8'));
assert(request.object === 'capability' && request.operation === 'observe' && request.subject && request.input);
const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
fs.mkdirSync(evidence, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.SFX_BROWSER_EXECUTABLE, headless: true });
const context = await browser.newContext({ viewport: { width: 1600, height: 1200 } });
context.setDefaultTimeout(30000);
context.setDefaultNavigationTimeout(90000);
const page = await context.newPage();
const checks = [], consoleMessages = [], secrets = [fixture.password, fixture.evidenceToken].filter(Boolean);
const proof = acceptanceEvidence(evidence, { secrets: () => [fixture.identifier, ...secrets] });
const sessions = recordSessionChecks(page, proof);
const redact = value => [fixture.identifier, ...secrets].filter(Boolean).reduce((text, secret) => text.replaceAll(secret, '[private]'), String(value)).slice(0, 2000);
let logProcess, logText = '', logTruncated = false;
let logStatus, logExit;
if (fixture.logs) {
  secrets.push(fixture.logs.authorization);
  // Private stdin keeps SCM credentials out of argv. A bounded streaming curl
  // process can be stopped reliably even when the server leaves its body open.
  assert(/^https:\/\/[a-z0-9.-]+\.azurewebsites\.net\/api\/logstream$/.test(fixture.logs.url));
  assert(/^Basic [A-Za-z0-9+/=]+$/.test(fixture.logs.authorization));
  logProcess = spawn('curl', ['--config','-'], {windowsHide:true,stdio:['pipe','pipe','pipe']});
  logProcess.stdin.end(`url = "${fixture.logs.url}"\nheader = "Authorization: ${fixture.logs.authorization}"\nno-buffer\ninclude\nsilent\nshow-error\nfail\nconnect-timeout = 20\nmax-time = 300\n`);
  const retain = bytes => {if(logText.length+bytes.length<=4*1024*1024)logText+=bytes;else logTruncated=true;};
  logProcess.stdout.on('data',retain); logProcess.stderr.on('data',retain);
  logProcess.on('error',()=>{logTruncated=true;}); logProcess.on('close',code=>{logExit=code;});
}
const errors = recordBrowserPageErrors(page, () => currentStage);
page.on('console', message => consoleMessages.push(message.text()));
let currentStage, authentication, currentBoundary = 'session';
const authenticationProgress = state => {
  authentication = state;
  fs.writeFileSync(path.join(evidence, 'authentication.json'), JSON.stringify(state, null, 2));
};
const stage = (name, boundary = currentBoundary) => {
  currentStage = name; currentBoundary = boundary;
  fs.writeFileSync(path.join(evidence, 'progress.json'), JSON.stringify({ at: new Date().toISOString(), stage: name, boundary, checks }));
};
const record = name => { checks.push(name); stage(name); process.stderr.write('PASS ' + name + '\n'); };
const post = async (route, body, cookie) => {
  const response = await fetch(origin + route, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(145000),
    headers: { origin, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
  return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie') };
};
let cookie, runId, scene, samples = [], output, estateWatch, observed, delivery, sampler, pendingAdmission, login;
try {
  await proof.check('session', 'Anonymous refusal, sign-in and cookie custody', async () => {
    const anonymous = await post('/api/circuit/v1/runs', request);
    assert.equal(anonymous.status, 401); assert.equal(anonymous.body.disposition, 'SIGN_IN_REQUIRED');
    record('Anonymous Observe refused before admission');

    await page.goto(origin + '/circuit/login');
    await page.locator('#sign-in').waitFor({ state: 'visible' });
    await page.locator('#identifier').fill(fixture.identifier);
    await page.locator('#password').fill(fixture.password + '-wrong');
    stage('Waiting for wrong-password sign-in response');
    // Keep the host's identity deadline; distinguish a missing submission and a
    // failed transport from a POST that is still awaiting its response.
    const rejected = await submitBrowserSession(page, origin, { phase: 'wrong-password', onProgress: authenticationProgress });
    assert.equal(rejected.status(), 401); assert.equal((await rejected.json()).disposition, 'AUTHENTICATION_REJECTED');
    assert(!(await context.cookies()).some(c => c.name === '__Host-sfx-session'));
    record('Real wrong password refused without a cookie');

    await page.locator('#password').fill(fixture.password);
    stage('Waiting for successful sign-in response');
    const loginStarted = Date.now();
    const accepted = await submitBrowserSession(page, origin, { phase: 'valid-password', onProgress: authenticationProgress });
    login = await accepted.json();
    const loginCompleted = Date.now();
    assert.equal(accepted.status(), 200); assert.equal(login.disposition, 'AUTHENTICATED');
    assert(!Object.hasOwn(login, 'token'));
    await page.waitForURL(url => url.pathname === '/circuit/explorer');
    const session = (await context.cookies()).find(c => c.name === '__Host-sfx-session');
    assert(session && session.httpOnly && session.secure && session.sameSite === 'Strict' && session.path === '/');
    assert(!session.domain.startsWith('.'));
    secrets.push(session.value); cookie = `${session.name}=${session.value}`;
    if (fixture.sessionLifetimeSeconds !== undefined) {
      assert(Number.isInteger(fixture.sessionLifetimeSeconds) && fixture.sessionLifetimeSeconds > 0);
      const lifetime = fixture.sessionLifetimeSeconds * 1000, expiry = Date.parse(login.expiresAt);
      assert(expiry >= loginStarted + lifetime - 1000 && expiry <= loginCompleted + lifetime + 1000,
        'Issued browser session must have the release-configured lifetime');
      // Max-Age rounds down to seconds; allow transport time when comparing the cookie.
      assert(Math.abs(session.expires * 1000 - expiry) <= loginCompleted - loginStarted + 2000,
        'Browser cookie must retain the issued session expiry');
      record(`Browser session and cookie preserve ${fixture.sessionLifetimeSeconds}-second lifetime`);
    }
    assert(!(await page.evaluate(() => document.cookie)).includes(session.value));
    record('Real browser sign-in; __Host-, HttpOnly, Secure, Strict cookie; no script bearer');
  });
  delivery = await proof.check('delivery', 'Connect the independent observer', () => observeDelivery({ origin, cookie, evidence: proof }));

  stage('Reading the execution declaration snapshot', 'contract-read');
  const query = new URLSearchParams({ capabilityId: request.subject, namespaceId: request.namespace || 'sidefx:capabilities', scenarioId: request.subject });
  const sceneResponse = await fetch(origin + '/api/circuit/v1/scenario?' + query, { headers: { cookie } });
  assert.equal(sceneResponse.status, 200); scene = await sceneResponse.json();
  fs.writeFileSync(path.join(evidence, 'scene.json'), JSON.stringify(scene));
  const expectedSnapshot = process.env.SFX_EXPECTED_SNAPSHOT_DIGEST;
  if (expectedSnapshot && scene.snapshotDigest !== expectedSnapshot) throw Object.assign(new Error(
    `DECLARATION_SNAPSHOT_CHANGED: the scenario snapshot changed from ${expectedSnapshot} to ${scene.snapshotDigest} during the release`), { classification: 'changed-input' });
  stage('Preparing the live Explorer view', 'ui');
  await page.goto(origin + '/circuit/explorer?' + new URLSearchParams({ capability: request.subject, namespace: query.get('namespaceId'), scenario: request.subject, page: 'scenario-1' }));
  await page.locator('.component-hit').first().waitFor({ timeout: 90000 });
  await page.waitForFunction(() => document.querySelector('#identity')?.textContent.includes('Signed in as'));
  assert((await page.locator('#identity').textContent()).includes(fixture.identifier));
  await page.locator('#follow').check();
  await page.locator('#payload').fill(JSON.stringify(request.input, null, 2));
  sampler = await sampleBrowserFrames(page, proof);
  if (process.env.SFX_REQUIRE_ESTATE_CAPTURE === '1') {
    stage('Opening Estate before the fresh online execution');
    estateWatch = await watchEstateExecution({ context: page.context(), origin, cookie, directory: evidence });
    await page.bringToFront();
  }
  stage('Starting signed-in live Observe');
  pendingAdmission = page.waitForResponse(r => r.url() === origin + '/api/circuit/v1/runs' && r.request().method() === 'POST', { timeout: 90000 }).then(async admitted => {
    assert.equal(admitted.status(), 202); runId = (await admitted.json()).runId;
    observed = observeExecution({ origin, runId, cookie, evidence: proof });
    estateWatch?.admit(runId);
  });
  await proof.check('admission', 'One browser Observe submission', () => Promise.all([pendingAdmission, page.locator('#observe').click()]));
  stage('Observing the exact admitted run through its circuit event stream', 'execution');
  const execution = await observed.require(), run = execution.run; output = execution.output;
  stage('Checking completed Observe output against the release fixture');
  await proof.check('execution', 'Declared outcome', async () => {
    assert.equal(run.state, 'completed', 'Real Observe must complete successfully');
    if (process.env.SFX_EXPECTED_OUTCOME) assert.equal(output.disposition, process.env.SFX_EXPECTED_OUTCOME,
      'Real Observe disposition must match the declared outcome selected in the release fixture');
    assert(!JSON.stringify(output).includes('CELL_EXECUTION_FAILED'), 'Technical failure is not successful Observe');
  });
  await delivery.requireRun(runId);
  stage('Checking live operation, provider and outcome visibility', 'ui');
  await proof.check('ui', 'Explorer renders this observed execution', async () => {
    sampler.assertMounted();
    await sampler.waitFor(frames => frames.some(frame => frame.status.includes(runId) && / · (completed|failed|cancelled|timed-out)/.test(frame.status)));
    sampler.assertMounted(); await sampler.stop(); samples = sampler.frames;
    await page.screenshot({ path: path.join(evidence, 'observe.png'), fullPage: true });
    const current = samples.flatMap(s => s.current);
    assert(current.some(n => n.kind === 'provider'), 'A real provider must receive the dot while live');
    // A sub-frame operation need not be sampled under the dot. Its owning step
    // must stay visibly busy throughout a provider call, as the viewer contract
    // specifies; receipt-prefix verification covers the shorter transitions.
    assert(samples.some(s => s.busy.some(id => id.startsWith('operation:'))), 'Owning execution step must remain visibly active');
    assert(samples.some(s => s.busy.some(id => id.startsWith('call:'))), 'Owning port call must remain visibly active');
    assert(current.some(n => n.kind === 'variant'), 'An exact declared outcome must receive the dot');
    assert(samples.every(s => !s.mode.includes('REPLAY')), 'Live acceptance cannot use replay');
  });
  stage('Checking browser run attribution', 'session');
  await proof.check('session', 'Admission belongs to the signed-in principal', async () => {
    const attribution = await page.evaluate(async () => {
      const response = await fetch('/api/circuit/v1/session/runs?scope=admitted', { signal: AbortSignal.timeout(145000) });
      return { status: response.status, body: await response.json() };
    });
    const attributionEvidence = { status: attribution.status, disposition: attribution.body?.disposition ?? null,
      principalMatched: attribution.body?.principalId === login.principalId,
      runMatched: attribution.body?.runs?.some(r => r.runId === runId) === true };
    fs.writeFileSync(path.join(evidence, 'run-attribution.json'), JSON.stringify(attributionEvidence, null, 2));
    if (attribution.status !== 200) throw Object.assign(new Error('Admission attribution unavailable: ' + JSON.stringify(attributionEvidence)),
      { classification: [502, 503, 504].includes(attribution.status) ? 'dependency-unavailable' : 'product' });
    assert(attributionEvidence.principalMatched && attributionEvidence.runMatched, JSON.stringify(attributionEvidence));
  });
  record('Signed-in browser Observe completes with live operation/provider/outcome visits and principal attribution');
  if (estateWatch) {
    stage('Checking fresh live Estate parent/child membership', 'ui');
    await proof.check('ui', 'Estate exact parent and child membership', () => estateWatch.verify(run)); await estateWatch.close(); estateWatch = null;
    record('Fresh online parent and nested child appear in Estate, including observed visibility while executing');
    stage('Submitting the exact MSFT objective from Estate and verifying its NodePlatform nested circuit');
    await acceptEstateObjective({ context, origin, cookie, directory: path.join(evidence, 'estate-objective') });
    record('Estate MSFT objective invokes resolve-equity-market-price-evidence-v2 through the captured NodePlatform mechanic and renders both circuits');
  }

  if (process.env.SFX_REQUIRE_DURABLE_RUNS === '1') {
    stage('Reading estate evidence completion before restart', 'retention');
    const snapshot = await proof.check('retention', 'Estate confirms exact-run completion before restart', () => estateEvidenceSnapshot(origin, runId, {
      principalId: login.principalId, token: fixture.evidenceToken, write: proof.write }));
    fs.writeFileSync(path.join(evidence, 'durable-before.json'), JSON.stringify(snapshot, null, 2));
    record('Estate reports complete trace and sealed material before restart');
  }

  stage('Checking browser sign-out', 'session');
  await proof.check('session', 'Sign-out and revoked cookie refusal', async () => {
    let logoutStatus;
    const onLogout = response => { if (response.url() === origin + '/api/circuit/v1/session/logout') logoutStatus = response.status(); };
    page.on('response', onLogout);
    // The page also has a long-lived SSE response; do not wait for network idle.
    await page.locator('#identity button').click({ timeout: 15000, noWaitAfter: true });
    stage('Sign-out click completed; awaiting signed-out UI');
    await page.waitForURL(url => url.pathname === '/circuit/login', { timeout: 145000 });
    page.off('response', onLogout);
    assert.equal(logoutStatus, 200, 'Sign-out transport must confirm success');
    stage('Signed-out UI confirmed; checking cookie removal');
    assert(!(await context.cookies()).some(c => c.name === '__Host-sfx-session'));
    stage('Checking revoked cookie rejection');
    const revoked = await post('/api/circuit/v1/runs', request, cookie);
    assert.equal(revoked.status, 401); assert.equal(revoked.body.disposition, 'SESSION_ENDED');
    record('Sign-out revokes the real session; replayed cookie cannot Observe');
  });

  if (process.env.SFX_BROWSER_VERIFY_CLI === '1') {
    stage('Checking installed CLI');
    const cli = spawn(process.execPath, [fileURLToPath(new URL('../sfx-api/live-auth-test.mjs', import.meta.url))], {
      windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'], env: process.env });
    let stdout = '', stderr = ''; cli.stdout.on('data', d => stdout += d); cli.stderr.on('data', d => stderr += d);
    cli.stdin.end(JSON.stringify(fixture));
    const code = await new Promise((resolve, reject) => { cli.on('error', reject); cli.on('close', resolve); });
    assert.equal(code, 0, 'Installed CLI authentication regression');
    for (const secret of secrets) assert(!(stdout + stderr).includes(secret), 'Private value in CLI output');
    fs.writeFileSync(path.join(evidence, 'cli.json'), stdout);
    record('Installed CLI login/whoami/logout regression passed');
  }
  stage('Checking browser JavaScript errors collected during the session');
  await proof.check('ui', 'No browser JavaScript errors', async () => assert.equal(errors.count, 0, 'Browser JavaScript errors'));
  const captured = JSON.stringify(delivery.records);
  for (const secret of secrets) assert(!(captured + consoleMessages.join('\n') + JSON.stringify(output)).includes(secret), 'Private value in observable material');
  record('No password or bearer in browser console, run output or observer testimony');
  // Disclosure in any host output obtained is a failure. Whether a complete live
  // sample could be obtained depends on SCM log transport, so an incomplete
  // sample is recorded as omitted scope; the controlled redaction canaries in
  // verify-identity-session.mjs are the required disclosure check.
  let logOmitted = fixture.logsUnavailable ? `log access unavailable: ${fixture.logsUnavailable}` : logProcess ? null : 'not requested';
  if (logProcess) {
    for (const secret of secrets) assert(!logText.includes(secret), 'Private acceptance value in server logs');
    assert(!/Bearer\s+[A-Za-z0-9+/_=-]{24,}/.test(logText), 'Bearer-like credential in server logs');
    if (fixture.logs) logStatus = Number(logText.match(/HTTP\/[\d.]+ (\d+)/)?.[1]);
    logOmitted = logTruncated ? 'sample exceeded its retention bound' : logText.length <= 100 ? 'no log sample received'
      : fixture.logs && (logStatus !== 200 || (logExit !== undefined && logExit !== 0)) ? `log stream HTTP ${logStatus ?? 'unknown'}`
      : !logText.includes('STAGING_GATEWAY_READY') ? 'sample lacks the host startup marker' : null;
    if (!logOmitted) record('Azure log sample contains no acceptance password/session bearer or bearer-like credential');
  }
  if (logOmitted) process.stderr.write(`OMITTED live Azure log disclosure scan: ${logOmitted}\n`);
  const receipt = { checkedAt: new Date().toISOString(), origin, runId, sceneDigest: scene.snapshotDigest,
    checks, errors: errors.snapshot(redact), sampleCount: samples.length, visited: [...new Set(samples.flatMap(s => s.current.map(n => n.id)))],
    serverLogCheck: { performed: !logOmitted, omitted: logOmitted, httpStatus:logStatus, actualHostOutput:logText.includes('STAGING_GATEWAY_READY'), sampledCharacters: logText.length, truncated: logTruncated, rawLogsRetained: false },
    basis: 'Real identity session and fresh capability execution through product browser UI; no response mocks or replay overrides' };
  fs.writeFileSync(path.join(evidence, 'browser-receipt.json'), JSON.stringify(receipt, null, 2));
  process.stdout.write(JSON.stringify(receipt));
} catch (error) {
  error.boundary ??= currentBoundary;
  await pendingAdmission?.catch(() => {});
  await observed?.done;
  proof.failure(error, { stage: currentStage, checks, runId,
    error: error.name, message: redact(error.message), authentication, pageErrors: errors.snapshot(redact).map(detail => detail.message),
    pageErrorCount: errors.count, pageErrorDetails: errors.snapshot(redact) });
  process.stderr.write(`BROWSER_ACCEPTANCE_FAILED after ${checks.length} checks (${error.name}); private diagnostic retained\n`);
  process.exitCode = 1;
} finally {
  await observed?.done;
  await sampler?.stop(); await sessions.close(); await delivery?.close();
  await estateWatch?.close().catch(() => {});
  if (cookie) try { await post('/api/circuit/v1/session/logout', {}, cookie); } catch {}
  logProcess?.kill();
  await browser.close();
}
