// @ts-check
/**
 * Ties, read off a run: the one way a verification board (js/board.js) reads its ties, a converted file's or a loaded document's as the view
 * draws it (js/frontend.js). A tie is two SEJ expressions, expected and observed, read by the kernels'
 * evaluator in the run's scope: the records the board keeps, the given, each step's value by its name, each call's provider, request and
 * resolution under calls, each provider's calls under hosts (how many, the contract findings its requests and its answers met, the kernel its
 * profile designates and the kernel that resolved it, call by call), the outcome the run reached and the one its fixture declares (expect).
 * The step a tie waits for is the last step it reads or its ends stand on, worked out, never typed; a tie whose step the run never reached,
 * or whose condition (when) fails on it, is off that run. A tie that reads only records stands before any run (still), and waits while a
 * record it reads isn't there yet.
 *
 *   runScopeOf(src, run, records, o) · tiesOfRun(src, run, ties, records, o) · stillOf(ties, records, o) · ruled(rules, src, o) · hostsOf(src)
 */
import { preview } from '../../sej/js/sej.js';
import { canonical } from '../../sej/js/declaration.js';
import { readsOf } from '../../sej/js/from-sej.js';

/** The names a run's scope keeps for itself. A converted file may give its own inputs and steps any name, so the board's names always win. */
const OWN = new Set(['calls', 'hosts', 'expect', 'outcome']);

/** The providers a source calls, in the order it first calls them. @param {any} src @returns {string[]} */
export const hostsOf = (src) => [...new Set((src.steps ?? []).filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => s.provider))];

/**
 * The scope a tie reads on a run. @param {any} src @param {any} run @param {Record<string, any>} [records]
 * @param {{ designated?: (p: string) => string | null }} [o] the kernel each provider's profile designates
 */
export function runScopeOf(src, run, records = {}, o = {}) {
  const ran = run.steps.filter((/** @type {any} */ x) => !x.skipped), called = ran.filter((/** @type {any} */ x) => x.kind === 'call');
  const calls = Object.fromEntries(called.map((/** @type {any} */ x) => [x.name, { provider: x.provider, request: x.calls?.[0]?.request ?? null, resolution: x.resolution ?? null }]));
  /** @type {Record<string, any>} */
  const hosts = {};
  for (const x of called) {
    const h = (hosts[x.provider] ??= { calls: 0, requests: 0, answers: 0, designated: [], resolved: [] });
    for (const c of x.calls ?? []) { h.calls++; h.requests += c.holds?.length ?? 0; h.answers += c.answerHolds?.length ?? 0; h.designated.push(o.designated?.(x.provider) ?? null); h.resolved.push(x.resolution?.kernel ?? null); }
  }
  return { ...run.given, ...Object.fromEntries(ran.map((/** @type {any} */ x) => [x.name, x.kind === 'call' ? x.calls?.[0]?.answer ?? null : x.value ?? x.result ?? x.run?.result ?? null])), ...records, calls, hosts, outcome: run.outcome ?? null, expect: run.expect?.outcome ?? null };
}

/** @param {any} x @param {Record<string, any>} input @param {string} what */
function read(x, input, what) {
  const r = preview(x, { input });
  if ('refused' in r) throw new Error(`${what} refuses: ${r.refused}`);
  return r.value ?? null;
}
/** Where a tie's ends stand on a run: the outcome it reached, else the circuit's end. @param {any} run @param {string[]} at */
const endsOn = (run, at) => at.map((x) => (x === 'outcome' ? (run?.outcome ? `variant:${run.outcome}` : 'then') : x));

/**
 * Each tie on one run, by its id: the step it waits for, its ends on this run, whether it is reached and, when it is, its two values and whether
 * they are the same. @param {any} src @param {any} run @param {any[]} ties @param {Record<string, any>} [records]
 * @param {{ designated?: (p: string) => string | null, board?: string }} [o]
 */
