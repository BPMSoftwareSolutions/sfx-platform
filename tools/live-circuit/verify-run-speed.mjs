// Explicit live acceptance. Sends one reference turn in the selected app only with --admit.
// node tools/live-circuit/verify-run-speed.mjs web|desktop (--admit | --conversation ID) output.json [signed executable] [--explorer] [--minimize]
// --explorer follows a chip after completion. --link-only checks navigation as soon as links appear.
import { chromium, _electron } from '../../desktop/node_modules/playwright/index.mjs';
import { sessionStore } from '../../clients/api/session-store.mjs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// --conversation ID reopens an existing turn without sending anything.
const [client, consent, ...args] = process.argv.slice(2);
const conversation = consent === '--conversation' ? args.shift() : null;
const [output, executablePath] = args.filter(a => !a.startsWith('--'));
if (!['web','desktop'].includes(client) || (consent !== '--admit' && !conversation) || !output) throw Error('Choose app, --admit and a fresh output path');
const web = 'https://sidefx-web-staging.azurewebsites.net';
const report = { client, source: client === 'web' ? web : executablePath ? 'packaged' : 'checkout', reads: [], frames: [], runs: [] };
await writeFile(output, JSON.stringify(report), { flag: 'wx' });
let browser, page, start;
const elapsed = () => Date.now() - start;
try {
  if (client === 'web') {
    const store = sessionStore(), { endpoint } = store.selected();
    if (endpoint !== 'https://api-staging.sidefx.io') throw Error('Expected staging');
    browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
    const context = await browser.newContext();
    await context.addCookies([{ name: '__Host-sfx-session', value: store.read(endpoint).token, url: web + '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
    page = await context.newPage();
    report.release = (await (await fetch(web + '/healthz')).json()).release;
  } else {
    const profile = await mkdtemp(join(tmpdir(), 'sfx-speed-'));
    const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_DESKTOP_DOWNLOADS: profile };
    delete env.ELECTRON_RUN_AS_NODE;
    delete env.ELECTRON_DISABLE_SANDBOX;
    browser = await _electron.launch({ executablePath, args: executablePath ? [] : [fileURLToPath(new URL('../../desktop', import.meta.url))], env, chromiumSandbox: true, timeout: 90000 });
    page = await browser.firstWindow();
    await page.waitForURL(url => url.protocol === 'http:', { timeout: 90000 });
    if (args.includes('--minimize')) await browser.evaluate(({ BrowserWindow }) => {
      for (const win of BrowserWindow.getAllWindows()) win.minimize();
    });
    report.release = await browser.evaluate(({ app }) => app.getVersion());
  }
  report.sessionChecks = [];
  page.on('response', r => {
    if (/\/session$/.test(new URL(r.url()).pathname)) report.sessionChecks.push(r.status());
  });
  await page.goto((client === 'web' ? web : new URL(page.url()).origin) + '/circuit/agent' + (conversation ? '?conversation=' + encodeURIComponent(conversation) : ''), { timeout: 180000 });
  page.on('response', async r => {
    const path = new URL(r.url()).pathname;
    if (path === '/workspace/runs' && r.request().method() === 'POST') {
      report.admissionStatus = r.status();
      await writeFile(output, JSON.stringify(report, null, 2));
    }
    if (path.startsWith('/workspace/circuit')) report.reads.push({ path, status: r.status(), headersMs: elapsed() });
    if (path === '/workspace/runs' && r.request().method() === 'POST') {
      const body = await r.json().catch(() => null);
      if (body?.runId) {
        report.runs.push({ id: body.runId, admittedMs: elapsed() });
        await writeFile(output, JSON.stringify(report, null, 2));
      }
    }
  });
  const verified = page.getByText('Session verified', { exact: true }).first();
  for (let attempt = 0; ; attempt++) {
    try {
      await verified.waitFor({ timeout: 90000 });
      break;
    } catch (error) {
      // No prompt has been submitted at this point. Never retry an admission.
      if (attempt >= 2 || page.isClosed()) throw error;
      report.startupReloads = attempt + 1;
      await page.reload({ timeout: 180000 });
    }
  }
  if (!conversation) await page.locator('#ca-prompt').fill("What's MSFT market price today?", { timeout: 180000 });
  report.started = new Date().toISOString();
  start = Date.now();
  report.mode = conversation ? 'reopen' : 'new turn';
  await writeFile(output, JSON.stringify(report, null, 2));
  if (!conversation) await page.locator('[data-t="act:send"]').click({ timeout: 90000 });
  const summary = page.locator('.ca-turn-run summary').first();
  await summary.waitFor({ timeout: 360000 });
  if (!await page.locator('.ca-turn-run details[open]').count()) await summary.click();
  let retried = false;
  let previous = '', stable = 0;
  while (elapsed() < 1200000) {
    const state = await page.evaluate(() => {
      const box = document.querySelector('.ca-turn-run'), drawing = box?.querySelector('.ca-circuit');
      return { run: drawing?.getAttribute('data-t'), chips: [...(drawing?.querySelectorAll('g.chip') ?? [])].map(c =>
        [c.getAttribute('data-t'), c.getAttribute('class'), !c.classList.contains('end-unread') && !!c.querySelector('svg')]),
        status: box?.querySelector('[role=status]')?.textContent ?? '', busy: !!document.querySelector('.ca-pending, [data-t="act:stop"]'),
        open: !!box?.querySelector('details[open]') };
    });
    if (!state.open && await page.locator('.ca-turn-run summary').first().isVisible())
      await page.locator('.ca-turn-run summary').first().click();
    const again = page.locator('.ca-turn-run [data-t^="again:"]').first();
    if (!retried && state.status && await again.isVisible()) {
      retried = true;
      report.redrawMs = elapsed();
      await again.click();
    }
    const key = JSON.stringify(state);
    if (previous !== key) {
      previous = key;
      report.frames.push({ ms: elapsed(), ...state });
      await writeFile(output, JSON.stringify(report, null, 2));
      stable = 0;
    }
    if (args.includes('--link-only') && state.chips.length > 1) break;
    if (state.chips.length && state.chips.every(c => c[2]) && !state.busy && !state.status && ++stable >= 12) { report.complete = true; break; }
    await page.waitForTimeout(500);
  }
  if (args.includes('--explorer') || args.includes('--link-only')) {
    const links = page.locator('.ca-turn-run .ca-circuit').first().locator('a.chip-explore');
    const hrefs = await links.evaluateAll(nodes => nodes.map(n => n.getAttribute('href')));
    const frame = report.frames.at(-1);
    if (!hrefs.length || hrefs.length !== frame.chips.length) throw Error('Missing Explorer links');
    for (const [index, href] of hrefs.entries()) {
      const url = new URL(href, page.url());
      if (url.pathname !== '/circuit/explorer' || 'chip:' + url.searchParams.get('capability') !== frame.chips[index][0]
          || 'circuit:' + url.searchParams.get('run') !== frame.run) throw Error('Wrong Explorer selection');
    }
    const index = hrefs.findIndex(h => new URL(h, page.url()).searchParams.has('child'));
    const child = links.nth(Math.max(0, index));
    const target = new URL(await child.getAttribute('href'), page.url());
    report.explorer = { links: hrefs.length, readsBeforeClick: report.reads.length, requested: Object.fromEntries(target.searchParams) };
    await writeFile(output, JSON.stringify(report, null, 2));
    const opened = client === 'desktop' ? browser.waitForEvent('window', { timeout: 5000 }).catch(() => null) : null;
    await child.click();
    const destination = (await opened) ?? page;
    await destination.waitForURL(u => u.pathname === '/circuit/explorer', { timeout: 90000 });
    const nodes = destination.locator('#region-console .cm-nodes > .cm-n');
    await nodes.first().waitFor({ timeout: 240000 });
    const actual = new URL(destination.url()).searchParams;
    report.explorer.selected = Object.fromEntries(actual);
    report.explorer.nodes = await nodes.count();
    for (const [key, value] of target.searchParams) if (actual.get(key) !== value) throw Error('Explorer lost ' + key);
    if (report.runs.length && conversation) throw Error('Navigation admitted a run');
  }
  if (!args.includes('--link-only') && (!report.complete || (!conversation && !report.runs.length) || !report.reads.some(r => r.path.endsWith('/drawing') && r.status === 200))) throw Error('Inspect the recorded frames and reads');
} finally {
  await writeFile(output, JSON.stringify(report, null, 2));
  await browser?.close();
}
