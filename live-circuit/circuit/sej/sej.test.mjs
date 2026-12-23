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
// And over the engine's own design evidence (docs/maintenance/design/engine.json.gz: the circuit maintenance design's scenes that author,
// its scenario graphs, its sweep and its specs, at the revision it names), with the rest of the shared plan's Tests:
//   - every scene's edits apply, and after each beat every source carries its spec in step with its SEJ (featureOfSource);
//   - every scenario graph holds its contract, each scenario resolves into a circuit as the estate keeps it, and every fixture reaches its
//     declared outcome through a kernel, each scenario it runs executed through that kernel, never mocked;
//   - the sweep holds its contract, every class it finds has one route and one landing, and every authored repair holds on its fixtures;
//   - an optional input is required by no call made to its capability in a fixture run, and its Gherkin type cell reads back as optional;
//   - a rule whose findings are all repaired keeps its row, and the estate says what was done;
//   - no source, spec, fixture, scene world or dock view names a credential by anything but a reference, or keeps a value a scene types.
// No kept source has a carrier step yet, and Maintenance's kept circuits carry no fixture, so those hold over none today.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { J, registry, contracts } from './js/data.js';
import { evaluate } from './js/sej.js';
import { DERIVES, circuitDocOfSej, applySejEdits, fixtureRunOf } from './js/from-sej.js';
import { featureOfGherkin, featureFindingsOf, featureOfSource, formatGherkin, gherkinOf, toolOfFeature } from './js/feature.js';
import { repairOf, proveRepair, repairPlanOf } from './js/repair.js';
import { dockViewOf, estateViewOf, estateHtmlOf, sweepViewOf } from './js/dock.js';
import { esc } from './js/draw.js';
import { problems } from '../contract-check.js';
import { W } from '../workbench/js/data.js';

const kernels = JSON.parse(await readFile(new URL('../../../docs/maintenance/evidence/2026-12-11/sej-vectors/kernel-answers.json', import.meta.url), 'utf8'));
const contract = async (/** @type {string} */ f) => JSON.parse(await readFile(new URL(`./contracts/${f}`, import.meta.url), 'utf8'));
// Each contract's examples are design sample data, kept apart from the client and never served (docs/coverage/design/contract-examples.json).
const KEPT = JSON.parse(await readFile(new URL('../../../docs/coverage/design/contract-examples.json', import.meta.url), 'utf8')).contracts;
const examplesOf = (/** @type {string} */ f) => KEPT[`live-circuit/circuit/sej/contracts/${f}`]?.[''] ?? [];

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
  assert.equal(source.examples, undefined, 'sej-source carries examples into the client');
  assert.equal(edit.examples, undefined, 'sej-edit carries examples into the client');
  for (const ex of examplesOf('sej-source.schema.json')) {
    assert.deepEqual(problems(source, ex), []);
    const doc = circuitDocOfSej(ex, { derives: J.sej.derives });
    assert(doc.operations.length >= ex.steps.length && doc.then.variants.length === ex.outcomes.length, `${ex.id} does not resolve into its steps and outcomes`);
  }
  for (const ex of examplesOf('sej-edit.schema.json')) assert.deepEqual(problems(edit, ex), []);
  // An edit list is a world's next world: a scaffold, then a change at a pointer by names.
  const [scaffold, change] = examplesOf('sej-edit.schema.json')[0];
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
// The engine's own design evidence: the circuit maintenance design's scenes that author, its scenario graphs, its sweep and its specs, at the
// revision it names (docs/maintenance/design/engine.json.gz). Each scene's worlds are made as the API catalogue's are; an edit that does not
// apply is kept as what stopped the scene, and a test says so.
const ENGINE = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/maintenance/design/engine.json.gz', import.meta.url))).toString('utf8'));
const designWorlds = Object.entries(ENGINE.scenes).map(([id, sc]) => {
  const worlds = [{ at: 'start', world: /** @type {any} */ (sc).sejWorld ?? {} }], stopped = [];
  for (const b of /** @type {any} */ (sc).beats) if (b.sej?.length) { try { worlds.push({ at: b.id, world: applySejEdits(worlds.at(-1).world, b.sej) }); } catch (e) { stopped.push(`${b.id}: ${/** @type {Error} */ (e).message}`); break; } }
  return { id: `design ${id}`, worlds, stopped };
});
/** Each capability's whole scenario graph as a world: every scenario's source, by its id. */
const graphWorlds = Object.entries(ENGINE.graphs).map(([id, g]) => ({ at: `graph ${id}`, world: /** @type {any} */ (g).sej ?? {} }));
const worlds = [{ at: 'kept', world: kept }, ...[...sceneWorlds, ...designWorlds].flatMap((s) => s.worlds.map((w) => ({ at: `${s.id} ${w.at}`, world: w.world }))), ...graphWorlds];
// The specs a provider's own spec is looked up in: the design's, then the platform's own, which win.
const designSpecs = Object.fromEntries(Object.values(ENGINE.features).map((t) => featureOfGherkin(/** @type {string} */ (t)).spec).filter(Boolean).map((x) => [x.id, x]));
const specs = { ...designSpecs, ...await featuresIn('../api-catalogue/data/lifecycle/features/'), ...await featuresIn('../api-catalogue/data/features/') };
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

