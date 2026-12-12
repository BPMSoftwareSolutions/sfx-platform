// The one SEJ engine (sej/), held to what the kernels answer and to its own contracts. sej/js/sej.js answers every vector of
// sej/data/sej-vectors.json as the runtime kernels' evaluator does: their answers were read once from the SDA Node evaluator at the digest
// sej/data/operators.json names, and are retained (docs/maintenance/evidence/2026-12-11/sej-vectors/kernel-answers.json). Every operator
// the kernels evaluate is exercised, and the engine's derivation is the one its data declares. Over every SEJ source sfx-platform keeps and
// every world the API catalogue design's scenes pass through (the shared engine plan's Tests, 1):
//   - every document the engine keeps holds its contract; every kept source holds sej-source and resolves into a circuit that holds the
//     circuit contract, and every scene's edits apply;
//   - every kept spec reads back from its own Gherkin, and formatGherkin is idempotent;
//   - every fixture reaches its declared outcome through a kernel with nothing caught, a refusal never a pass; each call is resolved by its
//     provider's profile or through the run's kernel's generic capability invocation, and a carrier step is sent the carrier;
//   - an optional input is required neither by its tool nor of its callers;
//   - every repair is repairOf's, every one that may go at once holds under proveRepair, and the dock and the estate draw exactly those;
//   - a classified input read unredacted by a model step is raised at its rule's level, and its redact repair clears it.
// No kept source has a carrier step yet, and Maintenance's kept circuits carry no fixture, so those hold over none today.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { J, registry, contracts } from './js/data.js';
import { evaluate } from './js/sej.js';
import { DERIVES, circuitDocOfSej, applySejEdits, fixtureRunOf } from './js/from-sej.js';
import { featureOfGherkin, featureFindingsOf, formatGherkin, gherkinOf, toolOfFeature } from './js/feature.js';
import { repairOf, proveRepair, repairPlanOf } from './js/repair.js';
import { dockViewOf, estateViewOf } from './js/dock.js';
import { problems } from '../contract-check.js';
import { W } from '../workbench/js/data.js';

const kernels = JSON.parse(await readFile(new URL('../../../docs/maintenance/evidence/2026-12-11/sej-vectors/kernel-answers.json', import.meta.url), 'utf8'));
const contract = async (/** @type {string} */ f) => JSON.parse(await readFile(new URL(`./contracts/${f}`, import.meta.url), 'utf8'));

/** @param {any} x */
const run = (x) => { try { return { value: evaluate(x, { input: J.vectors.input }) }; } catch (e) { return { refused: /** @type {any} */ (e).code ?? String(/** @type {Error} */ (e).message) }; } };

test("sej.js answers every vector as the kernels' evaluator does, value or refusal code", () => {
  assert.equal(kernels.read.digest, J.operators.sej.evaluator.digest, 'the retained answers are not the evaluator the operators name');
  assert.deepEqual(J.vectors.vectors.map((/** @type {any} */ v) => v.id), kernels.answers.map((/** @type {any} */ a) => a.id), 'the retained answers are not the vectors');
  for (const [i, v] of J.vectors.vectors.entries()) {
    const { id, ...theirs } = kernels.answers[i];
    assert.deepEqual(JSON.parse(JSON.stringify(run(v.expression))), theirs, `vector ${v.id}`);
  }
});

test('every operator the kernels evaluate is exercised by a vector', () => {
  const covered = new Set(J.vectors.vectors.map((/** @type {any} */ v) => v.expression.op));
  assert.deepEqual(J.operators.sej.operators.map((/** @type {any} */ o) => o.op).filter((/** @type {string} */ op) => !covered.has(op)), []);
});

test("the engine's own derivation is the one its data declares", () => {
  const { shapes, ...base } = J.sej.derives;
  assert.deepEqual(DERIVES, base);
});

