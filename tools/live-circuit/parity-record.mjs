// Record what each app's real pages show of the one navigation, the parity check's facts, under the observed contract
// (live-circuit/circuit/shell/contracts/observed.schema.json), and hold them to what the navigation says
// (shell-parity.mjs). One observation helper for both apps: each observed page is opened signed in, then with the
// palette open, then signed out, and every data-pp-* mark the shell draws is read back (observe()). It reads only
// published reads through the saved `sfx login` session, and never prints the session's bearer. It opens no page that
// admits a run, signs nobody out (signed out is a second window with no session) and writes nothing to the workspace.
//   node tools/live-circuit/parity-record.mjs web [origin]   the deployed web app (default sidefx-web-staging), or this
//                                                           checkout's web image served by its gateway at a local origin
//   node tools/live-circuit/parity-record.mjs desktop        the desktop app from this checkout (desktop/)
// It writes docs/app-parity/observed/<client>.json and exits 1 when a cell does not hold, naming each one.
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium, _electron as electron } from '../../desktop/node_modules/playwright/index.mjs';
import { OBSERVED, observe, observedOf, expectedOf, cellsOf, subjectOf } from '../../live-circuit/circuit/shell-parity.mjs';
import { sessionStore } from '../../clients/api/session-store.mjs';

const root = new URL('../../', import.meta.url);
const nav = JSON.parse(await readFile(new URL('live-circuit/circuit/shell/data/navigation.json', root), 'utf8'));
const [client, given] = process.argv.slice(2);
if (!['web', 'desktop'].includes(client)) throw new Error('Expected web or desktop');
const WEB = given ?? 'https://sidefx-web-staging.azurewebsites.net', API = 'https://api-staging.sidefx.io';
// A local origin is this checkout's web image, served by its own gateway (deploy/frontend/gateway.mjs) under a
// certificate of its own, against api-staging.
const LOCAL = ['localhost', '127.0.0.1'].includes(new URL(WEB).hostname);
const commitOf = () => execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root }).toString().trim()
  + (execFileSync('git', ['status', '--porcelain', '--untracked-files=no', '--', 'live-circuit', 'desktop', 'deploy'], { cwd: root }).toString().trim() ? ' (uncommitted)' : '');
const store = sessionStore(), { endpoint } = store.selected();
if (endpoint !== API) throw new Error(`The saved sfx login session is for ${endpoint}, not ${API}`);
const token = store.read(endpoint)?.token;
if (!token) throw new Error('No saved sfx login session: run sfx login first');

// Where each fact is read in the page, as text.
const WHERE = {
  title: 'the window title', list: 'the list: data-pp-list, data-pp-list-fresh', fold: 'the list\'s tab and pin: data-pp-list-tab, data-pp-list-pin', bar: 'the shell bar: data-pp-bar', places: 'the rail: data-pp-place, data-pp-group',
  current: 'the rail: the place with aria-current', trail: 'the trail: data-pp-step, and data-pp-command where trail',
  switch: 'the trail: data-pp-view', strip: 'the run strip: data-pp-strip, data-pp-control',
  theme: 'the bar: data-pp-command theme, data-pp-theme', account: 'the bar: data-pp-bar account, data-pp-command where account',
  status: 'the status bar: data-pp-status', sheet: 'signed out: data-pp-sheet', dock: 'the dock, opened with its keys: data-pp-dock, data-pp-panel, and the bar\'s Agent',
};
const whereOf = fact => WHERE[fact] ?? (fact.startsWith('place-') ? 'the rail: data-pp-place'
  : fact.startsWith('section-') ? 'the sections: data-pp-section' : 'signed in, palette open, signed out: data-pp-command, data-pp-where, data-pp-keys');
const settle = { 'estate-foundry': '.fy-surface .fy-app', explorer: '[data-pp-strip]', experience: 'body:has([data-pp-strip]) [data-slot=page][aria-busy=false]', ontology: '.wb-surface .app:not([aria-busy])', 'api-catalogue': '.wb-surface .app:not([aria-busy])', agent: '.ca-surface .ca-root:not([aria-busy])', 'run-analysis': '.ra-surface .ra-root:not([aria-busy])' };
const palette = nav.commands.find(c => c.id === 'palette').keys.pc.replace(/^Ctrl /, 'Control+');
const agent = nav.commands.find(c => c.id === 'agent').keys.pc.replace(/^Ctrl /, 'Control+');

