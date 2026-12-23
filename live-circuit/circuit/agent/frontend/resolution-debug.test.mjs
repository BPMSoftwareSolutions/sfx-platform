// Repository transformation's Test 7: the debugger (breakpoints, conditions and the application beside the step), held on the drawing
// project's own fixtures by the cases in fixtures/resolution-debug.json (contract: fixtures/resolution-debug.schema.json). The breakpoint
// and its condition are the ones the Debug scene's beats keep in the project editor; the session is the editor's debug-session.v1 to the
// scenario runner's debugger (kernel/js/debug-session.js) on the agent's own publication read back by digest, on every fixture of that
// breakpoint's circuit; which fixtures the condition holds on is what the kernel's evaluator finds on each one's own scope; the steps that
// ran are what Execute's runner kept for the same input (scenario-run.v1); each screen is the frame the project's own code drew
// (data/screens.json), or the terminal a command-line adapter wrote, and the run overlay (invocation-join besidePause) stands it beside
// the step. Nothing here is the design's value.
// node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/resolution-debug.test.mjs
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { problems, unknown } from '../../contract-check.js';
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { preview } from '../../sej/js/sej.js';
import { openDebug } from '../../kernel/js/debug-session.js';
import { runScenarioCircuit } from '../../kernel/js/run-scenario-circuit.js';
import { besidePause } from '../js/invocation-join.js';
import { apply, beatsOf, begin, initial, targets, typedOf, typeIn, workspaceApi } from '../js/resolution-view.js';
import { bufferOf, conditionOf, pointsOf, projectFiles, workingProjectOf } from '../js/project-files.js';
import { D, debugAdapter, debugBase } from '../../../../tools/frontend-kernel/page/consumer-bases.mjs';
import PAUSE from './contracts/flow/debug-pause.v1.schema.json' with { type: 'json' };
import RUN_REQUEST from './contracts/flow/scenario-run-request.v1.schema.json' with { type: 'json' };