test("each contract's example holds it, and an example's edits applied resolve into a circuit", async () => {
  const source = await contract('sej-source.schema.json'), edit = await contract('sej-edit.schema.json');
  for (const ex of source.examples ?? []) {
    assert.deepEqual(problems(source, ex), []);
    const doc = circuitDocOfSej(ex, { derives: J.sej.derives });
    assert(doc.operations.length >= ex.steps.length && doc.then.variants.length === ex.outcomes.length, `${ex.id} does not resolve into its steps and outcomes`);
  }
  for (const ex of edit.examples ?? []) assert.deepEqual(problems(edit, ex), []);
  // An edit list is a world's next world: a scaffold, then a change at a pointer by names.
  const [scaffold, change] = edit.examples[0];
  const w = applySejEdits({}, [scaffold]);
  assert(w[scaffold.source]?.steps.length, 'a scaffold writes no step');
  assert.throws(() => applySejEdits(w, [change]), /Nothing at/, 'a change at a pointer the source does not hold is not refused');
});

// ------------------------------------------------------------------ every SEJ source sfx-platform keeps, and every world a scene passes through
// The kept sources are the API catalogue's (api-catalogue/data/sej) and the Lifecycle's (api-catalogue/data/lifecycle/sources.json), as the
// platform keeps them, and the kept specs are the feature files beside them (data/features, data/lifecycle/features). The worlds are those,
// and every world each of the API catalogue design's scenes passes through: its own, then after each beat's edits (the bundle at the pin,
// docs/maintenance/design). Nothing here is typed: each expectation is the engine's own answer or the data's.
const bundle = async (/** @type {string} */ f) => JSON.parse(gunzipSync(await readFile(new URL(`../../../docs/maintenance/design/${f}.json.gz`, import.meta.url))).toString('utf8'));
const AC = await bundle('api-catalogue');
const lifecycle = JSON.parse(await readFile(new URL('../api-catalogue/data/lifecycle/sources.json', import.meta.url), 'utf8'));
/** Every feature file a folder keeps, read by its spec's id. @param {string} dir */
const featuresIn = async (dir) => Object.fromEntries((await Promise.all((await readdir(new URL(dir, import.meta.url))).filter((f) => f.endsWith('.feature')).map(async (f) => featureOfGherkin(await readFile(new URL(dir + f, import.meta.url), 'utf8')).spec))).filter(Boolean).map((x) => [x.id, x]));
const sejDir = new URL('../api-catalogue/data/sej/', import.meta.url);
/** @type {Record<string, any>} */
const kept = { ...lifecycle.sources, ...Object.fromEntries(await Promise.all((await readdir(sejDir)).filter((f) => f.endsWith('.json')).map(async (f) => { const { $schema: _s, ...src } = JSON.parse(await readFile(new URL(f, sejDir), 'utf8')); return [src.id, src]; }))) };
const beatsOf = (/** @type {any} */ sc) => sc.beats ?? (sc.chapters ?? []).flatMap((/** @type {any} */ c) => c.beats ?? []);
/** Each scene's worlds, in order: the one it starts with, then one after each beat that carries edits. */
const sceneWorlds = Object.entries(AC.scenes).map(([id, sc]) => {
  const worlds = [{ at: 'start', world: /** @type {any} */ (sc).sejWorld ?? {} }];
  for (const b of beatsOf(sc)) if (b.sej?.length) worlds.push({ at: b.id, world: applySejEdits(worlds.at(-1).world, b.sej) });
  return { id, worlds };
});
const worlds = [{ at: 'kept', world: kept }, ...sceneWorlds.flatMap((s) => s.worlds.map((w) => ({ at: `${s.id} ${w.at}`, world: w.world })))];
const specs = { ...await featuresIn('../api-catalogue/data/lifecycle/features/'), ...await featuresIn('../api-catalogue/data/features/') };
// The dock's options as a page gives them: the engine's recipes, threshold and learned examples, the specs, and the words a draft is made from
// (Maintenance's, as its adapter hands them).
const o = { recipes: J.repairs.recipes, stable: J.repairs.stable, learned: J.repairs.learned ?? [], specs, drafts: W.surface.agent.repair.drafts, noStep: W.surface.agent.repair.noStep };

