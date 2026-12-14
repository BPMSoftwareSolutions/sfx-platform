// @ts-check
/**
 * A fixture made from a run, with nothing invented. A run's records (cell-execution-testimony.v1) hold, at each step, the value it was given
 * and the value it left, each in its declared contract. Given the circuit's published steps (published.js), that is the whole fixture:
 *
 *   given     the value the scenario's first step was given;
 *   answers   each call's answer, read back off the value it left, through its binding: at its result where it names what it calls or puts
 *             its answer at a path, else the whole value; a for-each, one answer for each item; a scenario a step runs, or the circuit goes on
 *             to, its own calls' answers under that name;
 *   expect    the end the scenario's own record names, and the value its last step left.
 *
 * Run through the declared steps, it holds only where the declaration does what the kernel did: a real comparison, never an echo. A run that
 * ended in a refusal or an empty answer proves nothing, so none is made from it.
 *
 *   fixtureFromRun(source, world, events, run)   → { fixture, steps, calls } or { why, at? }
 */
import { valueAt } from './sej.js';
import { stepsOf } from './published.js';
import { unsuccessful } from './fixture-drafts.js';

const TESTIMONY = 'cell-execution-testimony.v1';
const object = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v);
/** A path as a binding writes it: dotted, or a pointer. @param {any} v @param {string} path */
const at = (v, path) => valueAt(v, path.replace(/^\//, '').replace(/\//g, '.'));

/** A call's answer, read back off the value it left. @param {any} step @param {any} left */
function answerOf(step, left) {
  const b = step.bound, one = (/** @type {any} */ v) => (b.names ? at(v, b.result ?? 'result') : b.result ? at(v, b.result) : v);
  return b.each ? (Array.isArray(left) ? left.map(one) : undefined) : one(left);
}

/**
 * @param {any} source the circuit's published steps (published.js publishedSource) @param {Record<string, any>} world the scenarios it runs
 * @param {any[]} events the run's events @param {string} run its id
 * @returns {{ fixture: any, steps: number, calls: number } | { why: 'unrecorded' | 'valueless' | 'unsuccessful' | 'incomplete', at?: string, held?: number, of?: string }}
 *   unrecorded: none of its records are this circuit's steps (held: how many step records it has, of: the first of them);
 *   valueless: its records name each step's contract but not the value
 */
export function fixtureFromRun(source, world, events, run) {
  const cells = new Map();
  for (const e of events) {
    const t = e?.payload;
    if (t?.testimonyType !== TESTIMONY || t.cellAltitude !== 'mechanic' && t.cellAltitude !== 'scenario') continue;
    if (!cells.has(t.cellId)) cells.set(t.cellId, t);
  }
  /** The record of one step of one scenario. @param {string} scenario @param {string} name */
  const record = (scenario, name) => cells.get(`cell:mechanic:${scenario}.${name}`);
  const first = source.steps[0] && record(source.id, source.steps[0].name), steps_ = [...cells.keys()].filter((k) => /^cell:mechanic:[^:]+$/.test(k));
  if (!first) return { why: 'unrecorded', at: source.steps[0]?.name, held: steps_.length, of: steps_[0] ?? '' };
  if (!first.inputShape || !('payload' in first.inputShape)) return { why: 'valueless', at: source.steps[0].name };
  /** @type {Record<string, any>} */
  const answers = {};
  let steps = 0, calls = 0, last = /** @type {any} */ (undefined), end = /** @type {string | null} */ (null);
  /** Every step of a scenario, its calls answered under the names its run gives them. @param {any} src @param {Record<string, any>} into */
  const walk = (src, into) => {
    for (const step of src.steps) {
      const r = record(src.id, step.name);
      if (step.runs && world[step.runs]) { const inner = {}; if (walk(world[step.runs], inner) === false) return false; into[step.name] = { answers: inner }; continue; }
      // A step the run passed by (its condition false) has no record and needs no answer.
      if (!r) { if (step.bound?.when) continue; return false; }
      steps += 1;
      if (!r.outcomeShape || !('payload' in r.outcomeShape)) return false;
      last = r.outcomeShape.payload;
      if (step.bound) { into[step.name] = answerOf(step, last); calls += 1; }
    }
    end = cells.get(`cell:scenario:${src.id}`)?.outcomeVariant ?? end;
    for (const t of src.goesOn ?? []) {
      if (!world[t.scenario] || !record(t.scenario, world[t.scenario].steps[0]?.name)) continue;
      const inner = {};
      if (walk(world[t.scenario], inner) === false) return false;
      into[t.scenario] = { answers: inner };
    }
    return true;
  };
  if (walk(source, answers) === false) return { why: 'incomplete' };
  if (unsuccessful(last)) return { why: 'unsuccessful' };
  const outcome = source.outcomes.find((/** @type {any} */ o) => o.id === end)?.id ?? (source.outcomes.length === 1 ? source.outcomes[0].id : end);
  return { fixture: { label: run, given: first.inputShape.payload, answers, expect: { outcome, response: last }, fromRun: run }, steps, calls };
}

/** Every call of a circuit that a fixture answers, for saying how many there are. @param {any} source @param {Record<string, any>} world */
export const callsIn = (source, world) => stepsOf(source, world).filter(({ step }) => step.bound).length;

export { answerOf, object };
