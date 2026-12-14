// A project's run played step by step (js/playback.js, and the transport js/ide.js draws over it), over every project scene's kept runs: each
// step that ran is a step played, in order; the page at each only ever fills in, from the page before it to the page the run ends on; and
// the board, the preview and the transport stand at the same step. Driven by the kept evidence: nothing here is typed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as F from '../js/frontend.js';
import * as IDE from '../js/ide.js';
import { framesOf, segmentsOf, pageAt, partsOf } from '../js/playback.js';
import { projectFrom, slugOf } from '../js/project.js';
import { canonical } from '../../sej/js/declaration.js';
import { contracts, W } from '../js/data.js';
import { dataOfKept } from './replay.mjs';

const D = dataOfKept({ plays: true });
const beats = (/** @type {string} */ id) => /** @type {any} */ (D.scenes[id]).chapters.flatMap((/** @type {any} */ c) => c.beats).length;
/** The end of each project scene, where a fixture has run and its presses are made. */
const ENDS = Object.entries(D.scenes).filter(([, s]) => /** @type {any} */ (s).project).map(([id]) => ({ id, S: F.seek(D, id, beats(id)) })).filter((x) => IDE.here(D, x.S).app);
/** Every part of a page, each by its place and its words. @param {any[]} tree */
const parts = (tree) => { const out = []; const walk = (/** @type {any[]} */ ns, /** @type {string} */ at) => ns.forEach((n, i) => { if (typeof n === 'object') { out.push({ at: `${at}/${i}`, n, pending: /\bis-pending\b/.test(n.attrs?.class ?? '') }); walk(n.children ?? [], `${at}/${i}`); } }); walk(tree, ''); return out; };

test('a run is played step by step: every step that ran, in the order it ran, along the circuits it ran', () => {
  assert.ok(ENDS.length > 0, 'no project scene ends on a run');
  for (const { id, S } of ENDS) {
    const { app } = IDE.here(D, S), frames = framesOf(app);
    const ran = app.acts.flatMap((/** @type {any} */ a) => [a.run, a.view?.run].flatMap((r) => (r?.steps ?? []).filter((/** @type {any} */ s) => !s.skipped).map((/** @type {any} */ s) => s.name)));
    assert.deepEqual(frames.map((f) => f.name), ran, id);
    const along = segmentsOf(frames);
    assert.equal(along.reduce((n, g) => n + g.count, 0), frames.length, id);
    assert.ok(along.every((g) => frames.slice(g.from, g.from + g.count).every((f) => f.source === g.source && f.act === g.act)), id);
  }
});

test('the page at each step only fills in, and at the last it is the page the run drew', () => {
  for (const { id, S } of ENDS) {
    const { app } = IDE.here(D, S), frames = framesOf(app);
    let was = /** @type {any} */ (null);
    frames.forEach((f, i) => {
      const { tree } = pageAt(app, frames, i), waits = parts(tree).filter((p) => p.pending).length;
      // Within one drawing, a part drawn stays drawn.
      if (was && was.act === f.act && was.draws === f.draws) assert.ok(waits <= was.waits, `${id}: ${f.source} ${f.name} takes back what was drawn`);
      was = { act: f.act, draws: f.draws, waits };
      // Nothing is drawn that the run didn't draw: each part is the run's, now or before.
      const drawn = new Set(app.acts.flatMap((/** @type {any} */ a) => (a.view?.run.steps ?? []).flatMap((/** @type {any} */ s) => s.calls?.[0]?.request?.view ?? [])).flatMap((/** @type {any} */ n) => parts([n])).map((/** @type {any} */ p) => p.n.tag));
      assert.ok(parts(tree).every((p) => drawn.has(p.n.tag)), `${id}: ${f.name} draws a part the run never did`);
    });
    assert.equal(canonical(pageAt(app, frames, frames.length - 1).tree), canonical(app.tree), `${id}: it ends on another page`);
  }
});

test('a press plays from the page as it was: until its drawing begins, nothing on the page changes', () => {
  let pressed = 0;
  for (const { id, S } of ENDS) {
    const { app } = IDE.here(D, S), frames = framesOf(app);
    frames.forEach((f, i) => {
      if (!f.act || f.draws || !app.acts[f.act].ui) return;
      pressed++;
      const before = frames.findLastIndex((x, j) => j < i && x.act < f.act && x.draws);
      if (before >= 0) assert.equal(canonical(pageAt(app, frames, i).tree), canonical(pageAt(app, frames, before).tree), `${id}: ${f.name}`);
    });
  }
  assert.ok(pressed > 0, 'no kept run is pressed');
});

test('the board, the preview and the transport stand at one step, and at the end all are as the run left them', () => {
  for (const { id, S } of ENDS) {
    const frames = IDE.framesNow(D, S), middle = Math.floor(frames.length / 2), at = IDE.playTo(D, S, middle), f = frames[middle];
    assert.deepEqual([at.frame, at.fxAt, IDE.here(D, at).source, at.ide.act], [middle, f.step, f.source, f.act], id);
    const html = F.viewHtml(D, at), run = /** @type {any} */ (IDE.previewRun(D, at));
    assert.match(html, new RegExp(`data-play="${middle}"`), id);
    assert.equal(canonical(run.tree), canonical(pageAt(IDE.here(D, at).app, frames, middle).tree), id);
    for (const t of ['play:start', 'play:back', 'play:toggle', 'play:next', 'play:speed']) assert.ok(F.targets(D, at).has(t) && html.includes(`data-t="${t}"`), `${id}: ${t}`);
    const end = IDE.playTo(D, at, frames.length);
    assert.deepEqual([end.frame, end.fxAt, end.ide.source, end.ide.act], [null, null, S.ide.source, S.ide.act], id);
    assert.equal(/** @type {any} */ (IDE.previewRun(D, end)).tree, undefined, 'at its end the preview runs the revision itself, and can be pressed');
  }
  // What the design's own replay offers is unchanged: a transport is the live page's.
  assert.ok(![...F.targets(dataOfKept(), ENDS[0].S)].some((t) => t.startsWith('play:')));
});

test("a project's circuits are named by what it declares itself to be, or by its name", () => {
  const record = { projectId: 'e8852290-73eb-d924-d10a-8b27c2043331', name: 'Sales dashboard' }, contract = contracts.get('frontend/contracts/project.schema.json'), kernels = { kernels: [], profiles: {} };
  assert.equal(projectFrom(record, { 'src/app.js': '' }, contract, kernels).P.slug, slugOf(record.name));
  assert.match(slugOf(record.name), /^[a-z][a-z0-9-]*$/);
  const own = projectFrom(record, { 'src/app.js': '', 'project.json': JSON.stringify({ id: 'dash', entry: 'src/app.js' }) }, contract, kernels);
  assert.deepEqual([own.P.slug, own.P.id, own.refused], ['dash', record.projectId, []]);
  assert.ok(W.frontendIde.play && partsOf([{ tag: 'b', text: 'x' }, { a: { tag: 'i', children: [{ tag: 'u', text: '' }] } }]) === 3);
});