test('every document the engine keeps holds the contract its registry names', () => {
  for (const d of registry.documents) {
    const doc = J[d.as], schema = contracts.get(doc.$schema);
    assert(schema, `${d.file} names no contract its registry lists`);
    assert.deepEqual(problems(schema, doc), [], d.file);
  }
});

test('every kept source holds sej-source and resolves into a circuit that holds the circuit contract; every scene\'s edits apply to the world before them', async () => {
  const circuit = JSON.parse(await readFile(new URL('../workbench/contracts/circuit.schema.json', import.meta.url), 'utf8'));
  const source = await contract('sej-source.schema.json');
  for (const [k, src] of Object.entries(kept)) {
    assert.deepEqual(problems(source, src), [], `${k} does not hold sej-source`);
    assert.deepEqual(problems(circuit, circuitDocOfSej(src, { derives: J.sej.derives })), [], `${k}'s circuit does not hold the circuit contract`);
  }
  // Each beat's edits apply to the world before it: sceneWorlds is built by applying them, which refuses an edit that does not apply.
  assert(sceneWorlds.every((s) => s.worlds.length), 'a scene has no world');
});

test('every kept spec reads back from its own Gherkin, and formatting it again changes nothing', async () => {
  const texts = await Promise.all((await readdir(new URL('../api-catalogue/data/features/', import.meta.url))).filter((f) => f.endsWith('.feature')).map((f) => readFile(new URL(`../api-catalogue/data/features/${f}`, import.meta.url), 'utf8')));
  const all = [...Object.values(specs), ...Object.values(kept).map((s) => s.feature).filter(Boolean)];
  assert(all.length && texts.length, 'no spec is kept');
  for (const spec of all) {
    const text = gherkinOf(spec), back = featureOfGherkin(text);
    assert(back.spec, `${spec.id}: its Gherkin can't be read: ${back.refused}`);
    assert.deepEqual(back.spec, spec, `${spec.id} does not read back as itself`);
  }
  for (const t of [...texts, ...all.map(gherkinOf)]) assert.equal(formatGherkin(formatGherkin(t)), formatGherkin(t));
});

test('every fixture of every kept source reaches its declared outcome through a kernel, none caught, each call resolved and sent what it should be', () => {
  let runs = 0, calls = 0;
  for (const [k, src] of Object.entries(kept)) for (const ex of src.examples ?? []) {
    const r = fixtureRunOf(src, ex, { world: kept, kernels: J.kernels });
    runs += 1;
    assert(ex.expect?.outcome, `${k} ${ex.label} declares no outcome`);
    assert(r.holds && !r.caught && r.outcome === ex.expect.outcome, `${k} ${ex.label} ends ${r.outcome ?? 'nowhere'}${r.caught ? ` (caught at ${r.caught.step}, ${r.caught.side})` : ''}, not ${ex.expect.outcome}`);
    assert(J.kernels.kernels.some((/** @type {any} */ x) => x.id === r.kernel), `${k} ${ex.label} runs through no kernel the engine keeps`);
    let carrier = ex.given ?? {};
    for (const st of r.steps.filter((/** @type {any} */ s) => s.kind === 'call' && !s.skipped)) {
      calls += 1;
      const p = J.kernels.profiles?.[st.provider];
      assert.deepEqual(st.resolution, p ? { kernel: p.kernel, profile: p.host?.providerProfileId ?? null, entry: p.entry ?? null, digest: p.digest ?? null } : { kernel: r.kernel, through: 'generic-capability-invocation' }, `${k} ${ex.label}: ${st.name} is resolved otherwise than its provider's profile says`);
      // A carrier step is sent the carrier at its request, and what it answers is the carrier the next one is sent.
      const decl = src.steps.find((/** @type {any} */ s) => s.name === st.name);
      if (decl?.carrier && !decl.expression) {
        const at = decl.carrier.request === '.' ? carrier : decl.carrier.request.split('.').reduce((/** @type {any} */ v, /** @type {string} */ x) => v?.[x], carrier);
        for (const c of st.calls) assert.deepEqual(c.request, at, `${k} ${ex.label}: ${st.name} is not sent the carrier`);
        const answer = st.calls.at(-1)?.answer;
        carrier = decl.carrier.result ? { ...carrier, [decl.carrier.result]: answer } : answer;
      }
    }
  }
  assert(runs && calls, 'no fixture was run');
});