export function tiesOfRun(src, run, ties, records = {}, o = {}) {
  const names = (src.steps ?? []).map((/** @type {any} */ x) => x.name), hosts = hostsOf(src), own = (/** @type {string} */ n) => OWN.has(n) || n in records;
  // A provider's calls are its last call this run made; a call's request and resolution (calls.<step>) are that step's.
  const lastCall = (/** @type {string} */ p) => Math.max(-1, ...run.steps.map((/** @type {any} */ s, /** @type {number} */ i) => (s.provider === p && !s.skipped ? i : -1)));
  const reads = new Set([...names.filter((n) => !own(n)), ...names.map((n) => `calls.${n}`), ...hosts.map((p) => `hosts.${p}`)]);
  // The step a name is read at: a step's own, a call's step, a provider's last call this run (none when the run never called it), the end.
  const stepOf = (/** @type {string} */ n) => (n.startsWith('calls.') ? names.indexOf(n.slice(6)) : n.startsWith('hosts.') ? lastCall(n.slice(6)) : n === 'outcome' ? names.length - 1 : own(n) ? -1 : names.indexOf(n));
  const endOf = (/** @type {string} */ x) => (x === 'outcome' ? names.length - 1 : x.startsWith('operation:') ? names.indexOf(x.slice(10)) : -1);
  const scope = runScopeOf(src, run, records, o), what = (/** @type {string} */ id, /** @type {string} */ part) => `${o.board ?? src.id}: the tie ${id}'s ${part} on "${run.label}"`;
  return Object.fromEntries(ties.map((/** @type {any} */ t) => {
    const xs = [t.expected, t.observed, ...(t.when ? [t.when] : []), ...Object.values(t.vars ?? {})];
    const read$ = xs.flatMap((x) => readsOf(x, new Set(), reads)), named = read$.filter((n) => !(n in records));
    // A record it reads that isn't there yet leaves it waiting on every run: nothing against nothing is never a hold.
    const absent = read$.some((n) => n in records && records[n] == null);
    const uncalled = named.some((n) => n.startsWith('hosts.') && lastCall(n.slice(6)) < 0);
    const needs = [...named.map(stepOf), ...t.at.map(endOf)].filter((i) => i >= 0), step = Math.max(-1, ...needs);
    const at = endsOn(run, t.at);
    // Reached once every step it needs has run, and on a run it is about: a step the run skipped or never came to, a provider it never
    // called, or a record not kept yet leaves it off that run.
    const reached = !uncalled && !absent && needs.every((i) => !!run.steps[i] && !run.steps[i].skipped) && (!t.when || read(t.when, scope, what(t.id, 'when')) === true);
    if (!reached) return [t.id, { step, at, reached }];
    const expected = read(t.expected, scope, what(t.id, 'expected')), observed = read(t.observed, scope, what(t.id, 'observed'));
    return [t.id, { step, at, reached, expected, observed, same: canonical(expected) === canonical(observed), vars: Object.fromEntries(Object.entries(t.vars ?? {}).map(([k, x]) => [k, read(x, scope, what(t.id, k))])) }];
  }));
}

/** Whether a tie reads only the records: it stands before any run, and whatever runs. @param {any} t @param {Record<string, any>} records */
export const recordsOnly = (t, records) => !t.when && !t.at.includes('outcome') && [t.expected, t.observed, ...Object.values(t.vars ?? {})].flatMap((x) => readsOf(x)).every((n) => n in records);

/**
 * The ties that read only records, as the records give them: each waits while a record it reads isn't there yet.
 * @param {any[]} ties @param {Record<string, any>} records @param {{ board?: string }} [o]
 */
export function stillOf(ties, records, o = {}) {
  return Object.fromEntries(ties.filter((t) => recordsOnly(t, records)).map((/** @type {any} */ t) => {
    const xs = [t.expected, t.observed, ...Object.values(t.vars ?? {})];
    if (xs.flatMap((x) => readsOf(x)).some((n) => records[n] == null)) return [t.id, { step: -1, at: t.at, reached: false }];
    const what = (/** @type {string} */ part) => `${o.board ?? ''}: the tie ${t.id}'s ${part} on its records`;
    const expected = read(t.expected, records, what('expected')), observed = read(t.observed, records, what('observed'));
    return [t.id, { step: -1, at: t.at, reached: true, expected, observed, same: canonical(expected) === canonical(observed), vars: Object.fromEntries(Object.entries(t.vars ?? {}).map(([k, x]) => [k, read(x, records, what(k))])) }];
  }));
}

/** A value with each {name} in its strings filled. @param {any} v @param {Record<string, string | number>} vars @returns {any} */
const filled = (v, vars) => (typeof v === 'string' ? v.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : Array.isArray(v) ? v.map((x) => filled(x, vars)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, filled(x, vars)])) : v);

/**
 * A source's ties, written by rule from the tie rules (frontend/data/ties.json): a rule stands once, once for each provider the source calls (each:
 * provider, {provider} and {kernel} its own), or once for each example the records hold (each: example, {i} its index, {n} its number and
 * {label} its label), or once for each property a project declares (each: property, as o.properties gives them); a rule that needs a record
 * stands only where the records hold it. Its words are the rule's, filled with what it stands for (say), and with what every rule may name
 * (o.vars). @param {any[]} rules @param {any} src
 * @param {{ kernelOf: (p: string) => string, examples?: string[], properties?: { key: string }[], vars?: Record<string, string>, records: Record<string, any> }} o
 */
export function ruled(rules, src, o) {
  return rules.flatMap((/** @type {any} */ r) => {
    if (r.needs && o.records[r.needs] == null) return [];
    const { each, needs, ...rule } = r;
    const vars = each === 'provider' ? hostsOf(src).map((p) => ({ provider: p, kernel: o.kernelOf(p), key: p })) : each === 'example' ? (o.examples ?? []).map((label, i) => ({ i, n: i + 1, label, key: String(i + 1) })) : each === 'property' ? o.properties ?? [] : [{ key: '' }];
    return vars.map(({ key, ...v }) => ({ ...filled(rule, { ...(o.vars ?? {}), ...v }), id: key ? `${r.id}-${key}` : r.id, word: r.id, say: v }));
  });
}
