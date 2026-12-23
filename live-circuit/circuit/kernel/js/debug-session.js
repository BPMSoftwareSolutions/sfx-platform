// @ts-check
// The scenario runner's debugger. The project editor sends debug-session.v1 for each command (start, continue, over, into, out,
// to-cursor, stop): the working revision and the circuit by their digests, the fixture or every fixture, each breakpoint with its
// condition, and the cursor. A session its contract refuses, or one naming another revision, a file that isn't an entry or a fixture its
// circuit doesn't declare, is never run. Start runs each fixture in turn as Execute runs a case (kernel/js/run-scenario-circuit.js
// executeBound): every provider through the kernel its binding names, only external effects from the adapter. Each run keeps every step
// it reached in order, across declared calls, with the scope the kernel evaluates it in (the given and every earlier step's answer) and
// the screen the run captured after the last step that ran. The session then stands before a step, and the runner keeps where: no
// position is the editor's. A breakpoint's condition is evaluated by the kernel's own evaluator on that scope: true pauses, a refusal
// pauses and shows it, any other value runs on and is listed as passed with it. With no breakpoint in the files the runs reach, it pauses
// on entry. Each answer is debug-pause.v1, held to its contract; one that breaks it is a fault of the runner, never handed on. A stopped
// run refuses the session with its reason, and so does a capture that isn't of this run, revision, fixture, visit and step. Breakpoints,
// conditions and the cursor are read, never written: no SEJ, manifest or digest changes.
//   openDebug({ D, record, sources, adapter }) → { send(session) → Promise<debug-pause.v1> }   record and sources: the revision's
//   publication, as runScenarioCircuit takes them. adapter: one, or one for each fixture's { mode, fixture }: { mode: 'fixture',
//   given(at) → the input the project's own code hands the circuit after the fixture's setup, effect(call) as Execute's, capture(at) →
//   { ...at, kind, frame } what the user sees after the step `at.after` (before any, where it is left out), or null where nothing changed }.
//   The stack runs from the circuit debugged to the step paused before.
import { takesOf } from '../../sej/js/from-sej.js';
import { preview } from '../../sej/js/sej.js';
import { canonical } from '../../sej/js/declaration.js';
import { problems } from '../../contract-check.js';
import { executeBound } from './run-scenario-circuit.js';
import SESSION from '../../agent/frontend/contracts/flow/debug-session.v1.schema.json' with { type: 'json' };
import PAUSE from '../../agent/frontend/contracts/flow/debug-pause.v1.schema.json' with { type: 'json' };

const PAUSE_ID = PAUSE.properties.contractId.const, SCREEN = PAUSE.properties.screen.oneOf.find(x => x.type === 'object');
const [BREAKPOINT, CURSOR, ENTRY, STEP, END] = PAUSE.properties.stopped.enum;
const [START, CONTINUE, OVER, INTO, OUT, TO_CURSOR, STOP] = SESSION.properties.command.enum;

/** A step's answer as the kernel puts it in scope for the steps after it (sej/js/from-sej.js fixtureSteps). @param {any} s */
const answerOf = s => (s.skipped ? null : s.kind === 'value' ? s.value : s.kind === 'scenario' ? s.run?.result
  : s.kind === 'statement' ? s.answer : s.each ? s.calls.map((/** @type {any} */ c) => c.answer) : s.calls?.[0]?.answer) ?? null;
/** The scope the kernel evaluates a step in: the given, then each earlier step's answer under its name, a dotted name nested too. @param {any} given @param {any[]} steps */
function scopeOf(given, steps) {
  const scope = structuredClone(given);
  for (const s of steps) {
    const value = structuredClone(answerOf(s)), keys = s.name.split('.');
    scope[s.name] = value;
    let at = scope;
    for (const k of keys.slice(0, -1)) { if (at[k] == null) at[k] = {}; else if (typeof at[k] !== 'object') { at = null; break; } at = at[k]; }
    if (at && keys.length > 1) at[keys.at(-1)] = value;
  }
  return scope;
}

/**
 * Open a debugging session on a revision's circuits. Each send answers one command of debug-session.v1 with debug-pause.v1.
 * @param {{ D: any, record: any, sources: Map<string, any>, adapter: any }} at
 */
