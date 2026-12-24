// @ts-check
/**
 * Circuit maintenance's js/paths.js, the fixture generator's rule, taken as sfx-platform's own at the revision the adoption commit names (the resolution
 * design's 1e3cfd13), with no departure from the design's copy.
 *
 * A fixture for every path a circuit takes to an outcome, by rule: the fixture generator's, the same for every circuit, with no model and no
 * sampling, so the same circuit and the same database always give the same fixtures.
 *
 * The inputs it tries are the coverage verifier's boundary values (js/coverage.js): each value a decision reads, at its contract's bounds
 * and either side of every number it is compared with. Two more come from what the caller knows: either side of every value a compared
 * answer can take (each seed row's, for a database the circuit reads), and for a given field, the values it can take (each key a seed
 * row holds, and the least key its pattern admits that none holds). Where the providers' answers are recorded rather than run, the
 * answer fields a decision reads are tried at their boundaries too, every other answer as recorded. Each input is run as the caller runs
 * it: for real against a fresh database, or through the kernel on the recorded answers.
 *
 * A run's path is what it decided: each step's condition held or not, the branch it took at each if, and the outcome it reached. For each
 * path the run kept is the one nearest the boundaries of the comparisons it decided: its slacks, how far each comparison stood from tipping
 * (0 on its boundary), are put in order and compared nearest first, then the next, the first tried on a tie. The fixture is that run's input and every provider answer it
 * recorded; the engineer names it. A run a contract caught, or that reached no outcome, is never a fixture: it is a failure to repair.
 *
 *   trialsOf(src, known)        [{ given, answers? }] the inputs to try, in the order they are tried
 *   recordedRunOf(src, trial)   { given, scope, answers, outcome }: a trial decided on its recorded answers, every step's value worked
 *                               out by SEJ's evaluator and each provider's answer as recorded (the scenario runner holds requests to
 *                               their contracts when the fixtures run)
 *   decisionsOf(src, scope)     { key, decisions: [{ pointer, took }], outcome, slack: [n] }: a run's path and its slacks in order, by its scope
 *   branchesOf(src)             every side of every decision and every outcome: what the kept fixtures must take between them
 *   fixturesOf(src, runs)       { fixtures: [{ path, given, answers, expect, slack, tried }], branches: { all, taken, untaken }, caught }
 *   leastOf(pattern, taken)     the least string a pattern admits that isn't taken, or null where the pattern is beyond the rule
 *
 * The research that asked for it, 2026-12-23: the nine fixtures of the shop and its page were typed by hand. "SEJ has no loops and integers
 * only, so the paths to each outcome are finite: enumerate them, solve each path's guards for an input, record the answers from a real run."
 */
import { preview } from './sej.js';

