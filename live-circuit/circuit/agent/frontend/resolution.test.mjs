// Repository transformation's Test 2: every scene replayed beat by beat from the kept evidence against Project code's own step
// (agent/js/resolution-view.js over agent/js/resolution.js), as the coverage map counts them, each step the scenario of its own scene's
// feature it demonstrates. The resolver is the research's rule on the first revision and every fixture reaches the disposition it declares,
// a twin answering as its twin does. Each target a beat names is drawn on the screen the state before it; every element the screen draws for
// pressing changes the state when pressed; a drag picks up a part the screen draws and lets go on one it draws, a key presses what the
// workspace answers it with, and every window stands at its least size or more in an arrangement its contract holds; the agent's words name only facts the state gives and rest on evidence that holds something; a
// tie pressed opens on its drawing over its ends. Each step's caption is exactly its scenario's clauses with the providers that drive them
// marked, and each clause's fields read off the screen are the ones its `shows` names. Any part of every transformed circuit opens its
// original lines at the imported commit with the case still in view. Each recorded run holds visit by visit and is shown with the output it
// left; the assembly's chips and calls stand where they stood without it. The file workspace, fixture trials, the integrated set and the
// debugger keep the published baseline. Every document the language edit writes holds its flow contract at every beat, and a draft run
// natively parts only on the fixtures its projection verifier names. Each scene ends at its `ends` (an edit APPLIED on a new revision, the
// proof PROVEN and a scene in the engineer's own language at its feature's first outcome among them), every action it resolved standing for a feature and every step accounted for, on what it saves the person,
// greater than nothing. Each scene is a test of its own, replayed on a thread of its own (resolution-replay.mjs). Prove's every count is read off the recorded proof (data/prove/proof.json), the proof is refused once an input it
// names has changed or it records a failure, and it is PROVEN exactly when the outcome contract (end-to-end-proof-result.v1) says.
// With SFX_COVERAGE=scenario-resolution it writes each beat into the coverage evidence: held, each hook the map names found, the view's
// digest, and the scenario reference, caption, providers and clause fields the screen shows.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import os from 'node:os';
import test from 'node:test';
import { hooksOf, recorder } from '../../../../tools/coverage/evidence.mjs';
import { workspaceApi, beatsOf, advanceIntegrated, startIntegrated, begin, apply, initial, targets, typeIn, typedOf, viaOf, terminalHtml, visualData, ctx, fixtureRun, proofOf, pressesOf } from '../js/resolution-view.js';
import { projectAddress } from '../js/ide.js';
import { checkedDefault } from '../js/resolution.js';
import { bufferOf, projectFiles } from '../js/project-files.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { contracts } from '../js/data.js';
import { proveCounts } from '../js/prove.js';
import { projectData } from '../js/build.js';
import { bundle, hold, inputs, proofOf as recordedProof, ENGINE_INPUT } from './resolution-design.mjs';
import { flowProblems, replayed, shellHtml } from './resolution-replay.mjs';

const D = bundle(), R = ctx(D);
test('Project code keeps both contract addresses and encodes the project as one value', () => {
  for (const { id } of D.surface.views) {
    assert.equal(projectAddress('org/a & b', id), D.surface.address.replace('{project}', 'org%2Fa%20%26%20b').replace('{view}', id));
  }
});

const map = (await import('../../../../docs/coverage/scenario-resolution.json', { with: { type: 'json' } })).default;
const design = map.designs[0].id;
test('the map\'s scenes are the kept scenes, beat for beat, hook for hook, each serving its scenario', () => {
  const ids = (/** @type {any} */ sc) => sc.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => b.id));
  assert.deepEqual(map.scenes.map((/** @type {any} */ s) => s.id.slice(design.length + 1)).sort(), Object.keys(D.scenes).sort());
  for (const s of map.scenes) {
    const sc = D.scenes[s.id.slice(design.length + 1)];
    assert.deepEqual(ids(s), sc.chapters.flatMap((/** @type {any} */ c) => c.beats.map((/** @type {any} */ b) => `${s.id}/${c.id}/${b.id}`)), s.id);
    for (const c of s.chapters) for (const b of c.beats) {
      const mine = beatsOf(sc).find((x) => `${s.id}/${x.chapter}/${x.id}` === b.id);
      assert.deepEqual([...new Set(mine.do.flatMap(hooksOf))].sort(), [...b.hooks].sort(), `${b.id}: the map's hooks are the beat's`);
      assert.equal(mine.serves.scenario, b.serves.scenario, `${b.id}: the map serves the beat's scenario`);
      assert.equal(mine.caption, b.serves.caption, `${b.id}: the map's caption is its scenario's`);
      assert.deepEqual(mine.providers.map((/** @type {any} */ p) => p.id), b.serves.providers, `${b.id}: the map's providers are its scenario's`);
    }
  }
});

