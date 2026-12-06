// Exercise the ontology maintenance surface in sandboxed Electron over kept evidence only: the API host's answers to one
// review's reads and to the screens' later backends (live-circuit/circuit/ontology-kept.mjs), answered as the client's
// workspace adapter answers them, and the runs Run checks starts, answered from the same evidence (keptRuns).
// Opening the surface reads the catalogue and the topology and nothing else; a screen that opens a declaration reads that
// one in full. Running the checks starts runs that read the sample the checks name, a page a run, in their order, at
// most two runs at a time, then one run that keeps the review they lay out; nothing else is written. Quality trends reads
// the reviews kept for the person when it opens, and Change sets the change sets kept, then the one it opens. What each
// screen draws is held to the projection of the same reads (ontology-scope.js), in both themes, and moving between
// screens stays in the page, so what is read stays held. What it expects comes from the kept evidence and the surface's
// own data, never typed here.
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from 'playwright';
import { desktopRoot } from '../src/paths.mjs';
import { DAYS, keptAnswers, keptReads, keptBackends, keptRuns } from '../../live-circuit/circuit/ontology-kept.mjs';
import { projectionsOf, scopeOf } from '../../live-circuit/circuit/ontology-scope.js';
import { READS, RUNS, SETS, sampleOf, pagesOf, landedOf, historyOf, admissionOf } from '../../live-circuit/circuit/ontology-review.js';
import { checks, surface, pages, files, departures } from '../../live-circuit/circuit/ontology-data.js';
import { resolve } from '../../live-circuit/circuit/console-blocks.js';
import { verifiedSession, chooseTheme } from './session-fixture.mjs';