const json = (/** @type {string} */ p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const FS = json('./fixtures/resolution-debug.schema.json'), F = json('./fixtures/resolution-debug.json');
const SCENE = 'debug', X = await debugBase(SCENE), point = X.breakpoint;
const [BREAKPOINT, CURSOR, ENTRY, , END] = PAUSE.properties.stopped.enum;
const act = (/** @type {any} */ s, /** @type {any} */ a) => a.click ? apply(D, s, a.click) : a.type ? typeIn(s, a.type, typedOf(D, s, a), D) : s;

// ---------------------------------------------------------------- the editor: the scene replayed, press by press

/** Each press of the Debug scene, with the state before and after it, until a breakpoint with a condition stands. */
const presses = (() => {
  const beats = beatsOf(D.scenes[SCENE]), out = [];
  let s = initial(D, SCENE);
  for (let k = 0; k < beats.length; k++) {
    s = begin(D, s, k);
    for (const a of beats[k].do) {
      const before = s;
      s = act(s, a);
      out.push({ a, before, after: s });
      if (pointsOf(s.ide).some((/** @type {any} */ p) => p.condition)) return out;
    }
  }
  return out;
})();
const set = presses.find((p) => pointsOf(p.after.ide).length > pointsOf(p.before.ide).length), kept = /** @type {any} */ (presses.at(-1));
const typed = /** @type {any} */ (presses.findLast((p) => p.a.type));
/** Every file's digest and the working project's manifest, as the editor holds them at a state. @param {any} s */
function digests(s) {
  const api = workspaceApi(D, s), files = projectFiles(D, api), working = workingProjectOf(D, api, s.ide);
  return canonical({ files: Object.keys(files).map((path) => [path, bufferOf(D, files, s.ide, path).digest]), manifest: working?.manifest, digest: working?.digest });
}

// ---------------------------------------------------------------- the runner: sessions on the agent's own publication

const sessionOf = (/** @type {string} */ kind = 'ui', screens = { captures: [], frames: {} }) =>
  openDebug({ D, record: X.record, sources: X.sources, adapter: debugAdapter(X, kind, screens) });
const ran = new Map();
/** The steps the kernel ran for a fixture, as Execute's runner keeps them for the same input (scenario-run.v1). @param {string} fixture */
function stepsOf(fixture) {
  if (!ran.has(fixture)) ran.set(fixture, (async () => {
    const adapter = debugAdapter(X), input = adapter({ fixture }).given();
    const request = { contractId: RUN_REQUEST.properties.contractId.const, circuit: X.entry.digest, mode: 'fixture', fixture, input, inputRevision: sha256(canonical(input)) };
    const [kase] = (await runScenarioCircuit({ D, record: X.record, sources: X.sources, restored: X.B.project.restored, request, adapter })).cases;
    assert.equal(kase.reason, null, `${fixture} runs to an outcome`);
    return /** @type {string[]} */ (kase.run.visits[0].steps);
  })());
  return ran.get(fixture);
}
/** What the kernel's evaluator finds the scene's condition to be on each fixture's own scope at the breakpoint: the scope a session on
 * that fixture alone pauses there with, the breakpoint standing without its condition. */
const found = (async () => {
  const values = new Map();
  for (const fixture of X.session.fixtures) {
    const alone = await sessionOf().send({ ...X.session, fixtures: [fixture], breakpoints: [{ file: point.file, step: point.step }] });
    assert.deepEqual([alone.stopped, alone.stack.at(-1)], [BREAKPOINT, { file: point.file, step: point.step }], fixture);
    const r = preview(point.condition, { input: alone.scope });
    assert.equal(r.refused, undefined, `the scene's condition is evaluated on ${fixture}`);
    values.set(fixture, r.value);
  }
  return values;
})();
/**
 * A pause held to debug-pause.v1, and its screen to the frame captured after the last step that ran (before any, the screen the run
 * began on) for that revision, circuit and fixture, which the run overlay stands beside the step. @param {any} pause @param {string} kind @param {any} screens
 */
async function heldBeside(pause, kind, screens) {
  assert.deepEqual(problems(PAUSE, pause), []);
  assert.ok(pause.stack.length <= 1, 'the circuit debugged declares no call');
  const steps = await stepsOf(pause.fixture), top = pause.stack.at(-1), at = top ? steps.indexOf(top.step) : steps.length;
  assert.ok(at >= 0, `${top?.step} is a step ${pause.fixture} ran`);
  const last = at > 0 ? steps[at - 1] : null, kept = kind === 'ui' ? X.screens : screens;
  const [capture] = kept.captures.filter((/** @type {any} */ c) => c.digest === X.record.revision && c.circuit === X.circuit && c.case === pause.fixture);
  const frame = last ? capture?.after[last] : capture?.before;
  assert.ok(frame, `${pause.fixture} is captured ${last ? 'after ' + last : 'before its run'}`);
  assert.deepEqual(pause.screen, { kind, frame, ...(last ? { after: last } : {}) });
  assert.deepEqual(besidePause(pause, kept, X.circuit), { kind, frame, after: last, step: top?.step ?? null, shown: kept.frames[frame] });
}

/** Each kind of case, run on the case. @type {Record<string, (c: any) => Promise<void> | void>} */
const KINDS = {
  toggle() {
    assert.ok(set, 'the scene sets a breakpoint');
    const cleared = act(kept.after, set.a);
    assert.ok(!pointsOf(cleared.ide).some((/** @type {any} */ p) => p.path === point.file && p.step === point.step), 'the same press clears it');
    const open = digests(set.before);
    for (const s of [set.after, kept.after, cleared]) assert.equal(digests(s), open);
  },
  keep(c) {
    const keepIt = kept.a.click, E = typed.before;
    assert.ok(targets(D, typeIn(E, typed.a.type, typedOf(D, E, typed.a), D)).has(keepIt), "the scene's own condition can be kept");
    const file = bufferOf(D, projectFiles(D, workspaceApi(D, E)), E.ide, point.file), steps = file.value.steps.map((/** @type {any} */ x) => x.name);
    const read = c.condition.reads && steps[steps.indexOf(point.step) + (c.condition.reads === 'own' ? 0 : 1)];
    if (c.condition.reads) assert.ok(read, `${point.file} has a step ${c.condition.reads === 'own' ? 'at' : 'after'} ${point.step}`);
    else assert.notEqual(preview(c.condition.expression, { input: {} }).refused, undefined, 'the kernel refuses the operator');
    const text = JSON.stringify(c.condition.expression ?? { op: 'path', path: read });
    assert.ok(conditionOf(D, file, point.step, text).error, 'the editor finds what is wrong with it');
    assert.ok(!targets(D, typeIn(E, typed.a.type, text, D)).has(keepIt), "it can't be kept");
  },
  async every(c) {
    const values = await found, { fixtures } = X.session, holds = fixtures.filter((f) => values.get(f) === true), before = canonical(X.record);
    assert.ok(holds.length > 0 && holds.length < fixtures.length, "the scene's condition holds on some fixtures and not on others");
    for (const kind of c.screens) {
      const screens = { captures: [], frames: {} }, debug = sessionOf(kind, screens), pauses = [await debug.send(X.session)];
      while (pauses.at(-1).stopped !== END && pauses.length <= fixtures.length) pauses.push(await debug.send({ ...X.session, command: 'continue' }));
      const paused = pauses.filter((p) => p.stopped === BREAKPOINT), end = pauses.at(-1);
      assert.deepEqual(paused.map((p) => p.fixture), holds, kind);
      for (const p of paused) assert.deepEqual(p.breakpoint, { ...point, value: true });
      assert.equal(end.stopped, END);
      assert.deepEqual(end.passed, fixtures.filter((f) => !holds.includes(f)).map((fixture) => ({ fixture, file: point.file, step: point.step, value: values.get(fixture) })));
      assert.deepEqual(end.results.map((/** @type {any} */ r) => r.fixture), fixtures);
      for (const p of pauses) await heldBeside(p, kind, screens);
    }
    assert.equal(canonical(X.record), before, 'no breakpoint, condition or cursor reaches the publication');
  },
  async cursor(c) {
    for (const kind of c.screens) {
      const first = async (/** @type {any} */ screens) => { const debug = sessionOf(kind, screens); return { debug, at: await debug.send(X.session) }; };
      const { at } = await first({ captures: [], frames: {} }), steps = await stepsOf(at.fixture);
      assert.equal(at.stopped, BREAKPOINT);
      const later = steps.slice(steps.indexOf(point.step) + 1);
      assert.ok(later.length, `${point.step} isn't the last step ${at.fixture} ran`);
      for (const step of later) {
        const screens = { captures: [], frames: {} }, { debug, at: from } = await first(screens), cursor = { file: point.file, step };
        const there = await debug.send({ ...X.session, command: 'to-cursor', cursor });
        assert.deepEqual([there.stopped, there.fixture, there.stack.at(-1)], [CURSOR, from.fixture, cursor], `${kind} to ${step}`);
        await heldBeside(from, kind, screens);
        await heldBeside(there, kind, screens);
      }
    }
  },
  async sooner(c) {
    const values = await found, { fixtures } = X.session;
    const holding = fixtures.find((f) => values.get(f) === true), passing = fixtures.find((f) => values.get(f) !== true);
    for (const kind of c.screens) for (const fixture of /** @type {string[]} */ ([holding, passing])) {
      const steps = await stepsOf(fixture), i = steps.indexOf(point.step), cursor = { file: point.file, step: /** @type {string} */ (steps.at(-1)) };
      assert.ok(i > 0 && i < steps.length - 1, `${fixture} runs a step before ${point.step} and one after it`);
      const screens = { captures: [], frames: {} }, debug = sessionOf(kind, screens), alone = { ...X.session, fixtures: [fixture] };
      const pauses = [await debug.send({ ...alone, breakpoints: [] })];
      assert.deepEqual([pauses[0].stopped, pauses[0].stack.at(-1)], [ENTRY, { file: point.file, step: steps[0] }], 'no breakpoint the run reaches: it pauses on entry');
      pauses.push(await debug.send({ ...alone, command: 'to-cursor', cursor }));
      if (fixture === holding) {
        assert.deepEqual([pauses[1].stopped, pauses[1].stack.at(-1), pauses[1].breakpoint?.value], [BREAKPOINT, { file: point.file, step: point.step }, true], `${kind}: sooner, where it holds`);
        pauses.push(await debug.send({ ...alone, command: 'to-cursor', cursor }));
        assert.deepEqual([pauses[2].stopped, pauses[2].stack.at(-1)], [CURSOR, cursor]);
      } else {
        assert.deepEqual([pauses[1].stopped, pauses[1].stack.at(-1)], [CURSOR, cursor], `${kind}: on past it, where it doesn't`);
        assert.deepEqual(pauses[1].passed, [{ fixture, file: point.file, step: point.step, value: values.get(fixture) }]);
      }
      for (const p of pauses) await heldBeside(p, kind, screens);
    }
  },
};

test('each case holds to its contract, every bullet of Test 7 is proven by one, and the kept scene keeps a breakpoint with a condition', () => {
  assert.deepEqual(unknown(FS), []);
  assert.deepEqual(problems(FS, F), []);
  const ids = F.cases.map((/** @type {any} */ c) => c.id);
  assert.deepEqual(ids.filter((/** @type {string} */ id, /** @type {number} */ i) => ids.indexOf(id) !== i), []);
  assert.deepEqual(F.bullets.map((/** @type {string} */ _, /** @type {number} */ i) => i).filter((/** @type {number} */ i) => !F.cases.some((/** @type {any} */ c) => c.proves.includes(i))), []);
  for (const c of F.cases) assert.ok(c.proves.every((/** @type {number} */ i) => i < F.bullets.length), c.id);
  assert.ok(point.condition && X.session.fixtures.length > 1);
});

for (const c of F.cases) test(`${c.id}: ${c.label}`, { todo: c.todo }, () => KINDS[c.kind](c));