// One page, signed in: the shell and the page's own marks once drawn, the title, then the palette over it.
async function signedIn(page, id) {
  await page.waitForSelector('[data-pp-bar]', { timeout: 120000 });
  await page.waitForSelector(settle[id], { timeout: 120000 }).catch(() => null);
  await page.waitForTimeout(1500);
  // The agent's dock, opened by its keys as a person opens it; it stays open as the next page opens.
  if (!(await page.$('[data-pp-dock]'))) { await page.keyboard.press(agent); await page.waitForSelector('[data-pp-dock]', { timeout: 10000 }).catch(() => null); }
  const on = await page.evaluate(observe), title = await page.title();
  await page.keyboard.press(palette);
  await page.waitForSelector('[data-pp-where="palette"]', { timeout: 10000 }).catch(() => null);
  const pal = await page.evaluate(observe);
  await page.keyboard.press('Escape');
  return { on, pal, title };
}
async function signedOut(page) {
  await page.waitForSelector('[data-pp-sheet]', { timeout: 60000 }).catch(() => null);
  await page.waitForTimeout(800);
  return page.evaluate(observe);
}
// The experience's address: the newest run of Explorer's capability the identity database retains for the person, read
// as the page reads it (the published retained-runs read), so the experience opens on a run and admits none.
async function experienceAt(page) {
  const capability = new URL(OBSERVED[0].address, 'https://observed.invalid').searchParams.get('capability');
  const run = await page.evaluate(async capability => {
    const r = await fetch('/workspace/retained-runs?capabilityId=' + encodeURIComponent(capability) + '&limit=1');
    return r.ok ? (await r.json()).runs?.[0]?.runId ?? null : null;
  }, capability);
  if (!run) throw new Error('No retained run of ' + capability + ' to open the experience on');
  return OBSERVED.find(o => o.id === 'experience').address.replace('{run}', run);
}

async function recordWeb() {
  // SFX_SHOW_BROWSER=1 opens the window, so a person can watch the recording as it reads each page.
  const headless = process.env.SFX_SHOW_BROWSER !== '1';
  const browser = await chromium.launch({ headless }).catch(() => chromium.launch({ headless, channel: 'chrome' }));
  const writes = [];
  try {
    const signed = await browser.newContext({ viewport: { width: 1440, height: 900 }, ignoreHTTPSErrors: LOCAL });
    await signed.addCookies([{ name: '__Host-sfx-session', value: token, url: WEB + '/', secure: true, httpOnly: true, sameSite: 'Strict' }]);
    const out = await browser.newContext({ viewport: { width: 1440, height: 900 }, ignoreHTTPSErrors: LOCAL });
    for (const c of [signed, out]) c.on('request', r => { if (r.method() !== 'GET' && !/\/workspace\/session$/.test(r.url())) writes.push(r.method() + ' ' + new URL(r.url()).pathname); });
    const page = await signed.newPage(), away = await out.newPage();
    const source = LOCAL ? `this checkout's web image at ${commitOf()} on its gateway at ${WEB}, against api-staging`
      : `sidefx-web-staging release ${String((await (await fetch(WEB + '/healthz')).json()).release ?? 'unknown').slice(0, 7)}`;
    const marks = {};
    for (const o of OBSERVED) {
      let address = o.address;
      if (o.id === 'experience') address = await experienceAt(page);
      await page.goto(WEB + address);
      const seen = await signedIn(page, o.id);
      await away.goto(WEB + address);
      marks[o.id] = { address, ...seen, out: await signedOut(away) };
    }
    return { read: `${source}, ${new Date().toISOString().slice(0, 16)}Z: signed in with the saved sfx login session, palette open, and signed out`, marks, writes };
  } finally { await browser.close(); }
}