test('the resolver is the research\'s rule on the first revision, and every fixture reaches the disposition it declares', () => {
  const rev = D.project.revisions[0].id, first = D.obligations.obligations[0].id;
  const s = { ...initial(D, Object.keys(D.scenes)[0]), rev, observed: [rev], resolved: [rev], inScope: [first], members: [], supplied: [], accepted: {} };
  const proposed = R.resolution(s).filter((/** @type {any} */ r) => r.disposition === D.ruleset.proposes).map((/** @type {any} */ r) => r.trigger.action).sort();
  const measured = [...JSON.parse(inputs[D.evidence.real.file]).matchedControls].sort();
  assert.ok(measured.length > 0);
  assert.deepEqual(proposed, measured, 'the resolver proposes the add controls where the qualification fitted them');
  const doc = R.document(s);
  assert.deepEqual([doc.coverage.claimed, doc.coverage.steps], [D.qualification.coverage.claimed, D.qualification.coverage.steps], 'its scenario claims the steps the qualification\'s projection claimed');
  for (const f of D.fixtures.fixtures) {
    const r = fixtureRun(D, f);
    assert.ok(r.holds && !r.caught, `fixture ${f.id} reaches ${r.outcome ?? (r.caught ? `a refusal at ${r.caught.step}` : 'no outcome')}, not ${f.expect}`);
    if (f.twin) { const u = fixtureRun(D, D.fixtures.fixtures.find((/** @type {any} */ x) => x.id === f.twin)); assert.deepEqual([u.outcome, u.result?.ids], [r.outcome, r.result?.ids], `fixture ${f.id} and its reversed twin answer differently`); }
  }
});

test('the model\'s default agrees with the resolver in either order of the declarations', () => {
  for (const rec of D.inference.inferences) {
    const rev = D.project.revisions.find((/** @type {any} */ r) => R.world(r.id).digest === rec.revision)?.id;
    assert.ok(rev, `${rec.action} has no revision for its recommendation`);
    const state = { rev, observed: [rev], inScope: rec.candidates, supplied: [], accepted: {} };
    const trigger = R.reading(rev).triggers.find((/** @type {any} */ t) => t.action === rec.action);
    const facts = R.factsOf(state, trigger), declarations = R.declarations(state);
    for (const order of [declarations, [...declarations].reverse()]) {
      const result = R.run(facts, order);
      assert.equal(checkedDefault(rec, { ...result, tried: result.disposition, trigger, facts }, D.ruleset), rec.default, `${rec.action}: the default must agree with the resolver`);
    }
  }
});

/** Each scene plays on a thread of its own, several at once: as many as half the computer's processors, and eight at most. */
const SIDE_BY_SIDE = { concurrency: Math.min(8, Math.max(2, Math.floor(os.availableParallelism() / 2))) };
test('every scene plays beat by beat to its declared end, each step showing its scenario, on what it saves', SIDE_BY_SIDE, async (t) => {
  const rec = process.env.SFX_COVERAGE === 'scenario-resolution' && recorder({ id: 'scenes', tool: 'live-circuit/circuit/agent/frontend/resolution.test.mjs', client: 'node' });
  // A scene that reviews the source opens every part of every circuit too, its circuits shared out.
  const shares = Object.keys(D.scenes).filter((id) => beatsOf(D.scenes[id]).some((/** @type {any} */ b) => b.shows.require['review.linked'])).flatMap((id) => [0, 1, 2, 3].map((part) => ({ id, part, of: 4 })));
  await Promise.all([...shares.map(({ id, part, of }) => t.test(`${id}: source review, share ${part + 1} of ${of}`, async () => {
    assert.deepEqual((await replayed(id, { part, of })).failed, []);
  })), ...Object.keys(D.scenes).map((id) => t.test(id, async () => {
    const { failed, beats } = await replayed(id);
    if (rec) for (const [beat, e] of beats) rec.beat(beat, e);
    assert.equal(beats.length, beatsOf(D.scenes[id]).length, `${id} plays every beat`);
    assert.deepEqual(failed, []);
  }))]);
});

