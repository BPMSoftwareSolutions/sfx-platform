// Authoring a capability spec first (decision 12 of the API catalogue plan; the design's scripts/check.mjs, sfx-website at the revision the
// adoption commit names), held from the contracts, the page's data and the scenes, through the platform's own code and the shared engine
// (live-circuit/circuit/sej). What SEJ creates, and how each scene's edits build it, is sej.test.mjs; this holds what authoring adds:
//   - every feature spec the page keeps (data/features) holds the shared feature-spec contract, reads back as its own Gherkin, and is the spec
//     its capability's source carries;
//   - every declaration and every template carries its spec, each scenario names the fixtures that prove it, every source a scene creates
//     carries one, and a capability a scene authors begins from it (its first edit is its spec);
//   - every fixture of every SEJ source the page keeps, and of every declaration and authored capability a consumer makes, ends as it
//     expects when the engine runs it virtually, resolved to the kernel that would run it (sej/data/kernels.json), with its providers
//     mocked and every call held to what the source it calls takes: the run names its kernel, every call that is not skipped its
//     resolution, and nothing is caught on the way. A refusal is never a pass: every source proves itself by at least one fixture that
//     ends at an outcome it classifies as a success. The authoring editor draws each run as the engine's fixtureHtmlOf draws it. (These
//     are the page's virtual runs, not a kernel execution; a published capability's fixtures run on the kernel itself.)
//   - an input a source says is optional (required: false) is left out of what its tool's inputSchema requires, and of what a capability that
//     calls it must send.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { A } from './js/data.js';
import { W } from '../workbench/js/data.js';
import { problems } from '../contract-check.js';
import { featureOfGherkin, gherkinOf, toolOfFeature } from '../sej/js/feature.js';
import { fixtureRunOf } from '../sej/js/from-sej.js';
import { beatsOf } from './js/scene.js';
import { initial } from './js/app.js';
import { declsOf, runOf, writingsOf } from './js/declare.js';
import { declareEditorOf, fixtureView, openDeclare } from './js/declare-draw.js';
import { sceneD } from './design-answers.mjs';

const json = async (/** @type {string | URL} */ f) => JSON.parse(await readFile(f instanceof URL ? f : new URL(f, import.meta.url), 'utf8'));
const design = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/api-catalogue.json.gz', import.meta.url))).toString('utf8'));
const D = sceneD(A, W, design);
const specContract = await json('../sej/contracts/feature-spec.schema.json');
const registry = await json('./registry.json');
const sejDir = new URL('./data/sej/', import.meta.url);
/** Every SEJ source the page keeps (data/sej), by its id. */
const kept = Object.fromEntries(await Promise.all((await readdir(sejDir)).filter((f) => f.endsWith('.json')).map(async (f) => { const { $schema: _s, ...src } = await json(new URL(f, sejDir)); return [src.id, src]; })));
/** Every source a consumer makes and keeps: each declaration's and each authored make's. (A command make's fixtures are its own, held on the
 *  kernels' evaluator against the circuit its template fills, in sej.test.mjs; the template's own example is a placeholder that sends nothing.) */
const made = Object.fromEntries(Object.values(D.consumers).flatMap((/** @type {any} */ C) => [
  ...(C.declarations ?? []).map((/** @type {any} */ d) => [d.id, d.source]),
  ...C.makes.filter((/** @type {any} */ m) => m.source).map((/** @type {any} */ m) => [m.id, m.source]),
]));
/** Each run sees every source as its world, so what a call sends is held to what the source it calls takes. */
const world = { ...kept, ...made };

test('every feature spec the page keeps holds feature-spec, reads back as its own Gherkin, and is the spec its capability\'s source carries', async () => {
  const files = registry.features ?? [];
  assert(files.length, 'the registry lists no feature spec');
  for (const f of files) {
    const text = await readFile(new URL(`./${f}`, import.meta.url), 'utf8'), r = featureOfGherkin(text);
    assert(r.spec, `${f}: line ${r.line} can't be read: ${r.refused}`);
    assert.deepEqual(problems(specContract, r.spec), [], f);
    assert.equal(gherkinOf(r.spec), text, `${f} is not the Gherkin its spec reads back as`);
    for (const [id, src] of Object.entries(world)) if (/** @type {any} */ (src).feature?.id === r.spec.id) assert.equal(gherkinOf(/** @type {any} */ (src).feature), text, `${id}'s source carries a spec other than ${f}`);
  }
});

