// @ts-check
/**
 * A project's run, step by step: every step of every circuit it ran, in order, and what its page is at each. Pure over a run (js/project.js
 * runApp), which keeps what each step answered; nothing is run again and nothing here is timed or drawn.
 *
 * The page at a step is the page the act ends on, each part as far as the steps run by then have worked it out: a part some step's answer
 * already holds is drawn; one still to come is as the page had it before, or, where it had nothing, marked as still to come (is-pending).
 * When the host is handed the view, the whole page stands.
 *
 *   framesOf(app) → Frame[]        each step that ran: { act, source, step, name, draws, value }, value being what it answered
 *   segmentsOf(frames) → [...]     the circuits in the order they ran: { source, act, from, count }
 *   pageAt(app, frames, at) → { tree, fresh }   the page at a step, and the parts new when the host is handed it
 *   partsOf(value) → number        how many parts of a page a value holds
 */
import { canonical } from '../../sej/js/declaration.js';
import { drawnAnew } from '../../kernel/js/embodied.js';

/** @typedef {{ act: number, source: string, step: number, name: string, draws: boolean, value: any }} Frame */

/** The step of a drawing's run that hands its host the view, or -1. @param {any} run */
const handsOver = (run) => (run?.steps ?? []).findIndex((/** @type {any} */ s) => s.calls?.[0]?.request?.view);
/** The page an act drew, or null where it drew none. @param {any} act */
const drawnBy = (act) => { const i = handsOver(act?.view?.run); return i < 0 ? null : act.view.run.steps[i].calls[0].request.view; };
/** Every part of a page a value holds, all the way down. @param {any} v @param {(n: any) => void} each */
function eachPart(v, each) {
  if (!v || typeof v !== 'object') return;
  if (Array.isArray(v)) return v.forEach((x) => eachPart(x, each));
  if (typeof v.tag === 'string' && ('children' in v || 'text' in v || 'attrs' in v)) each(v);
  Object.values(v).forEach((x) => eachPart(x, each));
}
/** @param {any} value */
export const partsOf = (value) => { let n = 0; eachPart(value, () => { n++; }); return n; };

/** @type {WeakMap<any, Frame[]>} */
const framed = new WeakMap();
/** @param {any} app @returns {Frame[]} */
export function framesOf(app) {
  if (!app) return [];
  let out = framed.get(app);
  if (!out) {
    out = app.acts.flatMap((/** @type {any} */ a, /** @type {number} */ act) => [[a.source, a.run, false], [a.view?.source, a.view?.run, true]].flatMap(([source, run, draws]) =>
      (run?.steps ?? []).flatMap((/** @type {any} */ s, /** @type {number} */ step) => (s.skipped ? [] : [{ act, source, step, name: s.name, draws, value: 'value' in s ? s.value : s.calls?.[0]?.request?.view ? null : s.calls?.[0]?.answer ?? null }]))));
    framed.set(app, /** @type {Frame[]} */ (out));
  }
  return /** @type {Frame[]} */ (out);
}
/** @param {Frame[]} frames */
export function segmentsOf(frames) {
  /** @type {{ source: string, act: number, from: number, count: number }[]} */ const out = [];
  frames.forEach((f, i) => { const was = out.at(-1); if (was && was.source === f.source && was.act === f.act) was.count++; else out.push({ source: f.source, act: f.act, from: i, count: 1 }); });
  return out;
}

/** A part that stands for itself, whatever is in it: what a person reads, presses or fills. @param {any} n */
const whole = (n) => /^(button|select|input|textarea)$/.test(n.tag) || !(n.children ?? []).some((/** @type {any} */ c) => typeof c === 'object');
/** The page to come, each part as far as it is worked out. @param {any[]} next @param {any[]} was @param {Set<string>} ready @returns {any[]} */
const soFar = (next, was, ready) => next.map((n, i) => {
  if (typeof n === 'string') return n;
  const said = canonical(n), before = typeof was?.[i] === 'object' && was[i].tag === n.tag ? was[i] : null;
  if (ready.has(said) || (before && canonical(before) === said)) return n;
  if (!whole(n)) return { ...n, children: soFar(n.children ?? [], before?.children ?? [], ready) };
  return before ?? { ...n, attrs: { ...(n.attrs ?? {}), class: [n.attrs?.class, 'is-pending'].filter(Boolean).join(' ') } };
});
/** @param {any} app @param {Frame[]} frames @param {number} at */
export function pageAt(app, frames, at) {
  const f = frames[at], act = app.acts[f.act], next = drawnBy(act), was = app.acts.slice(0, f.act).map(drawnBy).findLast(Boolean) ?? [];
  if (!next) return { tree: was, fresh: new Set() };
  // Its event's circuit runs before any of it is drawn again: the page stands as it was.
  if (!f.draws) return { tree: was.length ? was : soFar(next, [], new Set()), fresh: new Set() };
  const over = handsOver(act.view.run);
  if (f.step >= over) { const anew = was.length ? drawnAnew(was, next) : { added: [], changed: [] }; return { tree: next, fresh: new Set([...anew.added, ...anew.changed.map((x) => x.node)]) }; }
  const ready = new Set();
  for (const s of act.view.run.steps.slice(0, f.step + 1)) eachPart(s.value, (n) => ready.add(canonical(n)));
  return { tree: soFar(next, was, ready), fresh: new Set() };
}