export function openDebug({ D, record, sources, adapter }) {
  /** @type {any} */ let open = null;
  const fileOf = (/** @type {string} */ scenario) => record.artifacts.find((/** @type {any} */ a) => a.scenario === scenario)?.path;

  /** One fixture run through the kernel, every step it reached kept with its scope and the screen before it. @param {string} id @param {string} fixture @param {string | undefined} expected */
  async function runOf(id, fixture, expected) {
    const run = crypto.randomUUID(), visits = /** @type {any[]} */ ([]), events = /** @type {any[]} */ ([]), last = new Map();
    const chosen = typeof adapter === 'function' ? adapter({ mode: 'fixture', fixture }) : adapter;
    if (!chosen || chosen.mode !== 'fixture' || typeof chosen.given !== 'function') throw Error('INPUT_INVALID');
    const at = { run, revision: record.revision, circuit: id, fixture };
    const given = await chosen.given(structuredClone(at)), input = given && typeof given === 'object' && !Array.isArray(given) ? structuredClone(given) : null;
    if (!input || problems(takesOf(sources.get(id)), input).length) throw Error('INPUT_INVALID');
    /** @type {any} */ let screen = null;
    const capture = async (/** @type {string} */ visit, /** @type {string} */ circuit, /** @type {string | null} */ after) => {
      const asked = { ...at, circuit, visit, ...(after ? { after } : {}) }, reply = await chosen.capture?.(structuredClone(asked));
      if (reply == null) return;
      const shown = { kind: reply.kind, frame: reply.frame, ...(after ? { after } : {}) };
      if (reply.run !== run || reply.revision !== at.revision || reply.circuit !== circuit || reply.fixture !== fixture || reply.visit !== visit ||
          (reply.after ?? null) !== after || problems(SCREEN, shown).length) throw Error('SCREEN_MISMATCH');
      screen = shown;
    };
    const onStep = async (/** @type {{ visit: string, circuit: string, step: string | null, index: number | null }} */ s) => {
      if (!events.length && !last.size) await capture(s.visit, s.circuit, null);
      const ran = last.get(s.visit);
      if (ran) await capture(s.visit, s.circuit, ran);
      if (s.step === null) { last.delete(s.visit); return; }
      last.set(s.visit, s.step);
      events.push({ visit: s.visit, circuit: s.circuit, step: s.step, index: s.index, screen });
    };
    const root = await executeBound({ D, record, sources, circuit: id, input, adapter: chosen, run, visits, onStep });
    const byId = new Map(visits.map(v => [v.id, v]));
    /** @returns {any[]} */
    const callers = (/** @type {any} */ v) => v.parent ? [...callers(byId.get(v.parent)), { file: fileOf(byId.get(v.parent).circuit), step: v.via }] : [];
    for (const e of events) {
      const v = byId.get(e.visit);
      e.file = fileOf(e.circuit);
      e.stack = [...callers(v), { file: e.file, step: e.step }];
      e.scope = scopeOf(input, v.steps.slice(0, e.index));
      e.named = Object.fromEntries((sources.get(e.circuit).named ?? []).map((/** @type {any} */ t) => [t.id, t]));
    }
    return { fixture, events, screen, result: { fixture, outcome: root.outcome, expected, holds: root.outcome === expected } };
  }

  /** Whether a breakpoint stands where a step is about to run, and whether the kernel finds its condition true there. @param {any} e @param {any[]} breakpoints */
  function stopOf(e, breakpoints) {
    const point = breakpoints.find(b => b.file === e.file && b.step === e.step);
    if (!point) return null;
    const at = { file: e.file, step: e.step };
    if (!point.condition) return { stops: true, breakpoint: at };
    const r = preview(point.condition, { input: structuredClone(e.scope) }, e.named);
    if (r.refused !== undefined) return { stops: true, breakpoint: { ...at, condition: point.condition, refused: String(r.refused) } };
    return { stops: r.value === true, value: r.value ?? null, breakpoint: { ...at, condition: point.condition, value: r.value ?? null } };
  }

  /** The answer where the session stands, held to its contract: before a step, or ended with the screen as it was left. @param {string} stopped @param {any} [breakpoint] */
  function pauseOf(stopped, breakpoint) {
    const run = open.runs[open.k], e = open.i === null ? null : run.events[open.i];
    const value = { contractId: PAUSE_ID, revision: open.revision, circuit: open.circuit, fixture: run.fixture, stopped,
      stack: e ? e.stack : [], ...(breakpoint ? { breakpoint } : {}), scope: e ? e.scope : {}, passed: open.passed, results: open.results,
      screen: e ? e.screen : open.left };
    const found = problems(PAUSE, value);
    if (found.length) throw Error(`${PAUSE_ID} breaks its contract: ${found.slice(0, 3).join('; ')}`);
    return structuredClone(value);
  }

  /** The session ends where it stands, the screen as the run left it: at the last fixture's end, or stopped. @param {any} left */
  function ended(left) { Object.assign(open, { i: null, left, ended: true }); return pauseOf(END); }

  /** Run on from where the session stands: past the step it stands before unless `check`, to a breakpoint whose condition holds or is
   * refused, the cursor, or the end, each fixture's run after the last. @param {boolean} check @param {any[]} breakpoints @param {any} [cursor] */
  function walk(check, breakpoints, cursor) {
    for (;;) {
      const run = open.runs[open.k], e = run.events[open.i];
      if (e) {
        if (check) {
          const stop = stopOf(e, breakpoints);
          if (stop?.stops) return pauseOf(BREAKPOINT, stop.breakpoint);
          if (stop) open.passed.push({ fixture: run.fixture, file: e.file, step: e.step, value: stop.value });
          if (cursor && e.file === cursor.file && e.step === cursor.step) return pauseOf(CURSOR);
        }
        check = true;
        open.i++;
        continue;
      }
      open.results.push(run.result);
      if (open.k + 1 >= open.runs.length) return ended(run.screen);
      open.k++;
      open.i = 0;
    }
  }

  /** One move in the order the kernel ran: into the next step, over a call, or out to the caller. @param {string} command @param {any[]} breakpoints */
  function stepped(command, breakpoints) {
    const run = open.runs[open.k], depth = run.events[open.i].stack.length;
    let j = open.i + 1;
    if (command === OVER) while (j < run.events.length && run.events[j].stack.length > depth) j++;
    if (command === OUT) while (j < run.events.length && run.events[j].stack.length >= depth) j++;
    if (j < run.events.length) { open.i = j; return pauseOf(STEP); }
    open.results.push(run.result);
    if (open.k + 1 >= open.runs.length) return ended(run.screen);
    open.k++;
    open.i = 0;
    return walk(true, breakpoints);
  }

  /** @param {any} session */
  async function started(session) {
    const entry = session.revision === record.revision ? record.manifest.files.find((/** @type {any} */ f) => f.digest === session.circuit && f.calls) : null;
    const id = record.artifacts.find((/** @type {any} */ a) => a.path === entry?.path)?.scenario;
    const sc = record.document.scenarios.find((/** @type {any} */ s) => s.id === id);
    const cases = new Map((sc?.fixtures ?? []).map((/** @type {any} */ f) => [f.case, f.expect]));
    if (!sc || !sources.get(id) || session.fixtures.some((/** @type {string} */ f) => !cases.has(f))) throw Error('INPUT_INVALID');
    // A fixture expects one of the document's outcomes; the circuit writes one outcome for each of them, in the same order.
    const declared = sc.outcomes ?? [], written = sources.get(id).outcomes ?? [];
    const expectedOf = (/** @type {string} */ expect) => { const i = declared.findIndex((/** @type {any} */ o) => o.id === expect); return i >= 0 && declared.length === written.length ? written[i].id : expect; };
    const runs = [];
    for (const fixture of session.fixtures) runs.push(await runOf(id, fixture, expectedOf(cases.get(fixture))));
    open = { revision: session.revision, circuit: session.circuit, fixtures: session.fixtures, runs, k: 0, i: 0, passed: [], results: [], left: null, ended: false };
    const reached = new Set(runs.flatMap(r => r.events.map((/** @type {any} */ e) => e.file)));
    if (runs[0].events.length && !session.breakpoints.some((/** @type {any} */ b) => reached.has(b.file))) return pauseOf(ENTRY);
    return walk(true, session.breakpoints);
  }

  return {
    /** @param {any} session debug-session.v1 */
    async send(session) {
      if (problems(SESSION, session).length) throw Error('INPUT_INVALID');
      if (session.command === START) return started(session);
      if (!open || open.ended || open.revision !== session.revision || open.circuit !== session.circuit || canonical(open.fixtures) !== canonical(session.fixtures)) throw Error('INPUT_INVALID');
      switch (session.command) {
        case STOP: return ended(open.runs[open.k].events[open.i]?.screen ?? null);
        case CONTINUE: return walk(false, session.breakpoints);
        case TO_CURSOR: if (!session.cursor) throw Error('INPUT_INVALID'); return walk(false, session.breakpoints, session.cursor);
        case OVER: case INTO: case OUT: return stepped(session.command, session.breakpoints);
      }
      throw Error('INPUT_INVALID');
    },
  };
}
