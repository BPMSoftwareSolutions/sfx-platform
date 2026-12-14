// @ts-check
/**
 * A fixture worked out from a published circuit's own structure, with no free-form model. The steps say what each one reads of the value it is
 * given, and what it compares that with; the bindings say where each call's answer goes. So each call's answer is the object holding what
 * later steps read of it, each field one of the values they compare it with, and the input is a published case's, or one its schema accepts.
 * Every choice of those values is run here, on the steps, until one reaches a declared success. Only a choice the structure leaves open is
 * asked, as a typed question to TypeSafe System One: which capability a step that names one calls, from the names its own statement gives.
 *
 *   needsOf(source)                       what each call's answer, and the input, must hold, and the values each field is compared with
 *   fromStructure(view, context, o)       → { drafts: [{ fixture, end, tried }], open: [{ step, names, options }] } or { why }
 *   o: { input?, targets?: { [step]: id } }   a chosen input; each named call's capability, where System One chose it
 */
import { fixtureRunOf } from './from-sej.js';
import { unsuccessful } from './fixture-drafts.js';
import { canonical } from './declaration.js';

const object = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v);
const tidy = (/** @type {string} */ p) => String(p ?? '').replace(/^\//, '').replace(/\//g, '.');

/**
 * Every value path an expression reads (scope input, or none named), and the literal each is compared with, by kind: a value, or a type.
 * @param {any} x @param {Map<string, Set<any>>} out
 */
function readsIn(x, out) {
  if (!x || typeof x !== 'object') return;
  if (Array.isArray(x)) { for (const y of x) readsIn(y, out); return; }
  const isPath = (/** @type {any} */ y) => y?.op === 'path' && (!y.from || y.from === 'input');
  if (isPath(x)) { if (!out.has(tidy(x.path))) out.set(tidy(x.path), new Set()); return; }
  if ((x.op === 'equals' || x.op === 'structural-equals') && x.left && x.right) {
    for (const [a, b] of [[x.left, x.right], [x.right, x.left]]) {
      if (isPath(a) && b?.op === 'literal') { const p = tidy(a.path); if (!out.has(p)) out.set(p, new Set()); /** @type {Set<any>} */ (out.get(p)).add(canonical(b.value)); }
      // type(value: path) = "object": the field is an object, an array, a string…
      if (a?.op === 'type' && isPath(a.value) && b?.op === 'literal' && typeof b.value === 'string') { const p = tidy(a.value.path); if (!out.has(p)) out.set(p, new Set()); /** @type {Set<any>} */ (out.get(p)).add(`type:${b.value}`); }
    }
  }
  if (x.op === 'includes' && isPath(x.value)) {
    const list = x.in?.op === 'literal' && Array.isArray(x.in.value) ? x.in.value : x.in?.op === 'array' ? x.in.items.filter((/** @type {any} */ i) => i?.op === 'literal' || typeof i !== 'object').map((/** @type {any} */ i) => (i?.op === 'literal' ? i.value : i)) : [];
    const p = tidy(x.value.path);
    if (!out.has(p)) out.set(p, new Set());
    for (const v of list) /** @type {Set<any>} */ (out.get(p)).add(canonical(v));
  }
  for (const v of Object.values(x)) readsIn(v, out);
}

/**
 * What each call's answer, and the input, must hold: each field later steps read of it, with the values they compare it with. A field read
 * of a value an expression made is the expression's own reading, already counted where it reads.
 * passes: the call whose whole answer is the circuit's answer, where its last step returns it as it is.
 * @param {any} source @returns {{ input: Map<string, Set<any>>, calls: Map<string, Map<string, Set<any>>>, names: Map<string, { caller: string, at: string, space?: string, scenario?: string }>, last: string, passes: string }}
 */
export function needsOf(source) {
  const input = new Map(), calls = new Map(), names = new Map();
  /** who left the value each step reads: the input, a call whose answer it is, a call's envelope, or an expression */
  let holder = /** @type {any} */ ({ kind: 'given' }), overlays = /** @type {{ path: string, step: string }[]} */ ([]);
  const need = (/** @type {string} */ step, /** @type {string} */ path, /** @type {Set<any>} */ values) => {
    if (!calls.has(step)) calls.set(step, new Map());
    const m = /** @type {Map<string, Set<any>>} */ (calls.get(step));
    if (!m.has(path)) m.set(path, new Set());
    for (const v of values) /** @type {Set<any>} */ (m.get(path)).add(v);
  };
  let passes = '';
  const owe = (/** @type {string} */ path, /** @type {Set<any>} */ values) => {
    const over = overlays.filter((o) => path === o.path || path.startsWith(o.path + '.')).at(-1);
    if (over) return need(over.step, path.slice(over.path.length + 1), values);
    if (holder.kind === 'given') { if (!input.has(path)) input.set(path, new Set()); for (const v of values) input.get(path).add(v); return; }
    if (holder.kind === 'call') return need(holder.step, path, values);
    if (holder.kind === 'named' && (path === holder.result || path.startsWith(holder.result + '.'))) return need(holder.step, path.slice(holder.result.length + 1), values);
    if (holder.kind === 'named' && !path) return need(holder.step, '', values);
  };
  for (const step of source.steps) {
    const b = step.bound, reads = new Map();
    if (step.expression) readsIn(step.expression, reads);
    if (b) for (const p of [b.names, b.space, b.scenario, b.request, b.each, b.when?.path].filter(Boolean)) if (!reads.has(tidy(p))) reads.set(tidy(p), new Set());
    if (b?.when) /** @type {Set<any>} */ (reads.get(tidy(b.when.path))).add(canonical(b.when.equals));
    for (const [p, v] of reads) owe(p, v);
    // The last step returning a call's whole answer as it is: that answer is the circuit's.
    if (step === source.steps.at(-1) && step.expression && (holder.kind === 'call' || holder.kind === 'named') && [...reads.keys()].some((p) => !p || p === holder.result)) passes = holder.step;
    // A call that names what it calls is told it by the value before it: who left that value must name it.
    if (b?.names) names.set(step.name, { caller: holder.kind === 'call' ? holder.step : '', at: tidy(b.names), ...(b.space ? { space: tidy(b.space) } : {}), ...(b.scenario ? { scenario: tidy(b.scenario) } : {}) });
    if (step.expression || step.runs) { holder = { kind: 'expr', step: step.name }; overlays = []; }
    else if (b?.names) { holder = { kind: 'named', step: step.name, result: tidy(b.result ?? 'result') }; overlays = []; }
    else if (b?.result) overlays.push({ path: tidy(b.result), step: step.name });
    else if (b && !b.when) { holder = { kind: 'call', step: step.name }; overlays = []; }
  }
  return { input, calls, names, last: holder.kind === 'call' ? holder.step : holder.kind === 'named' ? holder.step : '', passes };
}

/** A value at a path, made where it is not. @param {any} root @param {string} path @param {any} value */
function put(root, path, value) {
  if (!path) return value;
  const keys = path.split('.'), out = object(root) ? structuredClone(root) : {};
  let at = out;
  for (const k of keys.slice(0, -1)) { if (!object(at[k])) at[k] = {}; at = at[k]; }
  at[keys[keys.length - 1]] = value;
  return out;
}
/** A field's value as its candidates make it: a value compared with, else one of the type compared with, else its name. @param {any} c @param {string} path */
function valueOf(c, path) {
  if (c === undefined) return path.split('.').at(-1) ?? path;
  if (typeof c === 'string' && c.startsWith('type:')) return ({ object: {}, array: [], string: path.split('.').at(-1), number: 1, boolean: true, null: null })[c.slice(5)] ?? null;
  return JSON.parse(c);
}

/** A value its schema accepts, the smallest: each required field, a const or the first of an enum, a string of its least length. @param {any} s @returns {any} */
export function sampleOf(s) {
  if (!s || typeof s !== 'object') return {};
  if ('const' in s) return s.const;
  if (Array.isArray(s.enum)) return s.enum[0];
  const type = Array.isArray(s.type) ? s.type[0] : s.type;
  if (type === 'object' || s.properties) {
    const out = /** @type {Record<string, any>} */ ({});
    for (const k of s.required ?? []) out[k] = sampleOf(s.properties?.[k] ?? {});
    for (let i = Object.keys(out).length; i < (s.minProperties ?? 0); i++) out[`field${i + 1}`] = sampleOf(s.additionalProperties && typeof s.additionalProperties === 'object' ? s.additionalProperties : { type: 'string' });
    return out;
  }
  if (type === 'array') return Array.from({ length: s.minItems ?? 0 }, () => sampleOf(s.items ?? {}));
  if (type === 'string') return 'x'.repeat(Math.max(1, s.minLength ?? 1));
  if (type === 'integer' || type === 'number') return s.minimum ?? 1;
  if (type === 'boolean') return true;
  return null;
}

/**
 * @param {any} view the board's view: its published source, its world, its kernels @param {any} context its cases and contracts
 * @param {{ input?: { given: any, from: string }, targets?: Record<string, string>, most?: number }} [o]
 */
export function fromStructure(view, context, o = {}) {
  const { source, world = {}, kernel, kernels } = view, most = o.most ?? 256, output = context.output ?? view.doc?.then?.contract ?? null;
  // Each scenario's own reading: the circuit's, and each one it runs or goes on to.
  const scopes = new Map([[source.id, needsOf(source)], ...Object.entries(world).filter(([k]) => k !== source.id).map(([k, s]) => /** @type {[string, any]} */ ([k, needsOf(s)]))]);
  const needs = /** @type {any} */ (scopes.get(source.id));
  const ends = source.outcomes.filter((/** @type {any} */ e) => e.classification === 'success');
  if (!ends.length) return { why: 'noSuccess' };
  // The input: the one chosen, else each published case's, those that end in a success first, else one its schema accepts.
  const cases = (context.cases ?? []).filter((/** @type {any} */ c) => object(c.input)).sort((/** @type {any} */ a, /** @type {any} */ b) => Number(unsuccessful(a.expected)) - Number(unsuccessful(b.expected)));
  const inputs = o.input ? [o.input] : [...cases.map((/** @type {any} */ c, /** @type {number} */ i) => ({ given: c.input, from: `case ${i + 1}` })), { given: sampleOf(context.inputSchema), from: 'schema' }];
  let input = inputs[0];
  // Each field a choice may vary: the input's and every call's in every scenario, each with the values the steps compare it with.
  /** @type {{ scope: string, who: string, path: string, options: any[] }[]} */
  const fields = [];
  // An input field is first left as the input gives it.
  for (const [path, v] of needs.input) if (v.size) fields.push({ scope: source.id, who: '', path, options: [undefined, ...v] });
  for (const [scope, n] of scopes) for (const [step, m] of n.calls) for (const [path, v] of m) fields.push({ scope, who: step, path, options: v.size ? [...v] : [undefined] });
  // Where the circuit answers what its last call answers, that answer names the end it reaches.
  if (needs.last && !fields.some((f) => f.scope === source.id && f.who === needs.last && f.path === 'status')) fields.push({ scope: source.id, who: needs.last, path: 'status', options: ends.map((/** @type {any} */ e) => canonical(e.id)) });
  /** One call's answer, for one choice of every field's value. @param {string} scope @param {string} step @param {number[]} pick */
  const answerFor = (scope, step, pick) => {
    const n = /** @type {any} */ (scopes.get(scope)), root = scope === source.id;
    let out = /** @type {any} */ (root && (step === n.passes || step === n.last) ? { ...(output ? { contractId: output } : {}), ...sampleOf(context.outputSchema) } : {});
    fields.forEach((f, i) => {
      if (f.scope !== scope || f.who !== step) return;
      if (f.path) out = put(out, f.path, valueOf(f.options[pick[i]], f.path));
      else if (typeof f.options[pick[i]] === 'string' && /^type:(array|string|number|boolean)$/.test(f.options[pick[i]])) out = valueOf(f.options[pick[i]], step);
    });
    // A step that names what it calls is told the capability by the value this call leaves.
    for (const [called, m] of n.names) {
      if (m.caller !== step) continue;
      const id = o.targets?.[root ? called : `${scope}/${called}`] ?? 'unknown-capability';
      out = put(out, m.at, id);
      if (m.space) out = put(out, m.space, context.namespace ?? 'sidefx:capabilities');
      if (m.scenario) out = put(out, m.scenario, id);
    }
    if (root && step === n.last && output) out = put(out, 'contractId', output);
    return out;
  };
  const givenFor = (/** @type {number[]} */ pick) => { let g = structuredClone(input.given ?? {}); fields.forEach((f, i) => { if (!f.who && f.options[pick[i]] !== undefined) g = put(g, f.path, valueOf(f.options[pick[i]], f.path)); }); return g; };
  /** One choice run through the steps: each call answered as it asks, in whichever scenario it stands, a for-each once for each item. @param {number[]} pick */
  const attempt = (pick) => {
    const given = givenFor(pick), answers = /** @type {Record<string, any>} */ ({});
    for (let k = 0; k <= 4 * source.steps.length + 8; k++) {
      const run = fixtureRunOf(source, { given, answers, expect: null }, { world, kernel, kernels });
      if (!run.caught) return { run, fixture: { given, answers } };
      // Where it stopped: inside a scenario a step runs or the circuit goes on to, that scenario's own step.
      let r = run, c = run.caught, scope = source.id, into = answers;
      while (c.side === 'scenario' && r.steps.at(-1)?.run?.caught && world[c.step]) {
        scope = c.step;
        into = ((into[c.step] ??= { answers: {} }).answers);
        r = r.steps.at(-1).run;
        c = r.caught;
      }
      if (c.side === 'scenario' && r.steps.at(-1)?.scenario && world[r.steps.at(-1).scenario]) { const inner = r.steps.at(-1); scope = inner.scenario; into = ((into[inner.name] ??= { answers: {} }).answers); r = inner.run; c = r?.caught; }
      if (!c || c.side !== 'unmocked' || c.step in into) return { run, caught: c ?? run.caught };
      const last = r.steps.at(-1), one = answerFor(scope, c.step, pick);
      into[c.step] = last?.each ? last.calls.map(() => one) : one;
    }
    return { caught: { step: '', side: 'limit' } };
  };
  // Every choice, as long as there are choices to make and the most tried: the first that reaches each success end.
  const sizes = fields.map((f) => f.options.length), drafts = /** @type {any[]} */ ([]), seen = new Set();
  let tried = 0, stop = /** @type {any} */ (null);
  for (input of inputs) for (const pick = sizes.map(() => 0); tried < most && seen.size < ends.length; tried++) {
    const r = attempt(pick);
    if (r.caught) stop ??= r.caught;
    else {
      const end = r.run.outcome, at = ends.find((/** @type {any} */ e) => e.id === end);
      if (at && !unsuccessful(r.run.result) && !seen.has(end)) { seen.add(end); drafts.push({ fixture: { ...r.fixture, expect: { outcome: end, response: r.run.result }, fromStructure: input.from }, end, tried: tried + 1 }); }
      if (!at && !stop) stop = { step: '', side: 'end', end };
    }
    if (seen.size === ends.length) break;
    let i = 0;
    for (; i < pick.length; i++) { pick[i] += 1; if (pick[i] < sizes[i]) break; pick[i] = 0; }
    if (i === pick.length) { tried += 1; break; }
  }
  const open = [...scopes].flatMap(([scope, n]) => [.../** @type {Map<string, any>} */ (n.names)].filter(([, m]) => m.caller).map(([step, m]) => ({ step: scope === source.id ? step : `${scope}/${step}`, caller: m.caller, scope, at: m.at })));
  return drafts.length ? { drafts, tried: drafts.at(-1).tried, input: drafts[0].fixture.fromStructure, calls: [...scopes.values()].reduce((t, n) => t + n.calls.size, 0), open } : { why: 'unreached', tried, stop, input: input.from, open };
}