test('every need is met once, on beats the scenes play, and every scene plays a use case', () => {
  /** @type {string[]} */ const failed = [];
  const ok = (/** @type {any} */ c, /** @type {string} */ msg) => { if (!c) failed.push(msg); };
  const beatIds = new Set(Object.entries(D.scenes).flatMap(([id, scene]) => beatsOf(scene).map((/** @type {any} */ b) => `${id}#${b.chapter}/${b.id}`)));
  for (const x of D.needs) for (const b of x.beats) ok(beatIds.has(b), `need ${x.id}: no beat ${b}`);
  /** @type {Map<string, string>} */ const met = new Map();
  for (const x of D.needs) for (const c of x.by) { ok(!met.has(c), `${c} meets ${met.get(c)} and ${x.id}`); met.set(c, x.id); }
  for (const a of D.acts) ok(D.needs.some((/** @type {any} */ x) => x.by.includes(a.by)), `act ${a.id} is met by ${a.by}, which no need names`);
  for (const u of D.uses) ok(!!D.scenes[u.scene], `use ${u.id}: no scene ${u.scene}`);
  ok(Object.keys(D.scenes).every((id) => D.uses.some((/** @type {any} */ u) => u.scene === id)), 'every scene plays a use case');
  assert.deepEqual(failed, []);
});

/** A scene played to the beat before `upto`, each target pressed or typed as its beat names it, a target the screen does not draw passed over
 * (the scene test above names it). @param {any} Dx @param {string} id @param {number} [upto] */
function played(Dx, id, upto = Infinity) {
  let s = initial(Dx, id);
  for (const [k, b] of beatsOf(Dx.scenes[id]).entries()) {
    if (k >= upto) break;
    s = begin(Dx, s, k);
    for (const a of b.do) {
      if (a.drag || a.key) { for (const p of pressesOf(Dx, s, a)) s = apply(Dx, s, p); continue; }
      const t = a.click ?? a.type;
      if (!t) continue;
      if (!targets(Dx, s).has(t)) { const v = viaOf(Dx, s, t); if (v) s = apply(Dx, s, v); }
      if (targets(Dx, s).has(t)) s = a.click ? apply(Dx, s, a.click) : typeIn(s, a.type, typedOf(Dx, s, a), Dx);
    }
  }
  return s;
}
/**
 * PROVEN as the outcome contract says (end-to-end-proof-result.v1, and the Prove feature's outcome table): nothing failed, every backend
 * fixture reaches its outcome on every kernel, the kernels agree on every outcome and row and each projection on its own kernel, every
 * admission the plan runs answered as it plans, and every end-to-end case the same on every kernel. @param {any} P @param {any} plan
 */
const provenOf = (P, plan) => {
  const [k0] = P.kernels;
  return !P.failures.length
    && P.backend.every((/** @type {any} */ r) => P.kernels.every((/** @type {string} */ k) => r.kernels[k].outcome === r.expect.outcome && r.kernels[k].outcome === r.kernels[k0].outcome && r.kernels[k].rows === r.kernels[k0].rows && canonical(r.projections[k]) === canonical(r.kernels[k])))
    && plan.admission.every((/** @type {any} */ a) => { const x = P.admission.find((/** @type {any} */ y) => y.label === a.label); return !!x && P.kernels.every((/** @type {string} */ k) => (a.expect.admitted ? x.kernels[k].admitted === true : x.kernels[k].refused === a.expect.refused)); })
    && P.endToEnd.every((/** @type {any} */ c) => c.agree && P.kernels.every((/** @type {string} */ k) => c.kernels[k].outcome === c.kernels[k0].outcome && c.kernels[k].shown === c.kernels[k0].shown));
};
/** The proof's scene: the one whose end is a proof. */
const PROVE = /** @type {string} */ (Object.keys(D.scenes).find((id) => D.scenes[id].ends?.proven));