test('every declaration and template carries its spec, each scenario names its fixtures; every source a scene creates carries one, and a capability a scene authors begins from it', () => {
  const sources = [...declsOf(D).map((d) => [d.id, d.source]), ...Object.values(D.consumers).flatMap((/** @type {any} */ C) => C.makes.filter((/** @type {any} */ m) => m.source).map((/** @type {any} */ m) => [m.id, m.source])), ...D.kinds.templates.map((/** @type {any} */ t) => [t.id, t.source])];
  const bad = [];
  for (const [id, s] of sources) {
    if (!s.feature) { bad.push(`${id} carries no feature spec`); continue; }
    for (const sc of s.feature.scenarios ?? []) if (!sc.fixtures?.length) bad.push(`${id}: scenario ${sc.title} names no fixture`);
  }
  for (const sc of /** @type {any[]} */ (Object.values(D.scenes))) {
    const first = /** @type {Record<string, any>} */ ({});
    for (const b of beatsOf(sc)) for (const e of b.sej ?? []) { first[e.source] ??= e; if (e.create && !e.create.feature) bad.push(`${sc.id} ${b.id}: creates ${e.source} with no feature spec`); }
    for (const d of declsOf(D)) if (first[d.id] && !sc.sejWorld?.[d.id] && !first[d.id].feature && !first[d.id].create) bad.push(`${sc.id}: ${d.id} begins from no spec`);
  }
  assert.deepEqual(bad, []);
});

test('every source proves itself by a success, and every fixture the page keeps or a consumer makes ends as it expects when the engine runs it, its kernel and each call\'s resolution named, nothing caught', () => {
  const bad = [];
  let runs = 0;
  for (const [id, src] of Object.entries(world)) {
    const success = new Set((/** @type {any} */ (src).outcomes ?? []).filter((/** @type {any} */ o) => o.classification === 'success').map((/** @type {any} */ o) => o.id));
    if (!(/** @type {any} */ (src).examples ?? []).some((/** @type {any} */ ex) => success.has(ex.expect?.outcome))) bad.push(`${id}: no fixture of it ends at a success, so it proves itself only by a failure`);
  }
  for (const [id, src] of Object.entries(world)) for (const ex of /** @type {any} */ (src).examples ?? []) {
    const r = fixtureRunOf(src, ex, { kernels: D.engine.kernels, world });
    runs += 1;
    if (!r.kernel) bad.push(`${id} ${ex.label}: runs through no kernel`);
    for (const s of r.steps.filter((/** @type {any} */ x) => x.kind === 'call' && !x.skipped && !x.resolution)) bad.push(`${id} ${ex.label}: its call ${s.name} has no resolution`);
    if (!ex.expect) bad.push(`${id} ${ex.label}: expects nothing`);
    else if (!r.holds || r.caught || r.outcome !== ex.expect.outcome) bad.push(`${id} ${ex.label}: ends ${r.outcome ?? 'nowhere'}${r.caught ? ` (caught at ${r.caught.step}, ${r.caught.side})` : ''}, not ${ex.expect.outcome}`);
  }
  assert(runs, 'no fixture was run');
  assert.deepEqual(bad, []);
});

test('the authoring editor draws every fixture of a declaration as the engine draws its run, with the kernel that resolved it', () => {
  const S0 = initial(D, {});
  for (const dec of declsOf(D)) {
    const S1 = openDeclare(S0, dec.id, D), html = declareEditorOf({ ...S1, editor: { ...S1.editor, tab: 'fixtures', wrote: writingsOf(D.flow, dec).length } }, D);
    for (const ex of dec.source.examples) assert(html.includes(fixtureView(D, runOf(D, dec.source, ex))), `${dec.id}: its fixtures tab does not draw the run of ${ex.label}`);
    assert(html.includes('fx-run-kernel'), `${dec.id}: its fixtures tab names no kernel`);
  }
});

test('an input a source says is optional is left out of what its tool requires, and of what a capability that calls it must send', () => {
  let optional = 0;
  for (const [id, src] of Object.entries(world)) {
    const opt = (/** @type {any} */ (src).given ?? []).filter((/** @type {any} */ f) => f.required === false).map((/** @type {any} */ f) => f.name);
    if (!opt.length) continue;
    optional += opt.length;
    const tool = /** @type {any} */ (src).feature ? toolOfFeature(/** @type {any} */ (src).feature) : null;
    assert(tool, `${id} takes an optional input and carries no spec to offer it by`);
    for (const n of opt) {
      assert(!(tool.inputSchema.required ?? []).includes(n), `${id}'s tool requires ${n}, which its source says is optional`);
      assert(tool.inputSchema.properties?.[n], `${id}'s tool leaves out ${n} altogether`);
    }
    // A caller's fixture that leaves the input out still holds: what the caller sends is held to what this source takes.
    for (const [cid, caller] of Object.entries(world)) for (const ex of /** @type {any} */ (caller).examples ?? []) {
      const r = fixtureRunOf(caller, ex, { kernels: D.engine.kernels, world }), calls = r.steps.filter((/** @type {any} */ s) => s.provider === id).flatMap((/** @type {any} */ s) => s.calls ?? []);
      for (const c of calls) assert.deepEqual(c.holds ?? [], [], `${cid} ${ex.label}: its call of ${id} is held to more than ${id} takes`);
    }
  }
  assert(optional, 'no source the page keeps takes an optional input');
});