test('an input a kept source says is optional is required neither by its tool nor of what calls it', () => {
  for (const [k, src] of Object.entries(kept)) for (const g of (src.given ?? []).filter((/** @type {any} */ x) => x.required === false)) {
    assert(src.feature, `${k} takes an optional input and carries no spec`);
    assert(!(toolOfFeature(src.feature).inputSchema.required ?? []).includes(g.name), `${k}'s tool requires ${g.name}`);
  }
});

test("every repair a recipe makes is repairOf's, every one that may go at once holds under proveRepair, and the dock and the estate draw exactly those", () => {
  let found = 0;
  for (const { at, world } of worlds) {
    const plan = repairPlanOf(world, o);
    for (const it of plan.items) {
      found += 1;
      assert.deepEqual(it.repair, repairOf(it.finding, world[it.key], { ...o, world }), `${at}: ${it.key}'s ${it.finding.rule}`);
      if (it.auto) assert(proveRepair(world, it.key, it.repair.edits, o).holds, `${at}: ${it.key}'s ${it.finding.rule} may go at once but its proof does not hold`);
    }
    for (const key of new Set(plan.items.map((/** @type {any} */ x) => x.key))) {
      const v = dockViewOf(world, key, o);
      for (const x of v.items) {
        const p = plan.items.find((/** @type {any} */ y) => y.key === key && y.finding.rule === x.finding.rule && y.finding.at === x.finding.at);
        assert(p, `${at}: the dock on ${key} draws ${x.finding.rule}, which the plan does not hold`);
        assert.deepEqual([x.repair, x.proof], [p.repair, p.proof], `${at}: the dock on ${key} draws ${x.finding.rule} otherwise than the plan`);
        if (x.draft) assert(Array.isArray(x.draft.cites), `${at}: a draft on ${key} cites nothing it came from`);
      }
    }
    const est = estateViewOf(world, o);
    assert.deepEqual(est.plan.byRule, plan.byRule, `${at}: the estate's counts are not repairPlanOf's`);
    for (const c of est.cards) assert(c.its.length && c.proved === c.its.filter((/** @type {any} */ x) => x.holds).length, `${at}: the ${c.rule} card is empty or miscounts what it proves`);
  }
  assert(found, 'no world raises a finding to repair');
});

test('a classified input a model step reads unredacted is raised at its level, and its repair clears it', () => {
  let raised = 0;
  for (const { at, world } of worlds) for (const [k, src] of Object.entries(world)) for (const f of src.feature ? featureFindingsOf(src.feature, src, { specs }).filter((x) => x.rule === 'classified-to-model') : []) {
    raised += 1;
    assert(J.sej.feature.rules[f.rule]?.level, `${at}: ${k}'s finding has no level its rule gives`);
    const r = repairOf(f, src, { ...o, world });
    assert(r.edits.length && proveRepair(world, k, r.edits, o).cleared.some((/** @type {any} */ x) => x.rule === f.rule && x.at === f.at), `${at}: ${k}'s redact repair does not clear it`);
  }
  assert(raised, 'no world a scene passes through raises it');
});
