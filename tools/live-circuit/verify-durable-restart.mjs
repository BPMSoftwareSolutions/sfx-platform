// Re-authenticate the same owner and reopen the existing run; never submit Observe.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { durableSnapshot } from './durable-snapshot.mjs';
import { verifyDefaultSceneView } from './acceptance-scene.mjs';
import { acceptanceEvidence } from './acceptance-evidence.mjs';
import { recordSessionChecks } from './browser-acceptance-evidence.mjs';
import { submitBrowserSession } from './browser-session-submission.mjs';
let input = ''; for await (const chunk of process.stdin) input += chunk;
const fixture = JSON.parse(input); input = '';
const directory = process.env.SFX_BROWSER_EVIDENCE, origin = fixture.endpoint;
const before = JSON.parse(fs.readFileSync(path.join(directory, 'browser/durable-before.json')));
const scene = JSON.parse(fs.readFileSync(path.join(directory, 'browser/scene.json')));
const restart = JSON.parse(fs.readFileSync(path.join(directory, 'restart.json')));
const request = JSON.parse(fs.readFileSync(path.join(directory, 'observe-request.json')));
assert(restart.bootId && restart.previousBoot && restart.bootId !== restart.previousBoot);
const { chromium } = await import(pathToFileURL(process.env.SFX_BROWSER_TEST_MODULE).href);
const browser = await chromium.launch({ executablePath: process.env.SFX_BROWSER_EXECUTABLE, headless: true });
const context = await browser.newContext({ viewport: { width: 1600, height: 1200 } });
const page = await context.newPage(); let admissions = 0, cookie;
const proof = acceptanceEvidence(path.join(directory, 'durable'), { secrets: () => [fixture.identifier, fixture.password, cookie?.split('=').slice(1).join('=')] });
const sessions = recordSessionChecks(page, proof);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
page.on('request', r => { if (r.method() === 'POST' && new URL(r.url()).pathname === '/api/circuit/v1/runs') admissions++; });
try {
  await proof.check('session', 'Same owner signs in to reopen the original run', async () => {
    const selected = origin + '/circuit/explorer?' + new URLSearchParams({ capability: request.subject, namespace: request.namespace,
      scenario: request.subject, page: 'scenario-1', run: before.runId });
    await page.goto(selected);
    await page.waitForURL(url => url.pathname === '/circuit/login', { timeout: 145000 });
    assert.equal(await page.locator('#observe-resume').count(), 0);
    assert.equal(await page.locator('#observe').count(), 0);
    const loginUrl = new URL(page.url());
    assert.equal(new URL(loginUrl.searchParams.get('return'), origin).searchParams.get('run'), before.runId);
    await page.locator('#identifier').fill(fixture.identifier);
    await page.locator('#password').fill(fixture.password);
    const login = await submitBrowserSession(page, origin, { phase: 'durable', onProgress: value => proof.write('authentication.json', value) });
    assert.equal(login.status(), 200);
    const session = (await context.cookies()).find(c => c.name === '__Host-sfx-session'); assert(session);
    cookie = session.name + '=' + session.value;
  });
  // The exact retained-run routes enforce owner authorization and prove custody.
  // Enumerating this owner's entire history adds an unrelated, growing read to
  // the release transaction; it is not evidence that this run survived.
  const after = await proof.check('retention', 'Same exact run after confirmed restart', async () => {
    const snapshot = await durableSnapshot(origin, before.runId, cookie, { write: proof.write });
    proof.write('snapshot.json', snapshot);
    assert.deepEqual(snapshot, before, 'Every captured event, graph and output must survive the restart');
    return snapshot;
  });
  const defaultView = await proof.check('ui', 'Browser reopens the retained run without execution', async () => {
    await page.waitForFunction(() => /API run .* · completed/.test(document.querySelector('#observe-status')?.textContent ?? ''), null, { timeout: 145000 });
    assert.equal(new URL(page.url()).searchParams.get('run'), before.runId);
    await page.waitForFunction(() => document.querySelector('#run-report')?.textContent.includes('Evidence persistence: complete.') &&
      !document.querySelector('#run-report')?.textContent.includes('No retained API output'), null, { timeout: 90000 });
    const view = await verifyDefaultSceneView(page, scene);
    assert.equal(await page.locator('#observe-resume').isVisible(), false);
    assert.equal(admissions, 0, 'Reopening retained evidence must not re-execute');
    assert.deepEqual(errors, []);
    await page.screenshot({ path: path.join(directory, 'durable-after-restart.png'), fullPage: true });
    return view;
  });
  fs.writeFileSync(path.join(directory, 'durable-restart.json'), JSON.stringify({ checkedAt: new Date().toISOString(),
    ...after, previousBoot: restart.previousBoot, bootId: restart.bootId, admissions, browserErrors: errors,
    defaultView, sceneDigest: scene.snapshotDigest,
    checks: ['401 offers sign-in instead of Resume', 'sign-in returns to original run', 'same owner reads the exact retained run', 'complete SQL capture', 'all event identities and bytes match', 'graph and output match', 'browser displays retained output', 'default view matches declared projections', 'no new execution'] }, null, 2));
  console.log('Same owner reopened the same SQL run after restart; events, graph and output identical; no new execution.');
} catch (error) {
  proof.failure(error, { runId: before.runId, admissions, browserErrors: errors }); throw error;
} finally {
  await sessions.close();
  if (cookie) await fetch(origin + '/api/circuit/v1/session/logout', { method: 'POST', headers: { origin, cookie, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(90000) }).catch(() => {});
  await browser.close();
}
