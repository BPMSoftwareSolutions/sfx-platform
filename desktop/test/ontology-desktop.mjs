// Exercise the ontology maintenance surface in sandboxed Electron over kept evidence only: the API host's answers to one
// review's reads (live-circuit/circuit/ontology-kept.mjs), answered as the client's workspace adapter answers them.
// Opening the surface reads the catalogue and the topology and nothing else; a screen that opens a declaration reads that
// one in full; running the checks reads the sample the checks name, in their order, two at a time; nothing is written.
// What each screen draws is held to the projection of the same reads (ontology-scope.js), in both themes, and moving
// between screens stays in the page, so what is read stays held. What it expects comes from the kept reads and the
// surface's own data, never typed here.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from 'playwright';
import { desktopRoot } from '../src/paths.mjs';
import { DAYS, keptAnswers, keptReads } from '../../live-circuit/circuit/ontology-kept.mjs';
import { projectionsOf, scopeOf } from '../../live-circuit/circuit/ontology-scope.js';
import { READS, sampleOf } from '../../live-circuit/circuit/ontology-review.js';
import { checks, surface, pages, files } from '../../live-circuit/circuit/ontology-data.js';
import { resolve } from '../../live-circuit/circuit/console-blocks.js';

const day = DAYS[0], answer = await keptAnswers(day), reads = await keptReads(day);
const measures = pages.trends.inputs.measure.options, W = surface.words;
const sample = sampleOf(reads.catalogue, checks);
// The workspace path the page reads each published backend at.
const workspace = route => '/workspace' + route.replace(/^GET \/sfx\/v1/, '');
const declarationAt = workspace(READS.declaration).replace('{id}', '');
const opening = projectionsOf({ catalogue: reads.catalogue, catalogueAt: reads.catalogueAt, topology: reads.topology }, { checks, surface, measures });
const profile = await mkdtemp(join(tmpdir(), 'sfx-ontology-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_DESKTOP_DOWNLOADS: profile, SFX_SESSION_HOME: join(profile, 'empty'), SFX_API_CONFIG: join(profile, 'empty.json') };
delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX; delete env.SFX_API_ENDPOINT;
const app = await electron.launch({ args: [desktopRoot], env, chromiumSandbox: true, timeout: 60000 });
try {
  const page = await app.firstWindow(), errors = [], writes = [];
  let heard = [], flying = 0, most = 0;
  page.setDefaultTimeout(60000);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/workspace/**', async route => {
    const req = route.request(), url = new URL(req.url());
    if (req.method() !== 'GET') { writes.push(req.method() + ' ' + url.pathname); return route.fulfill({ status: 405, json: { error: 'NOT_KEPT' } }); }
    heard.push(url.pathname); flying++; most = Math.max(most, flying);
    try {
      await new Promise(r => setTimeout(r, 20));
      const r = await answer(url.pathname + url.search);
      return await route.fulfill({ status: r.status, body: Buffer.from(await r.arrayBuffer()), headers: { 'content-type': 'application/json' } });
    } finally { flying--; }
  });
  await page.waitForURL(url => url.protocol === 'http:', { waitUntil: 'load' });
  const origin = new URL(page.url()).origin;
  const idle = () => page.waitForSelector('[data-om=view][aria-busy=false]', { timeout: 120000 });
  const tiles = () => page.locator('.om-tiles .om-tile-value strong').allInnerTexts();
  const details = () => heard.filter(p => p.startsWith(declarationAt)).map(p => decodeURIComponent(p.slice(declarationAt.length)));

  for (const theme of ['light', 'dark']) {
    await page.goto(origin + '/');
    await page.evaluate(t => localStorage.setItem('sfx.console.theme', t), theme);
    heard = [];
    // Opening the surface lands on its findings and reads the catalogue and the topology, nothing else.
    await page.goto(origin + '/circuit/ontology');
    await page.waitForURL(url => url.pathname === '/circuit/ontology/findings');
    await page.waitForSelector('.om-tiles'); await idle();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme, 'the page wears the theme chosen');
    assert.deepEqual(heard.sort(), [workspace(READS.catalogue), workspace(READS.topology)].sort(), theme + ': opening reads the declarations and the topology only');
    // An explanation near the window's right edge opens within the window when it is shown.
    const run = page.getByRole('link', { name: W['run-checks'] });
    await run.hover();
    const shown = await run.evaluate(a => { const r = a.querySelector(':scope > .om-pop').getBoundingClientRect(); return { right: r.right, width: r.width, window: document.documentElement.clientWidth }; });
    assert(shown.width > 0 && shown.right <= shown.window, theme + ': the explanation of Run checks stays in the window: ' + JSON.stringify(shown));
    await page.mouse.move(0, 0);
    assert.equal(await run.evaluate(a => a.querySelector(':scope > .om-pop').getBoundingClientRect().width), 0, theme + ': the explanation closes when the pointer leaves');
    const unsampled = await tiles();
    assert.equal(unsampled[0], String(opening.P.review.figures.entries), 'every catalogue entry is counted');
    assert.equal(unsampled[1], '0', 'nothing is sampled before the checks run');
    // Running the checks reads the sample the checks name, in their order, at most two at a time.
    heard = []; most = 0;
    await page.evaluate(() => { window.__held = true; });
    await page.getByRole('link', { name: W['run-checks'] }).click();
    await page.waitForFunction(n => !document.querySelector('[data-om=status]').textContent && document.querySelector('[data-om=view]').getAttribute('aria-busy') === 'false', sample.length, { timeout: 300000 });
    assert.deepEqual(details().slice(0, sample.length).sort(), [...sample].sort(), 'the checks read the sample they name');
    assert.deepEqual(details().filter(id => sample.includes(id)), sample, 'in the order they name it');
    assert(most <= 2, 'at most two reads in flight: ' + most);
    // Every screen, reached by its section: drawn from the same reads as the scope builds it, in the page it opened in.
    const held = () => { const ids = details(), only = o => Object.fromEntries(Object.entries(o).filter(([id]) => ids.includes(id))); return projectionsOf({ ...reads, details: only(reads.details), refused: only(reads.refused), tried: ids }, { checks, surface, measures }); };
    const P = held(), full = await tiles();
    assert.equal(full[1], String(P.P.review.figures.sampled), 'the declarations sampled are those read');
    for (const id of Object.keys(pages)) {
      await page.locator(`.om-nav a[href="${id}"]`).click();
      await page.waitForURL(url => url.pathname === '/circuit/ontology/' + id);
      await page.waitForFunction(() => document.querySelector('[data-om=page]').children.length);
      await idle();
      assert(await page.evaluate(() => window.__held === true), id + ': the section opens in the same page');
      // No screen scrolls sideways, and neither do its sections: an explanation that is not shown takes no room.
      const sideways = await page.evaluate(() => [document.documentElement, document.querySelector('[data-om=left]')].map(e => e.scrollWidth - e.clientWidth));
      assert.deepEqual(sideways, [0, 0], id + ': nothing scrolls sideways');
      // The address names what the screen opened (it pins each subject it opens), and the scope is built from it.
      const { scope } = scopeOf(pages[id], { files, projections: held().projections, query: new URL(page.url()).searchParams });
      assert((await page.title()).startsWith(resolve(pages[id].title, scope) + ' · '), id + ': its title');
      const shown = await page.locator('[data-om=page]').innerText();
      // A subject a screen opens is named on it (a finding opens by its check, whose title the queue says).
      for (const [name, d] of Object.entries(pages[id].inputs ?? {})) if (d.from?.startsWith('@open/') && scope.inputs[name]) {
        const opened = scope.control[name].options.find(o => o.id === scope.inputs[name]);
        assert(shown.includes(opened.label), `${id}: ${name} opens ${opened.label}`);
      }
      await page.screenshot({ path: join(tmpdir(), `sfx-ontology-${theme}-${id}.png`), fullPage: true });
    }
    if (theme === 'light') {
      // A fresh page reads a declaration a screen opens, and only that one.
      const first = opening.projections.open.declarations[0];
      heard = [];
      await page.goto(origin + '/circuit/ontology/declarations?decl=' + first.id);
      await page.waitForSelector('.om-tiles, [data-om=page] h1'); await idle();
      assert.deepEqual(details(), [first.label], 'opening a declaration reads it in full, and nothing else');
    }
  }
  assert.deepEqual(writes, [], 'nothing is written');
  assert.deepEqual(errors, [], 'the page raises nothing');
  console.log(`Ontology surface verified in Electron over the kept reads of ${day}: ${Object.keys(pages).length} screens, both themes.`);
} finally {
  await app.close();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