const day = DAYS[0], answer = await keptAnswers(day), reads = await keptReads(day), backends = await keptBackends();
const measures = pages.trends.inputs.measure.options, W = surface.words;
const sample = sampleOf(reads.catalogue, checks);
const fill = (t, r) => t.replace(/\{([a-z]+)\}/g, (m, k) => String(r[k] ?? ''));
// The workspace path the page reads each published backend at.
const workspace = route => '/workspace' + route.replace(/^GET \/sfx\/v1/, '');
const declarationAt = workspace(READS.declaration).replace('{id}', '');
const opening = projectionsOf({ catalogue: reads.catalogue, catalogueAt: reads.catalogueAt, topology: reads.topology }, { checks, surface, measures });
const listed = backends.changeSets.changeSets, openedSet = (await backends.changeSet(listed[0].runId)).body.changeSet;
const profile = await mkdtemp(join(tmpdir(), 'sfx-ontology-'));
const env = { ...process.env, SFX_DESKTOP_USER_DATA: profile, SFX_DESKTOP_DOWNLOADS: profile, SFX_SESSION_HOME: join(profile, 'empty'), SFX_API_CONFIG: join(profile, 'empty.json') };
delete env.ELECTRON_RUN_AS_NODE; delete env.ELECTRON_DISABLE_SANDBOX; delete env.SFX_API_ENDPOINT;
const app = await electron.launch({ args: [desktopRoot], env, chromiumSandbox: true, timeout: 60000 });
try {
  const page = await app.firstWindow(), errors = [], writes = [];
  await page.waitForURL(url => url.protocol === 'http:', { waitUntil: 'load' });
  await verifiedSession(app);
  const runs = await keptRuns(day), outputs = new Map();
  let heard = [], admitted = [], flying = 0, most = 0, running = 0, mostRunning = 0;
  page.setDefaultTimeout(60000);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/workspace/**', async route => {
    const req = route.request(), url = new URL(req.url());
    // A run the person's action starts: admitted, run for a moment, then answered from the kept evidence.
    if (req.method() === 'POST' && url.pathname === '/workspace/runs') {
      const admission = JSON.parse(req.postData()), { runId, output } = runs.run(admission);
      admitted.push(admission); outputs.set(runId, output); running++; mostRunning = Math.max(mostRunning, running);
      return route.fulfill({ status: 202, json: { runId } });
    }
    if (req.method() !== 'GET') { writes.push(req.method() + ' ' + url.pathname); return route.fulfill({ status: 405, json: { error: 'NOT_KEPT' } }); }
    const run = /^\/workspace\/runs\/([A-Za-z0-9-]+)(\/events\/stream|\/output)?$/.exec(url.pathname);
    if (run && outputs.has(run[1])) {
      const [, runId, view] = run;
      if (view === '/events/stream') {
        await new Promise(r => setTimeout(r, 80));
        running--;
        const exited = { eventId: `urn:sfx-api:run-event:${runId}:1`, cursor: 1, kind: 'run.exited', payload: { state: 'completed', exitCode: 0 } };
        return route.fulfill({ status: 200, headers: { 'content-type': 'text/event-stream' }, body: `event: run.exited\ndata: ${JSON.stringify(exited)}\n\n` });
      }
      return route.fulfill({ json: view ? outputs.get(runId) : { runId, state: 'completed', exitCode: 0, output: { available: true } } });
    }
    heard.push(url.pathname);
    if (url.pathname === workspace(READS.reviews)) return route.fulfill({ json: runs.reviews() });
    flying++; most = Math.max(most, flying);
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
    await chooseTheme(page, theme);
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
    // Running the checks starts runs that read the sample the checks name, a page a run in their order, two runs at most
    // at a time, and reads no declaration itself; then one run keeps the review the page lays out of what they read.
    heard = []; admitted = []; mostRunning = 0;
    await page.evaluate(() => { window.__held = true; });
    await page.getByRole('link', { name: W['run-checks'] }).click();
    await page.waitForFunction(() => !document.querySelector('[data-om=status]').textContent && document.querySelector('[data-om=view]').getAttribute('aria-busy') === 'false', null, { timeout: 300000 });
    const asked = pagesOf(sample);
    assert.deepEqual(admitted.slice(0, asked.length), asked.map(ids => admissionOf(RUNS.declarations, { capabilityIds: ids, sets: [...SETS] })), theme + ': the sample is read a page a run, in order, asked for the sets the review reads');
    assert(mostRunning <= 2, 'at most two runs at a time: ' + mostRunning);
    assert.deepEqual(details(), [], 'the checks read no declaration themselves');
    const landed = asked.map(ids => landedOf(ids, runs.run(admissionOf(RUNS.declarations, { capabilityIds: ids, sets: [...SETS] })).output));
    const sampled = { details: Object.assign({}, ...landed.map(l => l.details)), refused: Object.assign({}, ...landed.map(l => l.refused)) };
    const held = (opened = details()) => {
      const only = o => Object.fromEntries(Object.entries(o).filter(([id]) => opened.includes(id)));
      // The page read the catalogue from its backend, so its review names that route.
      return projectionsOf({ ...reads, catalogueRoute: READS.catalogue, details: { ...sampled.details, ...only(reads.details) }, refused: { ...sampled.refused, ...only(reads.refused) }, tried: [...sample, ...opened.filter(id => !sample.includes(id))] },
        { checks, surface, measures, listed, changes: { [openedSet.id]: openedSet }, history: historyOf(runs.reviews(), departures) });
    };
    const P = held();
    assert.equal(admitted.length, asked.length + 1, 'one run more keeps the review');
    assert.deepEqual(admitted.at(-1), admissionOf(RUNS.review, { review: P.P.review }), theme + ': the review kept is the one the page laid out');
    const full = await tiles();
    assert.equal(full[1], String(P.P.review.figures.sampled), 'the declarations sampled are those read');
    // Every screen, reached by its section: drawn from the same reads as the scope builds it, in the page it opened in.
    for (const id of Object.keys(pages)) {
      await page.locator(`.pp-shell-sections a[data-pp-section="${id}"]`).click();
      await page.waitForURL(url => url.pathname === '/circuit/ontology/' + id);
      await page.waitForFunction(() => document.querySelector('[data-om=page]').children.length);
      await idle();
      assert(await page.evaluate(() => window.__held === true), id + ': the section opens in the same page');
      // No screen scrolls sideways, and neither do its sections: an explanation that is not shown takes no room.
      const sideways = await page.evaluate(() => [document.documentElement, document.querySelector('.pp-shell-sections')].map(e => e.scrollWidth - e.clientWidth));
      assert.deepEqual(sideways, [0, 0], id + ': nothing scrolls sideways');
      // The address names what the screen opened (it pins each subject it opens), and the scope is built from it.
      const { scope } = scopeOf(pages[id], { files, projections: held().projections, query: new URL(page.url()).searchParams });
      assert((await page.title()).startsWith(resolve(pages[id].title, scope) + ' · '), id + ': its title');
      const drawn = await page.locator('[data-om=page]').innerText();
      // A subject a screen opens is named on it (a finding opens by its check, whose title the queue says).
      for (const [name, d] of Object.entries(pages[id].inputs ?? {})) if (d.from?.startsWith('@open/') && scope.inputs[name]) {
        const opened = scope.control[name].options.find(o => o.id === scope.inputs[name]);
        assert(drawn.includes(opened.label), `${id}: ${name} opens ${opened.label}`);
      }
      // Quality trends says how many kept reviews it leaves out; Change sets draws the change set it opens.
      if (id === 'trends') {
        const left = resolve('@history/departed', scope);
        assert(left > 0 && drawn.includes(fill(W['reviews-departed'], { n: left })), 'trends: says the kept reviews it leaves out');
      }
      if (id === 'changes') assert(drawn.includes(openedSet.title), 'changes: draws the change set it opens');
      await page.screenshot({ path: join(tmpdir(), `sfx-ontology-${theme}-${id}.png`), fullPage: true });
    }
    // What is kept for the person is read once each, when its screen first opens; a change set once it is opened.
    for (const route of [READS.reviews, READS.changeSets]) assert.equal(heard.filter(p => p === workspace(route)).length, 1, route);
    assert.deepEqual(heard.filter(p => p.startsWith(workspace(READS.changeSets) + '/')), [workspace(READS.changeSet).replace('{runId}', listed[0].runId)], 'the change set opened is read in full');
    assert(most <= 2, 'at most two reads in flight: ' + most);
    if (theme === 'light') {
      // A fresh page reads a declaration a screen opens, and only that one.
      const first = opening.projections.open.declarations[0];
      heard = [];
      await page.goto(origin + '/circuit/ontology/declarations?decl=' + first.id);
      await page.waitForSelector('.om-tiles, [data-om=page] h1'); await idle();
      assert.deepEqual(details(), [first.label], 'opening a declaration reads it in full, and nothing else');
    }
  }
  assert.deepEqual(writes, [], 'nothing else is written');
  assert.deepEqual(errors, [], 'the page raises nothing');
  console.log(`Ontology surface verified in Electron over the kept reads of ${day}: ${Object.keys(pages).length} screens, both themes.`);
} finally {
  await app.close();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