/** Every path an expression reads, in order. @param {any} x @returns {string[]} */
function readsOf(x) {
  const out = /** @type {string[]} */ ([]);
  JSON.stringify(x ?? null, (_, v) => { if (v && v.op === 'path' && typeof v.path === 'string' && !out.includes(v.path)) out.push(v.path); return v; });
  return out;
}
/** Every decision of a circuit, by its pointer: each step's condition, each if anywhere in a step, each outcome's condition. @param {any} src */
function conditionsOf(src) {
  const out = /** @type {{ pointer: string, when: any, kind: string }[]} */ ([]);
  /** @param {any} x @param {string} p */
  const walk = (x, p) => {
    if (!x || typeof x !== 'object') return;
    if (x.op === 'if') out.push({ pointer: p, when: x.when, kind: 'if' });
    for (const [k, v] of Object.entries(x)) if (v && typeof v === 'object') walk(v, `${p}/${k}`);
  };
  for (const st of src.steps ?? []) {
    if (st.when) out.push({ pointer: `/steps/${st.name}/when`, when: st.when, kind: 'when' });
    walk(st.expression, `/steps/${st.name}/expression`);
  }
  for (const o of src.outcomes ?? []) if (o.when && o.when !== true) out.push({ pointer: `/outcomes/${o.id}/when`, when: o.when, kind: 'outcome' });
  return out;
}
/** Every value an expression compares a path with: a literal, or a path whose values are known, on the other side. @param {any} x @param {string} path @param {Record<string, any[]>} near */
function comparedWith(x, path, near) {
  const out = /** @type {number[]} */ ([]);
  JSON.stringify(x ?? null, (_, v) => {
    if (v && v.left && v.right) for (const [a, b] of [[v.left, v.right], [v.right, v.left]]) {
      if (a?.op !== 'path' || a.path !== path) continue;
      const values = b?.op === 'literal' ? [b.value] : b?.op === 'path' ? near[b.path] ?? [] : [];
      for (const n of values) if (typeof n === 'number' && !out.includes(n)) out.push(n);
    }
    return v;
  });
  return out;
}
/** A path's contract: the bound port's answer field for a step's, the given's own schema for the input's. @param {any} src @param {string} path */
function schemaOf(src, path) {
  const [head, ...rest] = path.split('.');
  const step = (src.steps ?? []).find((/** @type {any} */ s) => s.name === head);
  let s = step ? (src.providers ?? []).find((/** @type {any} */ p) => p.id === step.provider)?.answer ?? null : (src.given ?? []).find((/** @type {any} */ g) => g.name === head)?.schema ?? null;
  for (const k of rest) s = s?.properties?.[k] ?? null;
  return s;
}
/** The values at a schema's boundaries, given the numbers it is compared with, or null where nothing bounds it. @param {any} schema @param {number[]} numbers */
function boundaryOf(schema, numbers) {
  if (!schema) return null;
  if ('const' in schema) return [schema.const];
  if (Array.isArray(schema.enum)) return [...schema.enum];
  const types = [schema.type].flat();
  if (types.includes('boolean')) return [false, true, ...(types.includes('null') ? [null] : [])];
  if (types.includes('integer') || types.includes('number')) {
    const step = types.includes('integer') ? 1 : 0.5;
    const lo = schema.minimum ?? (schema.exclusiveMinimum != null ? schema.exclusiveMinimum + step : null);
    const hi = schema.maximum ?? (schema.exclusiveMaximum != null ? schema.exclusiveMaximum - step : null);
    const tried = [...(lo != null ? [lo] : []), ...(hi != null ? [hi] : []), ...numbers.flatMap((n) => [n - step, n, n + step])];
    const kept = [...new Set(tried)].filter((v) => (lo == null || v >= lo) && (hi == null || v <= hi)).sort((a, b) => a - b);
    return kept.length ? [...kept, ...(types.includes('null') ? [null] : [])] : null;
  }
  return null;
}
/** Set a dotted path in a nested object. @param {Record<string, any>} into @param {string} path @param {any} value */
function put(into, path, value) {
  const parts = path.split('.');
  let at = into;
  for (const p of parts.slice(0, -1)) at = at[p] = { ...(at[p] ?? {}) };
  at[parts.at(-1) ?? path] = value;
}

/**
 * The inputs to try, in order: every combination of each varied value. A given field is varied when a decision reads it or the caller
 * knows its values; an answer field only where the answers are recorded (known.answers), at its boundaries where a decision reads it.
 * @param {any} src @param {{ given?: Record<string, any[]>, near?: Record<string, any[]>, base?: Record<string, any>, answers?: Record<string, any> }} known
 */
export function trialsOf(src, known = {}) {
  const near = known.near ?? {}, conditions = conditionsOf(src), steps = new Set((src.steps ?? []).map((/** @type {any} */ s) => s.name));
  const read = [...new Set(conditions.flatMap((c) => readsOf(c.when)))];
  const valuesOf = (/** @type {string} */ path) => boundaryOf(schemaOf(src, path), conditions.flatMap((c) => comparedWith(c.when, path, near)));
  /** @type {{ path: string, values: any[], answer: boolean }[]} */
  const axes = [];
  for (const g of src.given ?? []) {
    const extra = known.given?.[g.name] ?? [], own = read.includes(g.name) ? valuesOf(g.name) ?? [] : [];
    const values = [...new Set([...own, ...extra])];
    if (values.length) axes.push({ path: g.name, values, answer: false });
  }
  // An answer field a decision reads is tried as recorded first, then at its boundaries: a path that doesn't decide on it keeps it as recorded.
  if (known.answers) for (const path of read.filter((p) => steps.has(p.split('.')[0]) && p.includes('.'))) {
    const values = valuesOf(path), recorded = path.split('.').reduce((/** @type {any} */ v, k) => v?.[k], known.answers);
    if (values) axes.push({ path, values: [...new Set([...(recorded !== undefined ? [recorded] : []), ...values])], answer: true });
  }
  /** @type {{ given: Record<string, any>, answers?: Record<string, any> }[]} */
  let out = [{ given: { ...(known.base ?? {}) }, ...(known.answers ? { answers: structuredClone(known.answers) } : {}) }];
  for (const a of axes) out = out.flatMap((t) => a.values.map((v) => {
    const next = { given: { ...t.given }, ...(t.answers ? { answers: structuredClone(t.answers) } : {}) };
    if (a.answer) put(/** @type {any} */ (next.answers), a.path, v); else next.given[a.path] = v;
    return next;
  }));
  return out;
}