test('Prove reads every count off the recorded proof, before the repair and after it', () => {
  assert.ok(PROVE, 'no scene ends on a proof');
  const P = D.prove.proof, plan = D.prove.plan, K = P.kernels, n = P.backend.length, T = P.program.transformations;
  const beats = beatsOf(D.scenes[PROVE]), at = (/** @type {string} */ step) => beats.findIndex((b) => b.do.some((/** @type {any} */ a) => a.click === `prove:${step}`));
  // Compared, before the repair: the first divergence the proof recorded, at its kernel, fixture and pointer, and the fixtures it parts.
  const before = /** @type {any} */ (visualData(D, played(D, PROVE, at('repair')))).prove, dv = P.divergence;
  assert.deepEqual([before.divergence?.fixture, before.divergence?.pointer, before.divergence?.outcome], [dv.fixture, dv.pointer, dv.outcomes[dv.kernel]]);
  const parted = P.backend.filter((/** @type {any} */ r, /** @type {number} */ i) => dv.runs[i].outcome !== r.kernels[K[0]].outcome || dv.runs[i].rows !== r.kernels[K[0]].rows).length;
  assert.deepEqual([before.runs, before.parted, before.agree], [n * K.length, parted, n - parted]);
  assert.ok(parted > 0, 'the recorded divergence parts no fixture');
  // Proven, at the end: each count is the record's.
  const s = played(D, PROVE), d = /** @type {any} */ (visualData(D, s)).prove;
  const admitted = plan.admission.find((/** @type {any} */ a) => a.expect.admitted), refusedPlan = plan.admission.find((/** @type {any} */ a) => a.expect.refused);
  const admission = (/** @type {any} */ a) => P.admission.find((/** @type {any} */ x) => x.label === a.label);
  const sum = (/** @type {(k: string) => number} */ f) => K.reduce((a, /** @type {string} */ k) => a + f(k), 0);
  assert.deepEqual(
    [d.kernels, d.fixtures, d.runs, d.agree, d.parted, d.transformations, d.profile, d.admitted, d.refused?.code, d.refused?.kernels],
    [K.length, n, n * K.length, n, 0, T, P.sda.profile.id, K.filter((/** @type {string} */ k) => admission(admitted).kernels[k].admitted).length, refusedPlan.expect.refused, K.filter((/** @type {string} */ k) => admission(refusedPlan).kernels[k].refused).length]);
  assert.deepEqual([d.proven?.verdict, d.proven?.on, d.proven?.rows], [P.verdict, P.proven, n]);
  assert.deepEqual([d.projections?.languages, d.projections?.expressions, d.projections?.held, d.projections?.agree],
    [K.length, sum((k) => P.projections[k].readBack.expressions), sum((k) => P.projections[k].readBack.held), n]);
  assert.deepEqual([d.every?.kernels, d.every?.cases, d.every?.agree], [K.length, P.endToEnd.length, P.endToEnd.filter((/** @type {any} */ c) => c.agree).length]);
  assert.equal(d.repaired?.edits, D.projects[plan.backend].repair.edits.length);
  // What the proof handled, as the Saves tile reads it: each run, comparison, check, projection and record the proof made, by the record.
  // (What typing the frontend's feature placed is its compiler's count, the steps and outcomes it wrote, not the proof's.)
  const handled = s.runs.filter((/** @type {string} */ r) => r.startsWith('prove|') && !r.startsWith('prove|compile|')).map(proveCounts).reduce((a, /** @type {any} */ c) => Object.fromEntries(Object.keys(c).map((k) => [k, (a[k] ?? 0) + c[k]])), /** @type {any} */ ({}));
  const ports = projectData(D, plan.frontend).build.stages.filter((/** @type {any} */ st) => st.how === 'press').reduce((a, /** @type {any} */ st) => a + st.edits.length, 0), E = P.endToEnd.length;
  // The adapter generator's ports as it wrote them, before the repair revised the rules, each file checked and every line placed; the fixture
  // generator's runs, each proved, and every fixture it kept placed.
  const adapters = D.projects[plan.backend].implementations.filter((/** @type {any} */ x) => x.recipe).map((/** @type {any} */ x) => x.before ?? x), G = P.generation;
  const lines = adapters.reduce((a, /** @type {any} */ x) => a + x.text.split('\n').length - 1, 0);
  assert.deepEqual(handled, {
    checked: 2 * K.length * T + ports + adapters.length, placed: sum((k) => P.projections[k].readBack.held) + lines + G.fixtures.length, stored: 1, traced: 0,
    proved: n * K.length + K.length + n * K.length + P.frontend.length + 1 + (E * K.length - 1) + G.tried, compared: n * (K.length - 1) + n * K.length + E * (K.length - 1),
  });
  // A proof of fewer fixtures and fewer cases is counted as fewer: nothing is counted but what the record holds.
  const fewer = { ...D, prove: { ...D.prove, proof: { ...P, backend: P.backend.slice(0, -1), endToEnd: P.endToEnd.slice(0, -1) } } };
  const f = /** @type {any} */ (visualData(fewer, played(fewer, PROVE))).prove;
  assert.deepEqual([f.fixtures, f.runs, f.agree, f.every?.cases], [n - 1, (n - 1) * K.length, n - 1, E - 1]);
});

