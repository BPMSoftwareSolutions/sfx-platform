// Run analysis's scenes, replayed through the page's own step: each scene of the design, as the kept evidence holds it
// (docs/run-analysis/design/scenes.json.gz), acted on the screen the state before each act draws, as a person's hand would: a click is the
// clicked part's own data-cmd, a choice is the list's own data-cmd-select, a key is the command data/commands.json binds to it in the open
// document, typing writes the field's own data-form. Each read the state names is answered from the answer kept for it (a run's stream no
// sooner than the act it was kept at); the replay types no
// answer, word, value or selector of its own. Where a scene admits, the page names the command in S.send and the kept answer is taken.
// After every beat the screen holds what the design's did (the documents open, the one in front, and a Run document's run, view, execution,
// cursor and part); every word it draws is a word the data holds; each scene ends where the design says. Every scene that draws a circuit
// has a step whose click on a part reveals its SEJ beside its feature spec (linkedRevealHtmlOf). A beat the repair agent takes is acted
// on the dock's screen. A step on a target data/commands.json `builds` names carries SEJ edits, applied to the scene's SEJ world, and
// New run draws the shared engine's strip of them. Every fixture run a step draws names a kernel of sej/data/kernels.json, and holds at
// the outcome it expects (data-holds="true"), with the page saying its values are synthetic. No scene ends with a classified input read
// by a model step outside sha256 or redact. Every run circuit a screen draws stands each provider under the runtime kernel that runs it, the
// one its profile names, else the run's (sej/js/kernels.js kernelOfProvider; the plan's decision 17), wired up to it.
// Every kept scene holds the page's scene contract (contracts/scene.schema.json, adopted from the design's scene grammar).
// The kept scenes are the plan's coverage map's (docs/coverage/run-analysis.json): the same beats, in order, each naming the
// hooks the map names. Run with SFX_COVERAGE=run-analysis, each beat up to a scene's first departure is written to the plan's ledger
// (tools/coverage/evidence.mjs): held when it departs from nothing, and each hook found or missing on the screen before its act.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { R as D } from './js/data.js';
import { activeOf } from './js/app.js';
import { applySejEdits } from '../sej/js/from-sej.js';
import { featureFindingsOf } from '../sej/js/feature.js';
import { J } from '../sej/js/data.js';
import { kernelOfProvider } from '../sej/js/kernels.js';
import { hooksOf, recorder } from '../../../tools/coverage/evidence.mjs';
import { kept, replay, reEsc, unesc } from './replay.mjs';
import { problems, unknown } from '../contract-check.js';

// The scenes replayed through the page's own step (replay.mjs, which the capture tool draws each beat's screen from).
/**
 * Each provider the run circuit on a screen draws, with the kernel that runs it (its profile's, else the run's: Node while the evidence
 * names none) and whether the circuit stands it there, lit done where the run went through the provider. @param {string} html
 */
function standing(html) {
  const at = html.indexOf('class="cx-canvas"');
  if (at < 0) return [];
  const svg = html.slice(at, html.indexOf('</svg>', at));
  const target = /class="sej-fixtures"[^>]+data-sej-target="([^"]+)"/.exec(svg)?.[1];
  assert.ok(target && svg.includes(`data-sej-target="${target}" data-sej-mode="verify"`), 'the run circuit offers Verify for the same capability as Fixtures');
  return [...svg.matchAll(/<g class="part k-provider([^"]*)" data-t="provider:([^"]+)"/g)].map(([, cls, p]) => {
    const kernel = kernelOfProvider(J.kernels, unesc(p), null)?.kernel;
    const k = kernel ? new RegExp(`<g class="part k-kernel([^"]*)" data-t="kernel:${reEsc(kernel)}"`).exec(svg) : null;
    return { provider: unesc(p), kernel, held: !!k && (!cls.split(' ').includes('lt-via') || k[1].split(' ').includes('lt-ok')), lit: cls.split(' ').includes('lt-via') };
  });
}

const RUNS = new Map(Object.keys(kept.scenes).map((id) => [id, replay(id)]));

// The plan's coverage map, and each of its scenes' beats by the kept scene's beat ids.
const MAP = JSON.parse(await readFile(new URL('../../../docs/coverage/run-analysis.json', import.meta.url), 'utf8'));
const mapped = (/** @type {any} */ s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats);
const rec = recorder({ id: 'run-analysis-scenes', tool: 'live-circuit/circuit/run-analysis/scenes.test.mjs' });
if (rec) for (const s of MAP.scenes) {
  const id = s.id.slice('run-analysis/'.length), R = RUNS.get(id);
  if (!R) continue;
  const ids = new Map(mapped(s).map((/** @type {any} */ b) => [b.id.split('/').pop(), b.id]));
  for (const e of R.evidence) { const key = ids.get(e.b.id); if (key) rec.beat(key, { held: e.held, hooks: e.hooks, ...(e.view ? { view: e.view } : {}) }); }
  rec.say(`scene ${id}: ${R.evidence.filter((e) => e.held).length}/${R.sc.beats.length} beats held${R.found.length ? `, first departure: ${R.found[0]}` : ''}`);
}