// ------------------------------------------------------------------ the rest of the shared plan's Tests, over the engine's design evidence too
const bare = (/** @type {any} */ x) => { const { $schema: _s, ...rest } = x; return rest; };

test("every scene's edits apply to the world before them, and after each beat every source they touched carries its spec in step with its SEJ", () => {
  assert.deepEqual(designWorlds.flatMap((s) => s.stopped.map((x) => `${s.id} ${x}`)), [], 'an edit does not apply');
  // A source a scene starts with may disagree with its spec (featureFindingsOf raises where); one an edit touched is brought back in step.
  const scenes = [...Object.entries(AC.scenes).map(([id, sc]) => ({ id, start: /** @type {any} */ (sc).sejWorld ?? {}, beats: beatsOf(sc) })), ...Object.entries(ENGINE.scenes).map(([id, sc]) => ({ id: `design ${id}`, start: /** @type {any} */ (sc).sejWorld ?? {}, beats: /** @type {any} */ (sc).beats }))];
  let held = 0;
  for (const sc of scenes) {
    let world = sc.start;
    for (const b of sc.beats.filter((/** @type {any} */ x) => x.sej?.length)) {
      world = applySejEdits(world, b.sej);
      for (const k of new Set(b.sej.map((/** @type {any} */ e) => e.source))) if (world[k]?.feature) {
        held += 1;
        assert.deepEqual(featureOfSource(world[k].feature, world[k]), world[k].feature, `${sc.id} ${b.id}: ${k}'s spec is not in step with its SEJ`);
      }
    }
  }
  assert(held, 'no edit touches a source that carries a spec');
});

test("every scenario graph holds its contract; each scenario resolves into a circuit as the estate keeps it; every fixture reaches its declared outcome through a kernel, each scenario it runs executed there, never mocked", async () => {
  const graph = await contract('graph.schema.json'), source = await contract('sej-source.schema.json');
  const circuit = JSON.parse(await readFile(new URL('../workbench/contracts/circuit.schema.json', import.meta.url), 'utf8'));
  let runs = 0, nested = 0;
  for (const [id, g] of Object.entries(ENGINE.graphs)) {
    assert.deepEqual(problems(graph, bare(g)), [], `the graph of ${id} does not hold its contract`);
    const world = /** @type {any} */ (g).sej ?? {};
    for (const [k, src] of Object.entries(world)) {
      assert.deepEqual(problems(source, src), [], `${id}: ${k} does not hold sej-source`);
      const doc = circuitDocOfSej(src, { estate: true, derives: J.sej.derives });
      assert.deepEqual(problems(circuit, doc), [], `${id}: ${k}'s circuit does not hold the circuit contract`);
      for (const ex of src.examples ?? []) {
        const r = fixtureRunOf(src, ex, { world, kernels: J.kernels });
        runs += 1;
        assert(ex.expect?.outcome, `${id}: ${k} ${ex.label} declares no outcome`);
        assert(r.holds && !r.caught && r.outcome === ex.expect.outcome, `${id}: ${k} ${ex.label} ends ${r.outcome ?? 'nowhere'}${r.caught ? ` (caught at ${r.caught.step}, ${r.caught.side})` : ''}, not ${ex.expect.outcome}`);
        // A step that runs a scenario of its own capability is executed through the run's kernel, never answered by the fixture.
        for (const st of src.steps.filter((/** @type {any} */ x) => x.runs)) {
          const ran = r.steps.find((/** @type {any} */ x) => x.name === st.name);
          if (!ran) continue;
          nested += 1;
          assert.equal(ran.kind, 'scenario', `${id}: ${k} ${ex.label}: ${st.name} is not executed as a scenario`);
          assert.equal(ran.run.kernel, r.kernel, `${id}: ${k} ${ex.label}: ${st.name} runs through another kernel`);
          assert(ran.run.holds !== false || !ran.run.expect, `${id}: ${k} ${ex.label}: ${st.name} does not reach the outcome its entry declares`);
        }
      }
    }
  }
  assert(runs && nested, 'no graph fixture runs a scenario');
});