async function recordDesktop() {
  const desktop = new URL('desktop/', root);
  const launch = async env => {
    // The signed-out window must keep painting its sheet while the signed-in window is in front.
    const app = await electron.launch({ args: ['--disable-backgrounding-occluded-windows', desktop.pathname.replace(/^\/([A-Za-z]:)/, '$1')], env, chromiumSandbox: true, timeout: 60000 });
    const page = await app.firstWindow();
    await page.waitForURL(url => url.protocol === 'http:', { waitUntil: 'load', timeout: 60000 }).catch(() => null);
    return { app, page };
  };
  const base = { ...process.env }; delete base.ELECTRON_RUN_AS_NODE; delete base.ELECTRON_DISABLE_SANDBOX;
  const profile = await mkdtemp(join(tmpdir(), 'sfx-parity-')), empty = await mkdtemp(join(tmpdir(), 'sfx-parity-out-'));
  const writes = [];
  const signed = await launch({ ...base, SFX_DESKTOP_USER_DATA: profile, SFX_DESKTOP_DOWNLOADS: profile });
  const out = await launch({ ...base, SFX_DESKTOP_USER_DATA: empty, SFX_DESKTOP_DOWNLOADS: empty, SFX_SESSION_HOME: join(empty, 'none'), SFX_API_CONFIG: join(empty, 'none.json') });
  try {
    for (const { page } of [signed, out]) page.on('request', r => { if (r.method() !== 'GET' && !/\/workspace\/session$/.test(r.url())) writes.push(r.method() + ' ' + new URL(r.url()).pathname); });
    const origin = p => new URL(p.url()).origin;
    const version = JSON.parse(await readFile(new URL('package.json', desktop), 'utf8')).version;
    const commit = commitOf();
    const marks = {};
    for (const o of OBSERVED) {
      let address = o.address;
      if (o.id === 'experience') address = await experienceAt(signed.page);
      await signed.page.goto(origin(signed.page) + address);
      const seen = await signedIn(signed.page, o.id);
      await out.page.goto(origin(out.page) + address);
      marks[o.id] = { address, ...seen, out: await signedOut(out.page) };
    }
    return { read: `desktop ${version} from this checkout at ${commit}, ${new Date().toISOString().slice(0, 16)}Z: signed in with the saved sfx login session, palette open, and signed out`, marks, writes };
  } finally {
    await Promise.all([signed.app.close(), out.app.close()]);
    await Promise.all([rm(profile, { recursive: true, force: true }), rm(empty, { recursive: true, force: true })]);
  }
}

const { read, marks, writes } = client === 'web' ? await recordWeb() : await recordDesktop();
const record = { $schema: 'contracts/observed.schema.json', client, read, pages: {} }, failing = [];
for (const o of OBSERVED) {
  const m = marks[o.id], facts = observedOf(nav, m);
  record.pages[o.id] = { address: m.address, facts: Object.fromEntries(Object.entries(facts).map(([fact, value]) => [fact, { value, where: whereOf(fact) }])) };
  for (const c of cellsOf(expectedOf(nav, o, subjectOf(o, m.address)), facts)) if (c.state === 'drifts' || c.state === 'missing')
    failing.push(`${o.id} ${c.fact} ${c.state}: the navigation says ${JSON.stringify(c.expected)}, the page shows ${JSON.stringify(c.value)}`);
}
const file = new URL(`docs/app-parity/observed/${client}.json`, root);
await mkdir(new URL('.', file), { recursive: true });
await writeFile(file, JSON.stringify(record, null, 1) + '\n');
const held = OBSERVED.reduce((n, o) => n + cellsOf(expectedOf(nav, o, subjectOf(o, marks[o.id].address)), record.pages[o.id] ? observedOf(nav, marks[o.id]) : {}).filter(c => c.state === 'holds').length, 0);
console.log(`${client}: ${held} cells hold, ${failing.length} do not. ${read}`);
if (writes.length) console.log('Requests that were not reads:', [...new Set(writes)].join(', '));
for (const f of failing) console.log('  ' + f);
process.exitCode = failing.length || writes.length ? 1 : 0;
