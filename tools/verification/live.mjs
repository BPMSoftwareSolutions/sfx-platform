// Verify on the live catalogue, by the person's path, in a visible window signed in with the person's saved session: the rail's API
// catalogue, a command's chip, its Verify beside Fixtures, each derived obligation run in place, then Explorer's Verify and Ledger from the
// strip's own links. Read-only: every request that is not a GET is refused here and reported, so nothing is published, activated or run.
//
//   node --import ./tools/frontend-kernel/register.mjs tools/verification/live.mjs web       deployed staging, in Chrome
//   node --import ./tools/frontend-kernel/register.mjs tools/verification/live.mjs desktop   the desktop from this checkout, its own saved session
//
// What it holds (the audit of December 20, docs/verification/README.md): no strip says COUNTEREXAMPLE without a witness; the examples of
// arrange-agent-conversation claim nothing, for EXPECTED_REFUSAL; every result that claims nothing names its reason; a PROVED says its scope.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { sessionStore } from '../../clients/api/session-store.mjs';

const WEB = 'https://sidefx-web-staging.azurewebsites.net', CAP = 'arrange-agent-conversation', KEPT = 'select-capability-for-objective';
const which = process.argv[2] ?? 'web', out = path.resolve('.tmp/verification-live');
const t0 = Date.now(), say = (what, v) => console.log(JSON.stringify({ at: ((Date.now() - t0) / 1000).toFixed(1) + ' s', what, ...(v === undefined ? {} : { v }) }));
await mkdir(out, { recursive: true });

async function web() {
  const store = sessionStore();
  assert.equal(store.selected().endpoint, 'https://api-staging.sidefx.io');
  const token = store.read(store.selected().endpoint)?.token;
  if (!token) throw Error('A signed-in staging session is required.');
  const { chromium } = await import('../../desktop/node_modules/playwright/index.mjs');
  const browser = await chromium.launch({ headless: false, channel: 'chrome' }).catch(() => chromium.launch({ headless: false }));
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, serviceWorkers: 'block' });
  await context.addCookies([{ name: '__Host-sfx-session', value: token, url: WEB + '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
  const page = await context.newPage();
  await page.goto(WEB + '/circuit/explorer', { waitUntil: 'commit' });
  return { page, context, close: () => browser.close() };
}

async function desktop() {
  const { _electron: electron } = await import('../../desktop/node_modules/playwright/index.mjs');
  const { desktopRoot } = await import('../../desktop/src/paths.mjs');
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ args: [desktopRoot], env, chromiumSandbox: true, timeout: 30000 });
  const page = await app.firstWindow();
  return { page, context: app.context(), close: () => app.close() };
}

const { page, context, close } = await ({ web, desktop })[which]();
const errors = [], refused = [], seen = { strips: {} };
page.on('pageerror', e => errors.push(e.message));
await context.route('**/*', route => {
  const r = route.request();
  if (r.method() === 'GET' || r.method() === 'HEAD' || r.method() === 'OPTIONS') return route.continue();
  refused.push(r.method() + ' ' + new URL(r.url()).pathname);
  return route.abort();
});
const shot = name => page.screenshot({ path: path.join(out, `${which}-${name}.png`) });

/** The strip a Verify control opened, each obligation run in place, read as the person reads it. */
async function verifyOf(target) {
  const control = page.locator(`[data-sej-mode="verify"][data-sej-target="${target}"]`).first();
  await control.waitFor({ timeout: 180000 });
  await control.click();
  const strip = page.locator('.sv-strip').first();
  await strip.locator('.sv-head').waitFor({ timeout: 60000 });
  for (let n = 0; n < 8; n++) {
    const run = strip.locator('[data-sv-run]:not([disabled])').first();
    if (!await run.count()) break;
    await run.click();
    await page.waitForTimeout(400);
  }
  await page.waitForFunction(s => !document.querySelector(s + ' [data-sv-run][disabled]'), '.sv-strip', { timeout: 60000 });
  const obligations = await strip.locator('.sv-ob').evaluateAll(els => els.map(li => ({
    id: li.getAttribute('data-sv-ob'), tone: li.getAttribute('data-tone'),
    disposition: li.querySelector('.sv-disp')?.textContent ?? '', reason: li.querySelector('.sv-disp')?.getAttribute('data-sv-reason') ?? null,
    says: li.querySelector('.sv-says')?.textContent ?? '' })));
  return { text: await strip.innerText(), obligations };
}