/** A trial decided on its recorded answers: each step's condition, each provider's answer as recorded, every other value by SEJ's evaluator. @param {any} src @param {{ given: Record<string, any>, answers?: Record<string, any> }} trial */
export function recordedRunOf(src, trial) {
  const scope = /** @type {Record<string, any>} */ ({ ...trial.given }), answers = /** @type {Record<string, any>} */ ({});
  for (const st of src.steps ?? []) {
    if (st.when && !holds(st.when, scope)) { scope[st.name] = null; continue; }
    if (st.provider) { scope[st.name] = trial.answers?.[st.name] ?? null; answers[st.name] = scope[st.name]; continue; }
    const v = preview(st.expression, { input: scope });
    scope[st.name] = 'value' in v ? v.value : null;
  }
  return { given: trial.given, scope, answers, outcome: decisionsOf(src, scope).outcome };
}
/** The truth of a condition in a scope. @param {any} when @param {Record<string, any>} scope */
const holds = (when, scope) => when === true || preview(when, { input: scope }).value === true;
/** How far a comparison stood from tipping: 0 on its boundary; null for one no number decides. @param {any} x @param {Record<string, any>} scope */
function slackOfComparison(x, scope) {
  const a = preview(x.left, { input: scope }).value, b = preview(x.right, { input: scope }).value;
  if (typeof a !== 'number' || typeof b !== 'number') return null;
  if (x.op === 'greater-than') return a > b ? a - b - 1 : b - a;
  if (x.op === 'equals') return a === b ? 0 : Math.abs(a - b) - 1;
  return null;
}
/** Every comparison inside a condition. @param {any} when @returns {any[]} */
function comparisonsOf(when) {
  const out = /** @type {any[]} */ ([]);
  JSON.stringify(when ?? null, (_, v) => { if (v && (v.op === 'greater-than' || v.op === 'equals')) out.push(v); return v; });
  return out;
}

/** A run's path, by its scope (its input and every step's value): each decision it reached and the side it took, and its outcome. @param {any} src @param {Record<string, any>} scope */
export function decisionsOf(src, scope) {
  const decisions = /** @type {{ pointer: string, took: string }[]} */ ([]), slacks = /** @type {number[]} */ ([]), seen = new Set();
  const decide = (/** @type {string} */ pointer, /** @type {any} */ when, /** @type {string} */ yes, /** @type {string} */ no) => {
    const v = holds(when, scope);
    decisions.push({ pointer, took: v ? yes : no });
    // A comparison made twice in one run stands as far from tipping both times: it is counted once.
    for (const c of comparisonsOf(when)) { const s = slackOfComparison(c, scope), k = JSON.stringify(c); if (s != null && !seen.has(k)) { seen.add(k); slacks.push(s); } }
    return v;
  };
  /** @param {any} x @param {string} p */
  const walk = (x, p) => {
    if (!x || typeof x !== 'object') return;
    if (x.op === 'if') { walk(x.when, `${p}/when`); return walk(decide(p, x.when, 'then', 'else') ? x.then : x.else, `${p}/${holds(x.when, scope) ? 'then' : 'else'}`); }
    for (const [k, v] of Object.entries(x)) if (v && typeof v === 'object') walk(v, `${p}/${k}`);
  };
  for (const st of src.steps ?? []) {
    if (st.when && !decide(`/steps/${st.name}/when`, st.when, 'run', 'skip')) continue;
    walk(st.expression, `/steps/${st.name}/expression`);
  }
  let outcome = null;
  for (const o of src.outcomes ?? []) {
    if (o.when === true || decide(`/outcomes/${o.id}/when`, o.when, 'reached', 'passed')) { outcome = o.id; break; }
  }
  return { key: JSON.stringify([decisions.map((d) => `${d.pointer}:${d.took}`), outcome]), decisions, outcome, slack: slacks.sort((a, b) => a - b) };
}