test('the sweep holds its contract; every class it finds has one route and one landing; every authored repair holds on its fixtures through a kernel', async () => {
  const sweep = await contract('sweep.schema.json');
  assert.deepEqual(problems(sweep, bare(ENGINE.sweep)), []);
  const classes = new Map(J.repairs.classes.map((/** @type {any} */ c) => [c.class, c]));
  assert.deepEqual(ENGINE.sweep.findings.map((/** @type {any} */ f) => f.class).filter((/** @type {string} */ c) => !classes.has(c)), [], 'a finding has no class');
  const v = sweepViewOf(ENGINE.sweep, { classes: J.repairs.classes, state: {}, kernels: J.kernels });
  for (const c of v.classes) {
    assert(J.repairs.routes[c.route], `${c.class} has no route`);
    assert(J.repairs.landings[c.lands ?? 'reader'], `${c.class} lands nowhere`);
    if (c.route === 'author' && c.w) assert(c.r?.holds, `${c.class}: its worked repair does not hold`);
    for (const run of c.r?.runs ?? []) assert(run.kernel && run.steps.filter((/** @type {any} */ s) => s.kind === 'call').every((/** @type {any} */ s) => s.resolution), `${c.class}: ${run.label} is not resolved through a kernel`);
  }
  assert(v.classes.some((c) => c.r), 'no class has a worked repair');
});

test('an optional input is required by no call made to its capability in a fixture run, and its Gherkin type cell reads back as optional', () => {
  let optional = 0;
  for (const { at, world } of worlds) for (const [k, src] of Object.entries(world)) for (const ex of src.examples ?? []) {
    const r = fixtureRunOf(src, ex, { world, kernels: J.kernels });
    for (const st of r.steps.filter((/** @type {any} */ s) => s.kind === 'call' && !s.skipped && world[s.provider])) {
      const opt = (world[st.provider].given ?? []).filter((/** @type {any} */ g) => g.required === false).map((/** @type {any} */ g) => g.name);
      optional += opt.length;
      assert.deepEqual((st.contracts.request?.required ?? []).filter((/** @type {string} */ n) => opt.includes(n)), [], `${at}: ${k} ${ex.label}: ${st.name} requires an optional input of ${st.provider}`);
    }
  }
  const all = [...Object.values(specs), ...worlds.flatMap(({ world }) => Object.values(world).map((s) => s.feature).filter(Boolean))];
  for (const spec of all) for (const f of (spec.input?.fields ?? []).filter((/** @type {any} */ x) => x.required === false)) {
    optional += 1;
    const back = featureOfGherkin(gherkinOf(spec)).spec?.input?.fields?.find((/** @type {any} */ x) => x.name === f.name);
    assert.equal(back?.required, false, `${spec.id}: ${f.name} does not read back as optional`);
  }
  assert(optional, 'no world or spec has an optional input');
});