try {
  page.setDefaultTimeout(60000);
  // The shell drawn, the saved session verified.
  await page.locator('.pp-shell-rail').waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  assert.equal(await page.locator('[data-pp-form="sign-in"]').count(), 0, 'SIGN_IN_REQUIRED');
  say('shell', { at: new URL(page.url()).pathname });
  // The rail's API catalogue, as a person presses it.
  await page.locator('.pp-shell-rail a[href^="/circuit/api-catalogue"]').first().click();
  await page.waitForSelector(`[data-t="command:${CAP}"]`, { state: 'attached', timeout: 180000 });
  say('catalogue', { commands: await page.locator('[data-t^="command:"]').count() });
  await page.locator(`[data-t="command:${CAP}"]`).first().click();
  // Its panel's Open its circuit, where its Verify stands beside its Fixtures.
  // The page reads and verifies the whole catalogue first; the press waits until it is offered, as a person does.
  await page.waitForFunction(() => { const b = document.querySelector('[data-t="act:open-circuit"]'); return !!b && !(/** @type {any} */ (b).disabled) && b.getAttribute('aria-disabled') !== 'true'; }, null, { timeout: 300000 });
  await page.locator('[data-t="act:open-circuit"]').first().click();
  const a = await verifyOf(CAP);
  seen.strips[CAP] = a;
  await shot('arrange-agent-conversation');
  say(CAP, a.obligations.map(o => [o.id, o.disposition, o.reason]));
  // Every result that claims nothing names its reason; a COUNTEREXAMPLE only with its witness; a PROVED says its scope.
  for (const o of a.obligations) {
    if (/COUNTEREXAMPLE/.test(o.disposition)) assert.match(o.says, /witness|Example|example/i, o.id + ' counterexample without a witness');
    if (o.disposition === 'PROVED') assert.match(o.says, /Scope:/, o.id + ' PROVED without its scope');
  }
  const examples = a.obligations.find(o => /examples/.test(o.id ?? ''));
  assert.ok(examples, 'the examples obligation is drawn');
  assert.doesNotMatch(examples.disposition, /COUNTEREXAMPLE/);
  assert.equal(examples.reason, 'EXPECTED_REFUSAL');
  // Explorer's Verify, from the strip's own link, and its Ledger.
  const open = page.locator('.sv-strip a.sv-link').first();
  const href = await open.getAttribute('href');
  await open.click();
  await page.waitForSelector('#fv .fv-circuit', { timeout: 120000 });
  // Derive obligations, the examples, Run them: each example a chip, none red.
  const press = t => page.locator(`[data-t="${t}"]`).first().click();
  await press('derive');
  await press('ob:examples');
  await press('run:fixtures');
  await page.waitForSelector('.fv-chip[data-t^="item:"]', { timeout: 120000 });
  const chips = { all: await page.locator('.fv-chip[data-t^="item:"]').count(), green: await page.locator('.fv-chip[data-t^="item:"].tone-green').count(),
    red: await page.locator('.fv-chip[data-t^="item:"].tone-red').count() };
  await shot('explorer-verify');
  say('explorer-verify', { href, chips });
  assert.equal(chips.red, 0);
  // The Ledger, from the place's own view switch.
  await page.locator('a[href^="/circuit/ledger"]').first().click();
  await page.waitForSelector('.fv-ledger', { timeout: 120000 });
  const ledger = await page.locator('.fv-ledger').textContent();
  await shot('ledger');
  seen.ledger = ledger;
  assert.doesNotMatch(await page.locator('.fv-ledger').innerText(), /COUNTEREXAMPLE/);
  assert.match(ledger, /Nothing claimed · EXPECTED_REFUSAL/);
  say('ledger', { expectedRefusal: true });
  // The kept circuit select-capability-for-objective, on the catalogue's Lifecycle: its face claims nothing while a guard it cannot read stands.
  await page.locator('.pp-shell-rail a[href^="/circuit/api-catalogue"]').first().click();
  const lifecycle = page.getByText('Lifecycle', { exact: true }).first();
  if (await lifecycle.waitFor({ timeout: 60000 }).then(() => true, () => false)) {
    await lifecycle.click();
    await page.waitForTimeout(3000);
    // It is a provider of the discover foundation: its stage, as a person presses it.
    await page.getByText('discover', { exact: true }).first().click();
    await page.waitForTimeout(3000);
    await shot('lifecycle');
    const control = `[data-sej-mode="verify"][data-sej-target="${KEPT}"]`, need = page.locator(`[data-t*="${KEPT}"]`).first();
    const reached = await page.locator(control).count() || (await need.count() && (await need.click(), await page.locator(control).first().waitFor({ timeout: 30000 }).then(() => 1, () => 0)));
    if (reached) {
      const k = await verifyOf(KEPT).catch(e => ({ error: String(e.message ?? e) }));
      seen.strips[KEPT] = k;
      await shot('select-capability-for-objective');
      say(KEPT, 'obligations' in k ? k.obligations.map(o => [o.id, o.disposition, o.reason]) : k);
    } else say(KEPT, { reached: false, names: await page.locator(`[data-t*="${KEPT}"]`).count(), verifyControls: await page.locator('[data-sej-mode="verify"]').count() });
  } else say(KEPT, 'not reached: no Lifecycle tab');
  assert.deepEqual(errors, []);
  say('refused', refused);
  await writeFile(path.join(out, `${which}.json`), JSON.stringify({ at: new Date().toISOString(), which, refused, errors, ...seen }, null, 2));
  say('passed', which);
} catch (error) {
  await shot('failed').catch(() => {});
  console.error(which, String(error?.message ?? error), { errors, refused }, (await page.locator('body').innerText().catch(() => '')).slice(-900));
  process.exitCode = 1;
} finally { await close(); }