/** Whether one run's slacks, in order, stand nearer the boundaries than another's: nearest first, then the next. @param {number[]} a @param {number[]} b */
function nearer(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if ((a[i] ?? Infinity) !== (b[i] ?? Infinity)) return (a[i] ?? Infinity) < (b[i] ?? Infinity);
  return false;
}
/** Every side of every decision and every outcome. @param {any} src */
export function branchesOf(src) {
  return conditionsOf(src).flatMap((c) => (c.kind === 'if' ? [`${c.pointer}:then`, `${c.pointer}:else`] : c.kind === 'when' ? [`${c.pointer}:run`, `${c.pointer}:skip`] : [`${c.pointer}:reached`]));
}

/**
 * A fixture for every path the runs took, each from the run nearest its boundaries: its input and every answer its providers gave. A run is
 * { given, scope, answers, outcome, caught? }, its scope its input and each step's value, its answers each provider step's answer.
 * @param {any} src @param {{ given: any, scope: Record<string, any>, answers: Record<string, any>, outcome: string | null, caught?: any }[]} runs
 */
export function fixturesOf(src, runs) {
  /** @type {Map<string, any>} */
  const kept = new Map();
  let caught = 0;
  runs.forEach((r, tried) => {
    if (r.caught || !r.outcome) { caught++; return; }
    const d = decisionsOf(src, r.scope), best = kept.get(d.key);
    if (!best || nearer(d.slack, best.slack)) kept.set(d.key, { path: d.decisions, given: r.given, answers: r.answers, expect: { outcome: d.outcome }, slack: d.slack, tried });
  });
  const order = (src.outcomes ?? []).map((/** @type {any} */ o) => o.id);
  const fixtures = [...kept.values()].sort((a, b) => order.indexOf(a.expect.outcome) - order.indexOf(b.expect.outcome) || a.tried - b.tried);
  const all = branchesOf(src), taken = new Set(fixtures.flatMap((f) => f.path.map((/** @type {any} */ x) => `${x.pointer}:${x.took}`)));
  return { fixtures, branches: { all: all.length, taken: all.filter((b) => taken.has(b)).length, untaken: all.filter((b) => !taken.has(b)) }, caught };
}

/**
 * The least string a pattern admits that isn't taken: each place of the pattern its least character first, counted on like an odometer.
 * The rule reads literals, escapes, classes with ranges and counted repeats ({n}, {n,m}, ?, *, +, each at its least), anchored; a group or
 * an alternative is beyond it (null). @param {string} pattern @param {string[]} taken
 */
export function leastOf(pattern, taken = []) {
  const src = String(pattern).replace(/^\^/, '').replace(/\$$/, ''), places = /** @type {string[][]} */ ([]);
  let i = 0;
  while (i < src.length) {
    let chars;
    const c = src[i];
    if (c === '(' || c === '|' || c === ')') return null;
    if (c === '[') {
      const end = src.indexOf(']', i);
      if (end < 0 || src[i + 1] === '^') return null;
      const body = src.slice(i + 1, end);
      chars = [];
      for (let j = 0; j < body.length; j++) {
        if (body[j + 1] === '-' && j + 2 < body.length) { for (let k = body.charCodeAt(j); k <= body.charCodeAt(j + 2); k++) chars.push(String.fromCharCode(k)); j += 2; } else chars.push(body[j]);
      }
      i = end + 1;
    } else if (c === '\\') { const e = src[i + 1]; chars = e === 'd' ? [...'0123456789'] : [e]; i += 2; }
    else if (c === '.') { chars = ['a']; i++; }
    else { chars = [c]; i++; }
    let count = 1;
    const q = /^\{(\d+)(?:,\d*)?\}|^[?*+]/.exec(src.slice(i));
    if (q) { count = q[1] != null ? Number(q[1]) : q[0] === '+' ? 1 : 0; i += q[0].length; }
    for (let n = 0; n < count; n++) places.push([...new Set(chars)].sort());
  }
  const at = places.map(() => 0);
  for (let tries = 0; tries < 100000; tries++) {
    const s = places.map((p, n) => p[at[n]]).join('');
    if (!taken.includes(s)) return s;
    let n = places.length - 1;
    while (n >= 0 && ++at[n] === places[n].length) { at[n] = 0; n--; }
    if (n < 0) return null;
  }
  return null;
}