const SCENE = JSON.parse(await readFile(new URL('./contracts/scene.schema.json', import.meta.url), 'utf8'));
test('every kept scene holds the page\'s scene contract, which uses only what the contract check knows', () => {
  assert.deepEqual(unknown(SCENE), []);
  for (const [id, sc] of Object.entries(kept.scenes)) assert.deepEqual(problems(SCENE, sc), [], id);
});

test('the kept scenes are the plan\'s coverage map\'s: every scene, the same beats in order, each naming the hooks the map names', () => {
  assert.deepEqual(Object.keys(kept.scenes).sort(), MAP.scenes.map((/** @type {any} */ s) => s.id.slice('run-analysis/'.length)).sort());
  for (const s of MAP.scenes) {
    const sc = kept.scenes[s.id.slice('run-analysis/'.length)], want = mapped(s);
    assert.deepEqual(sc.beats.map((/** @type {any} */ b) => b.id), want.map((/** @type {any} */ b) => b.id.split('/').pop()), s.id);
    for (const [i, b] of sc.beats.entries()) assert.deepEqual([...new Set(b.do.flatMap(hooksOf))], want[i].hooks, `${s.id} ${b.id}`);
  }
});

for (const [id, R] of RUNS) {
  test(`${id}: every act lands on the screen the state before it draws, and every beat holds what the design's did`, () => {
    assert.deepEqual(R.found, []);
  });
  test(`${id}: ends where the design says`, () => {
    const t = activeOf(R.S), e = R.sc.ends;
    assert.equal(t?.kind, e.kind);
    if (e.run) assert.equal(t.run, e.run);
    if (e.claim) assert.equal(t.claim, e.claim);
  });
  test(`${id}: every circuit it draws has a step whose click on a part reveals its SEJ beside its feature spec`, () => {
    const draws = R.beats.some((x) => x.after.includes('class="cx-canvas"'));
    if (!draws) return;
    const reveals = R.beats.filter((x) => x.b.do.some((/** @type {any} */ a) => a.click && /^(operation|slot|provider|given|field|then|variant|model):/.test(a.click)) && x.after.includes('data-t="lens"'));
    assert.ok(reveals.length, 'a click on a part opens its lens');
    for (const x of reveals) assert.ok(x.after.includes('data-t="reveal-linked"') || x.after.includes('data-t="spec-unread"'), `${x.b.id}: the reveal stands beside its feature spec`);
  });
  test(`${id}: a step on a target that builds a circuit carries SEJ edits, and New run draws the engine's strip of them`, () => {
    for (const x of R.beats) {
      const builds = x.b.do.some((/** @type {any} */ a) => (a.choose ?? a.click ?? '').startsWith && D.commands.builds.some((/** @type {string} */ p) => String(a.choose ?? a.click ?? '').startsWith(p)));
      if (!builds) continue;
      assert.ok(x.b.sej?.length, `${x.b.id}: the step carries its SEJ edits`);
      assert.ok(x.after.includes('data-t="nr-strip"'), `${x.b.id}: New run draws the engine's strip`);
    }
  });
  test(`${id}: every run circuit it draws stands each provider under the runtime kernel that runs it`, () => {
    for (const x of R.beats) for (const s of standing(x.after)) assert.ok(s.held, `${x.b.id}: ${s.provider} stands under kernel:${s.kernel}${s.lit ? ', lit done where the run went through it' : ''}`);
  });
  test(`${id}: every fixture run it draws resolves through a kernel and holds at the outcome it expects`, () => {
    const kernels = new Set(J.kernels.kernels.map((/** @type {any} */ k) => k.id));
    for (const x of R.beats) {
      if (!x.after.includes('data-t="nr:fixtures"')) continue;
      assert.ok(x.after.includes('data-t="nr:synthetic"'), `${x.b.id}: the page says the values are synthetic`);
      const named = [...x.after.matchAll(/data-kernel="([^"]+)"/g)].map((m) => m[1]);
      assert.ok(named.length && named.every((k) => kernels.has(k)), `${x.b.id}: each call names a kernel of kernels.json`);
      assert.ok(/data-holds="true"/.test(x.after), `${x.b.id}: the fixture run holds at its outcome`);
    }
  });
  test(`${id}: ends with no classified input read by a model unredacted`, () => {
    const w = R.beats.reduce((acc, x) => applySejEdits(acc, x.b.sej ?? []), R.sc.sejWorld ?? {});
    for (const [k, src] of Object.entries(w)) {
      const left = /** @type {any} */ (src).feature ? featureFindingsOf(/** @type {any} */ (src).feature, src, {}).filter((f) => f.rule === 'classified-to-model') : [];
      assert.deepEqual(left, [], `${k} sends a classified input to a model`);
    }
  });
}

test('the scenes draw run circuits with providers, some the run went through, so each is held to the kernel that runs it', () => {
  const all = [...RUNS.values()].flatMap((R) => R.beats.flatMap((/** @type {any} */ x) => standing(x.after)));
  assert.ok(all.length > 0, 'no screen of any scene draws a run circuit with a provider');
  assert.ok(all.some((x) => x.lit), 'no screen of any scene draws a provider the run went through');
});