test('the proof is refused once an input it names has changed or it records a failure, and is PROVEN exactly when the outcome contract says', () => {
  const P = D.prove.proof, plan = D.prove.plan, kept = (/** @type {string} */ name) => (ENGINE_INPUT.test(name) ? null : P.inputs[name]);
  assert.equal(recordedProof(P), P, 'the recorded proof is not the bundle\'s');
  // The design's engine is proved at the design's revision, and is no input the platform keeps: the proof stands without it.
  assert.equal(recordedProof(P, kept), P);
  const named = Object.keys(P.inputs).filter((p) => !ENGINE_INPUT.test(p));
  assert.ok(named.length > 0 && named.length < Object.keys(P.inputs).length, 'the proof names no kept input, or none of the engine');
  for (const changed of [named[0], named.at(-1)]) assert.throws(() => recordedProof(P, (name) => (name === changed ? `sha256:${'0'.repeat(64)}` : kept(name))), new RegExp(`proves what has since changed \\(${changed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`));
  assert.throws(() => recordedProof(P, (name) => (name === named[0] ? null : kept(name))), /proves what has since changed/, 'an input no longer kept is no proof');
  assert.throws(() => recordedProof({ ...P, verdict: 'UNPROVEN', failures: ['java parts on a fixture'] }, kept), /is UNPROVEN: java parts on a fixture/);
  assert.throws(() => recordedProof({ ...P, verdict: 'PROVEN?' }, kept), /prove#\/\$defs\/proof|verdict/);
  // The recorded verdict is the one the outcome contract gives the record, and the rule parts on each way a proof fails.
  assert.equal(provenOf(P, plan), P.verdict === 'PROVEN', `the proof is ${P.verdict} where the outcome contract says ${provenOf(P, plan) ? 'PROVEN' : 'UNPROVEN'}`);
  const [k0, k1] = P.kernels, row = P.backend[0], c0 = P.endToEnd[0];
  for (const [why, X] of /** @type {[string, any][]} */ ([
    ['a kernel misses a fixture\'s outcome', { ...P, backend: [{ ...row, kernels: { ...row.kernels, [k1]: { ...row.kernels[k1], outcome: `${row.expect.outcome}?` } } }, ...P.backend.slice(1)] }],
    ['two kernels leave different rows', { ...P, backend: [{ ...row, kernels: { ...row.kernels, [k1]: { ...row.kernels[k1], rows: `sha256:${'0'.repeat(64)}` } } }, ...P.backend.slice(1)] }],
    ['an end-to-end case parts', { ...P, endToEnd: [{ ...c0, agree: false }, ...P.endToEnd.slice(1)] }],
    ['a refused program is admitted', { ...P, admission: P.admission.map((/** @type {any} */ a) => ({ ...a, kernels: { ...a.kernels, [k0]: { admitted: true } } })) }],
  ])) assert.equal(provenOf(X, plan), false, why);
  // Each example the outcome contract keeps holds it, and is PROVEN exactly when every case agrees on every kernel and every projection read back whole.
  const examples = JSON.parse(readFileSync(new URL('../../../../docs/coverage/design/contract-examples.json', import.meta.url), 'utf8')).contracts['live-circuit/circuit/agent/frontend/contracts/flow/end-to-end-proof-result.v1.schema.json'][''];
  assert.ok(examples.length > 0, 'the outcome contract keeps no example');
  for (const x of examples) {
    assert.deepEqual(flowProblems('end-to-end-proof-result.v1', x), []);
    const ks = x.kernels, whole = ks.every((/** @type {string} */ k) => x.projections[k].readBack.held === x.projections[k].readBack.expressions);
    const agree = x.cases.every((/** @type {any} */ c) => c.agree && ks.every((/** @type {string} */ k) => c.outcome[k] === c.outcome[ks[0]] && c.shown[k] === c.shown[ks[0]]));
    assert.equal(x.status === 'PROVEN', whole && agree, `an example is ${x.status} where its cases and projections say otherwise`);
  }
});

test('fixture trials and the integrated set keep the original cases, the verification and the publication', () => {
  const suite = D.assembly.runs.suite, scene = D.uses.find((/** @type {any} */ u) => D.scenes[u.scene].ends.executed).scene;
  const baseline = JSON.stringify([D.assembly.runs, D.output.records, D.obligations.cases]);
  const first = suite.cases.find((/** @type {any} */ c) => c.id === c.onMatch);
  // The verb the executing scene opens with, as its first step presses it.
  const verb = beatsOf(D.scenes[scene]).flatMap((/** @type {any} */ b) => b.do).find((/** @type {any} */ a) => a.click && Object.hasOwn(D.surface.verbs, a.click)).click;
  const state = apply(D, initial(D, scene), verb);
  const copy = apply(D, state, 'trial:' + first.id);
  const earlier = typeIn(copy, 'input:trial-answer', 'a', D), latest = typeIn(earlier, 'input:trial-answer', 'ab', D);
  assert.ok(!latest.trial.matches && latest.trial.record.file.text === 'ab' && latest.trial.record.inputDigest !== earlier.trial.record.inputDigest && latest.trial.record.root !== earlier.trial.record.root, 'each edit executes its own input and replaces the returned bytes');
  const invalid = typeIn(latest, 'input:trial-request', '', D);
  assert.ok(invalid.trial.invalid && !invalid.trial.trace && !invalid.trial.record && startIntegrated(D, invalid, true) === invalid, 'invalid input clears the output and cannot launch a suite');
  const restored = apply(D, invalid, 'restore');
  assert.ok(!restored.trial.dirty && restored.trial.matches && restored.trial.record.inputDigest === copy.trial.record.inputDigest && restored.trial.record.run !== copy.trial.record.run, 'reset reruns the original case');
  let live = startIntegrated(D, latest, true);
  const paused = apply(D, live, 'freeze');
  assert.equal(advanceIntegrated(D, paused), paused, 'pausing an integrated run holds the event');
  live = apply(D, paused, 'freeze');
  /** @type {string[]} */ const events = [];
  while (live.playback) {
    const { event } = live.playback;
    if (event.count && !event.complete) events.push(live.trial.trace.visits[event.count - 1].id);
    else if (!event.count) assert.ok(event.frame.image && event.frame.facts, 'a gesture has its application frame');
    live = advanceIntegrated(D, live);
  }
  const visits = live.batch.flatMap((/** @type {any} */ r) => r.trace.visits);
  assert.ok(JSON.stringify(events) === JSON.stringify(visits.map((/** @type {any} */ v) => v.id)) && visits.every((/** @type {any} */ v) => v.kernel && v.returned === v.variant.outcome), 'the animated calls are the executed kernel visits, in order');
  assert.ok(live.batch.length === suite.cases.length && live.batch.every((/** @type {any} */ c) => c.matches === (c.id !== first.id)) && new Set(live.batch.map((/** @type {any} */ c) => c.record.run)).size === suite.cases.length, 'a difference survives the remaining isolated cases');
  assert.ok(baseline === JSON.stringify([D.assembly.runs, D.output.records, D.obligations.cases]) && proofOf(D, state) === proofOf(D, live), 'fixture edits and integrated runs leave the baseline and the proof intact');
});

test('the SEJ project in the editor: every scenario its own file, followed in Explorer, edited, run and published by digest', () => {
  const pub = Object.keys(D.scenes).find((id) => D.scenes[id].ends.published) ?? Object.keys(D.scenes)[0];
  const state = initial(D, pub), api = workspaceApi(D, state);
  const files = projectFiles(D, api), paths = D.surface.workspace.paths;
  const scenarios = Object.values(files).filter((/** @type {any} */ f) => f.sc), items = files[paths.manifest].value.files;
  assert.ok(scenarios.length === api.doc.scenarios.length && items.length === Object.values(files).filter((/** @type {any} */ f) => !['manifest', 'import'].includes(f.kind)).length, 'every scenario has its own file and every transformed file is in the manifest');
  for (const item of items) {
    const file = files[item.path];
    assert.ok(file && file.kind !== 'import' && sha256(file.text) === item.digest, 'wrong working project path or digest ' + item.path);
    if (!file.sc) continue;
    const selected = apply(D, state, 'ide:open:' + file.path);
    for (const c of file.cases) {
      const visit = apply(D, apply(D, selected, 'ide:fixture:' + c.id), 'ide:run').ide.result;
      assert.ok(visit?.holds && visit.digest === item.digest.slice(7, 19) && visit.id === c.id, 'wrong case or source in the file run ' + file.path + ' ' + c.id);
    }
    assert.ok(files[item.feature]?.kind === 'feature' && files[item.fixtures]?.kind === 'cases' && item.calls.every((/** @type {any} */ c) => files[c.target]?.sc.obligation === file.sc.operations.find((/** @type {any} */ op) => op.id === c.operation)?.invokes), 'feature, fixture or call missing from ' + file.path);
  }
  const published = visualData(D, apply(D, state, 'publish')).published;
  assert.ok(published.manifest.digest === files[paths.manifest].digest && published.features.every((/** @type {any} */ entry) => files[paths.circuits + '/' + entry.scenario + paths.sej].digest === entry.circuit), 'the published project is the reviewed manifest and SEJ files, by digest');
  const file = files[D.surface.workspace.entry], opened = apply(D, state, 'ide:open:' + file.path), assembly = apply(D, opened, 'view:' + D.surface.views[0].id);
  const tree = shellHtml(D, assembly);
  assert.ok(tree.includes('id="project-explorer"') && !tree.includes('data-t="ide:files"') && visualData(D, assembly).explorer.path === paths.manifest, 'the assembly keeps Explorer and reveals the project manifest');
  const collapsed = apply(D, assembly, 'ide:folder:' + paths.circuits);
  for (const f of /** @type {any[]} */ (scenarios)) {
    const selected = apply(D, collapsed, 'chip:' + f.sc.obligation), shown = shellHtml(D, selected);
    assert.ok(!selected.ide.enabled && selected.chip === f.sc.obligation && selected.ide.expanded.includes(paths.circuits) && shown.includes('ed-file on" title="' + f.path + '"') && shown.includes('class="sr-canvas"'), 'Explorer follows the selection to ' + f.path);
  }
  const root = apply(D, assembly, 'chip:' + file.sc.obligation), hidden = apply(D, root, 'explorer');
  const edge = file.calls.find((/** @type {any} */ c) => c.target), nested = apply(D, hidden, 'call:' + edge.operation), restoredSidebar = apply(D, nested, 'explorer');
  assert.ok(!shellHtml(D, nested).includes('id="project-explorer"') && nested.chip === files[edge.target].sc.obligation && visualData(D, restoredSidebar).explorer.path === edge.target && !restoredSidebar.ide.enabled && restoredSidebar.trail.length === 1, 'restoring Explorer reveals the current callee without navigating away');
  // The Explorer folds to its edge as the view changes; slid out, as a person presses its tab, it still holds the tracked file.
  assert.ok(shellHtml(D, apply(D, apply(D, restoredSidebar, 'view:' + D.surface.views[1].id), 'lay:peek:explorer')).includes('ed-file on" title="' + edge.target + '"'), 'Rules keeps the tracked file');
  const paused = apply(D, opened, 'ide:debug'), enter = apply(D, apply(D, paused, 'explorer'), 'ide:into'), back = apply(D, enter, 'explorer');
  const at = apply(D, paused, 'ide:locate:' + encodeURIComponent(file.path) + ':legend-provider');
  const nextUse = apply(D, at, 'ide:use:next');
  assert.ok(paused.ide.frames.length && nextUse.ide.source.index === 1);
  assert.equal(nextUse.ide.frames, paused.ide.frames);
  assert.equal(nextUse.ide.focus, paused.ide.focus);
  assert.equal(nextUse.ide.fixture, paused.ide.fixture);
  assert.equal(nextUse.ide.source.site.property, 'steps[1].provider');
  assert.ok(enter.ide.frames.length === 2 && back.ide.frames === enter.ide.frames && back.ide.file === edge.target && !back.ide.hidden && back.ide.tabs.includes(file.path), 'Explorer keeps the tabs and the paused frame across a call');
  const callStep = paused.ide.focus, armed = apply(D, opened, 'ide:point:' + callStep);
  const stopped = apply(D, armed, 'ide:debug');
  assert.equal(stopped.ide.focus, callStep);
  assert.equal(stopped.ide.hit?.step, callStep);
  assert.equal(stopped.ide.hit.stops, true);
  const inside = apply(D, stopped, 'ide:into'), over = apply(D, stopped, 'ide:over');
  assert.equal(inside.ide.file, edge.target);
  assert.equal(inside.ide.frames.length, 2);
  const out = apply(D, inside, 'ide:out');
  assert.equal(out.ide.file, file.path);
  assert.equal(out.ide.frames.length, 1);
  assert.equal(out.ide.focus, over.ide.focus);
  assert.notEqual(out.ide.focus, callStep);
  const resumed = apply(D, out, 'ide:resume');
  assert.equal(resumed.ide.frames.length, 0);
  assert.equal(resumed.ide.result.holds, true);
  const disarmed = apply(D, resumed, 'ide:point:' + callStep);
  assert.deepEqual(disarmed.ide.points, opened.ide.points);
  assert.equal(bufferOf(D, files, disarmed.ide, file.path).digest, file.digest);
  const baseline = apply(D, opened, 'ide:run'), changed = JSON.parse(file.text), original = baseline.ide.result;
  const other = changed.outcomes.find((/** @type {any} */ o) => o.id !== original.outcome);
  changed.steps.at(-1).expression.fields[D.ruleset.scenario.change] = { op: 'literal', value: other.id };
  const draft = typeIn(baseline, 'input:sej', JSON.stringify(changed), D), redisplayed = apply(D, apply(D, draft, 'explorer'), 'explorer');
  assert.ok(redisplayed.ide.edits === draft.ide.edits && redisplayed.ide.file === draft.ide.file, 'collapsing Explorer keeps unsaved edits');
  assert.ok(original.holds && !draft.ide.result && !targets(D, draft).has('publish'), 'an edit clears the old result and blocks publication');
  const next = apply(D, draft, 'ide:run'), working = bufferOf(D, files, next.ide, paths.manifest), digest = working.value.files.find((/** @type {any} */ x) => x.path === file.path).digest;
  assert.ok(next.ide.result?.outcome === other.id && !next.ide.result.holds && next.ide.result.digest === digest.slice(7, 19) && file.digest !== digest && sha256(file.text) === file.digest, 'a changed SEJ expression reaches the new outcome under its own digest');
  const invalid = typeIn(next, 'input:sej', '{', D);
  assert.ok(!invalid.ide.result && !targets(D, invalid).has('ide:run') && !targets(D, invalid).has('publish'), 'an incomplete edit clears the run and blocks execution');
  const restored = apply(D, invalid, 'ide:revert');
  assert.ok(apply(D, restored, 'ide:run').ide.result.digest === original.digest && targets(D, restored).has('publish'), 'reverting restores the verified contents');
});

test('a command-line project\'s run keeps its command, its two streams and its exit status', () => {
  const { root, run, revision, circuit, trace, outcome, input, inputDigest } = D.output.records[0];
  for (const exitCode of [0, 2]) {
    const terminal = { root, run, revision, circuit, trace, outcome, input, inputDigest, kind: 'cli', command: 'tool --check', stdout: exitCode ? '' : 'one\\ntwo\\n', stderr: exitCode ? '<error> & details' : '', exitCode };
    hold('run-output#/$defs/output', terminal, 'a command-line run');
    const rendered = terminalHtml(terminal, D.output.words);
    assert.ok(rendered.includes(terminal.command) && rendered.includes(`data-exit="${exitCode}"`) && rendered.includes('data-stream="stdout"') && rendered.includes('data-stream="stderr"') && rendered.includes(exitCode ? '&lt;error&gt; &amp; details' : terminal.stdout), 'the terminal keeps the command, separate literal streams and the exit status');
  }
});

test('each recorded run holds visit by visit, and the assembly\'s chips and calls stand where they stood without it', () => {
  // Where the assembly puts its chips and its calls, every class aside: what a run may light, never move.
  const lens = (/** @type {string} */ html) => { const at = html.indexOf('sr-asml'); return at < 0 ? '' : html.slice(html.lastIndexOf('<section', at), html.indexOf('</section>', at)); };
  const placed = (/** @type {string} */ html) => [...lens(html).matchAll(/<(rect|svg|path) class="(chip-box|cm-f|inv|estate)\b[^"]*"((?:\s(?:x|y|width|height|d|viewBox)="[^"]*")+)/g)].map((m) => m[1] + m[2] + m[3]).sort();
  let held = 0;
  for (const t of D.assembly.runs.traces) {
    const r = D.project.revisions.find((/** @type {any} */ x) => x.taken?.reported === t.revision) ?? D.project.revisions.find((/** @type {any} */ x) => x.id === t.revision);
    assert.ok(r, `${t.test} names no revision the project has`);
    // The assembly as the engineer opens it: its view pressed, the editor set aside, in the first scene that opens on a repository (Build
    // opens on a new project of its own, with no assembly).
    const opens = /** @type {string} */ (Object.keys(D.scenes).find((id) => !initial(D, id).build));
    const s = apply(D, { ...initial(D, opens), rev: r.id, observed: [r.id], resolved: [r.id], inScope: [D.obligations.obligations[0].id], members: D.assembly.members }, 'view:' + D.surface.views[0].id);
    const tr = R.trace(s, t.test);
    assert.ok(tr, `${t.test}: no run at ${r.id}`);
    if (tr.holds) held += 1;
    else assert.ok(tr.problems.length > 0, `${t.test} holds nothing and says why nothing`);
    const html = lens(shellHtml(D, s)), assembly = R.assembly(s);
    const pins = [...html.matchAll(/<path class="inv [^"]+" d="([^"]+)"/g)].map(m => m[1]);
    const calls = assembly.edges.filter(e => e.held);
    assert.equal(pins.length, calls.length, t.test + ' must draw just the declared calls');
    assert.equal(new Set(pins).size, pins.length, t.test + ' shares a pin or lane');
    assert.equal([...html.matchAll(/class="chip-box"/g)].length, assembly.doc.scenarios.length);
    assert.equal([...html.matchAll(/class="cm-f cm-f-boundary /g)].length, assembly.doc.scenarios.length);
    assert.doesNotMatch(html, /data-t="(?:alt:|unas:|src:|sca:)|fk-sc-cell/);
    assert.deepEqual(placed(shellHtml(D, { ...s, run: t.test })), placed(shellHtml(D, s)), `${t.test}: the run moved a chip or a call`);
  }
  assert.ok(held > 0, 'no recorded run holds');
});