test('a rule whose findings are all repaired keeps its row, and the estate says what was done', () => {
  const R0 = W.surface.agent.repair, icon = (/** @type {string} */ g) => `<i data-g="${g}"></i>`;
  const h = { D: { ...W, sej: J.sej, repairs: J.repairs, kernel: { sej: J.operators.sej } }, W: R0, paint: (/** @type {string} */ _l, /** @type {string} */ t) => esc(t), icon, btn: (/** @type {string} */ t, /** @type {any} */ _a, /** @type {string} */ inner) => `<button data-t="${esc(t)}">${inner}</button>`, rules: {}, entries: 0, chips: 6 };
  let kept = 0;
  for (const { at, world: w0 } of worlds) {
    const rules = Object.keys(repairPlanOf(w0, o).byRule);
    for (const rule of rules) {
      // Every repair of the rule whose proof holds, approved one after another as the dock approves them.
      let world = w0, done = 0;
      for (let i = 0; i < 64; i += 1) {
        const it = repairPlanOf(world, o).items.find((/** @type {any} */ x) => x.finding.rule === rule && x.proof?.holds && x.repair.edits.length);
        if (!it) break;
        world = applySejEdits(world, it.repair.edits);
        done += 1;
      }
      if (!done) continue;
      const v = estateViewOf(world, { ...o, state: { done: { [rule]: done } } }), html = estateHtmlOf(v, h);
      if (v.plan.byRule[rule]) assert(html.includes(`data-t="rp-rule:${rule}"`), `${at}: ${rule}'s row is gone though findings stand`);
      else { kept += 1; assert(html.includes(`data-t="rp-done:${rule}"`) && html.includes(`<td>${done}</td>`), `${at}: ${rule}, all repaired, keeps no row saying what was done`); }
    }
  }
  assert(kept, 'no world has a rule whose findings are all repaired');
});

test('no source, spec, fixture, scene world or dock view names a credential by anything but a reference, or keeps a value a scene types', async () => {
  const security = JSON.parse(await readFile(new URL('../api-catalogue/data/security.json', import.meta.url), 'utf8'));
  const ref = new RegExp(security.reference.pattern);
  const typed = new Set(Object.values(AC.scenes).flatMap((sc) => beatsOf(sc).flatMap((/** @type {any} */ b) => (b.do ?? []).filter((/** @type {any} */ a) => a.type === 'input:secret').map((/** @type {any} */ a) => a.text))));
  assert(typed.size, 'no scene types a secret');
  /** @type {string[]} */
  const bad = [];
  /** @param {any} x @param {string} at */
  const walk = (x, at) => {
    if (Array.isArray(x)) x.forEach((y, i) => walk(y, `${at}/${i}`));
    else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) { if (/^(credential|secret|token|api[-_]?key|password)$/i.test(k) && typeof v === 'string' && !ref.test(v)) bad.push(`${at}/${k} names a credential by something other than a reference`); walk(v, `${at}/${k}`); }
    else if (typeof x === 'string' && typed.has(x)) bad.push(`${at} keeps a value a scene types`);
  };
  // What sfx-platform keeps (its sources and specs), every world the API catalogue's scenes pass through, and the dock over each: what a model
  // or agent reads. The design's own evidence is read for typed values alone: the platform keeps none of it.
  const platformSpecs = Object.fromEntries(Object.entries(specs).filter(([id]) => !designSpecs[id] || specs[id] !== designSpecs[id]));
  for (const { at, world } of worlds.filter((w) => w.at === 'kept' || sceneWorlds.some((s) => w.at.startsWith(`${s.id} `)))) {
    walk(world, at);
    walk(estateViewOf(world, o), `${at} estate`);
    for (const k of Object.keys(world)) walk(dockViewOf(world, k, o), `${at} dock ${k}`);
  }
  walk(platformSpecs, 'specs');
  const text = JSON.stringify([designWorlds, graphWorlds, ENGINE.sweep, designSpecs]);
  for (const v of typed) if (text.includes(JSON.stringify(v))) bad.push('the engine design evidence keeps a value a scene types');
  assert.deepEqual(bad, []);
});
