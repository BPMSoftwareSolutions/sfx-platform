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
 *
 * A circuit the rules wrote from code names each answer by its step instead of passing one value along: a function's, or a page
 * controller's, whose steps ask the page. The same holds there. What later steps read of a call's answer, and compare it with, says what it
 * answers; in a page controller the page's own rules answer every step they decide (a value kept, an object made, a field written back).
 * Where nothing compares an answer, the call gives what its kind gives: an object the page makes, or the fields read of it. Where an operator
 * refuses a value, the engine's refusal says the kind it needed, and the input or answer that held it is given one. No model is asked: where no
 * choice reaches a success, the board says where it stopped and why, and asks the agent, who reads the code.
 *
 *   readsByName(source)                   by each input and step, each path read below it and the values it is compared with
 *   fromWritten(view, context, o)         → { drafts, tried, ruled, calls } or { why, tried, stop }
 */
import { fixtureRunOf, stepOfPath } from './from-sej.js';
import { unsuccessful } from './fixture-drafts.js';
import { canonical } from './declaration.js';
import { ABSENT, MADE, answered } from './fixture-author.js';
import { preview } from './sej.js';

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

/** A value an expression compares with: one written as a literal, or a bare value. @param {any} x @returns {{ v: any } | null} */
const literalOf = (x) => (x?.op === 'literal' ? { v: x.value } : x === null || typeof x !== 'object' ? { v: x } : null);

/**
 * What a circuit that names each answer by its step reads of each: by the input or step a path starts at, each path below it, with the values
 * it is compared with ('type:<t>' for a type it is held to, 'truthy' where its truth decides a branch).
 * @param {any} source @returns {Map<string, Map<string, Set<string>>>}
 */
export function readsByName(source) {
  const names = new Set([...(source.given ?? []).map((/** @type {any} */ g) => g.name), ...source.steps.map((/** @type {any} */ s) => s.name)]);
  /** @type {Map<string, Map<string, Set<string>>>} */ const out = new Map();
  const isPath = (/** @type {any} */ y) => y?.op === 'path' && (!y.from || y.from === 'input') && typeof y.path === 'string';
  const note = (/** @type {string} */ path, /** @type {string} */ [value] = []) => {
    const head = stepOfPath(path, names);
    if (!names.has(head)) return;
    const rest = path.slice(head.length + 1);
    if (!out.has(head)) out.set(head, new Map());
    const m = /** @type {Map<string, Set<string>>} */ (out.get(head));
    if (!m.has(rest)) m.set(rest, new Set());
    if (value !== undefined) /** @type {Set<string>} */ (m.get(rest)).add(value);
  };
  const walk = (/** @type {any} */ x) => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { for (const y of x) walk(y); return; }
    if (isPath(x)) { note(x.path); return; }
    if ((x.op === 'equals' || x.op === 'structural-equals') && 'left' in x && 'right' in x) {
      for (const [a, b] of [[x.left, x.right], [x.right, x.left]]) {
        const lit = literalOf(b);
        if (!lit) continue;
        if (isPath(a)) note(a.path, [canonical(lit.v)]);
        if (a?.op === 'type' && isPath(a.value) && typeof lit.v === 'string') note(a.value.path, [`type:${lit.v}`]);
      }
    }
    if (x.op === 'if' && isPath(x.when)) note(x.when.path, ['truthy']);
    if (x.op === 'includes' && isPath(x.value) && x.in?.op === 'literal' && Array.isArray(x.in.value)) for (const v of x.in.value) note(x.value.path, [canonical(v)]);
    for (const [k, v] of Object.entries(x)) if (k !== 'op') walk(v);
  };
  for (const s of source.steps) { walk(s.expression); walk(s.when); walk(s.each); }
  for (const o of source.outcomes ?? []) walk(o.when);
  return out;
}

/** Match answers across lets, optional reads and comparisons. Only
 * propose inputs. The kernel still evaluates every step and outcome.
 * Given the circuit's input, propose instead the examples in which an
 * answer compared with a value of that input (a captured page, an id)
 * holds that same value, or none where no comparison reads the input.
 * @param {any} source @param {string[]} probes @param {any} [input] */
function pageExamples(source,probes,input) {
  const steps=new Map(source.steps.map((/** @type {any} */ s)=>[s.name,s]));
  const hints=/** @type {Record<string,any>} */ ({}), zero={}, agreed=/** @type {Record<string,any>} */ ({});
  const given=new Set((source.given??[]).map((/** @type {any} */ g)=>g.name));
  /** The input's value at a path that starts at one of the circuit's inputs. @param {any} expr */
  const inputAt=(expr)=>{
    if (!input || expr?.op!=='path' || (expr.from && expr.from!=='input') || typeof expr.path!=='string') return undefined;
    const [head,...rest]=expr.path.split('.');
    return given.has(head) ? rest.reduce((/** @type {any} */ v,k)=>v?.[k],input[head]) : undefined;
  };
  /** @param {any} expr @returns {string} */
  function origin(expr,depth=0) {
    if (depth>10 || !expr) return '';
    if (expr.op==='if') return origin(expr.else,depth+1) || origin(expr.then,depth+1);
    if (expr.op!=='path') return '';
    const name=expr.path.split('.')[0], step=steps.get(name);
    if (!step) return '';
    return step.provider ? (expr.path.endsWith('.item') ? name : '') : origin(step.expression,depth+1);
  }
  for (const s of source.steps) {
    const x=s.expression, q=x?.fields;
    if (q?.action==='static' && q.name==='String' && probes.includes('string-results'))
      hints[s.name]=typeof q.args?.items?.[0]?.fields?.item==='string' ? q.args.items[0].fields.item : s.name;
    if (probes.includes('clear-condition') && ['method','read'].includes(q?.action))
      Object.assign(zero,{[s.name]:0});
    if (!probes.includes('match-comparisons')) continue;
    let expr=x;
    while (expr?.op==='if' && expr.else===null) expr=expr.then;
    const eq=expr?.op==='if' && expr.then===false && expr.else===true ? expr.when : expr;
    if (eq?.op!=='structural-equals') continue;
    const a=origin(eq.left), b=origin(eq.right);
    if (a && b) hints[a]=hints[b]=hints[a] ?? hints[b] ?? a;
    else if (a || b) {
      const literal=literalOf(a ? eq.right : eq.left)?.v;
      if (['string','number','boolean'].includes(typeof literal)) hints[a||b]=literal;
      else { const v=inputAt(a ? eq.right : eq.left); if (v!==undefined) agreed[a||b]=v; }
    }
  }
  if (input) {
    for (const k of Object.keys(hints)) delete agreed[k];
    return Object.keys(agreed).length ? [{...hints,...agreed},{...zero,...hints,...agreed}] : [];
  }
  return Object.keys(hints).length || source.outcomes.length>1 ? [hints,{...zero,...hints},zero] : [];
}

/** The value a kind stands for. A page passes an object, a list included, by a number of its own. @param {string} kind @param {string} name @param {any} made @param {boolean} page */
const kindValue = (kind, name, made, page) => ({ object: page ? made : {}, list: page ? made : [], text: name, number: 1, true: true, false: false, nothing: page ? ABSENT : null, throws: page ? { throws: made } : undefined })[kind];
/** What a compared value stands for: itself, or one of the type it is held to. @param {string} c @param {string} name @param {any} made @param {boolean} page */
function comparedValue(c, name, made, page) {
  if (c === 'truthy') return page ? ABSENT : null;
  if (!c.startsWith('type:')) return JSON.parse(c);
  const t = c.slice(5);
  return t === 'string' ? name : t === 'number' ? 1 : t === 'boolean' ? true : t === 'undefined' ? (page ? ABSENT : null) : t === 'null' ? null : t === 'array' ? (page ? made : []) : page ? made : {};
}
/** Each value once, in the order first given. @param {any[]} list */
const once = (list) => { const seen = new Set(); return list.filter((v) => { if (v === undefined) return false; const k = canonical(v); if (seen.has(k)) return false; seen.add(k); return true; }); };
/** The kind of value an operator refused, by the engine's own refusal: what an operand it reads must be instead. */
const REFUSED = /** @type {Record<string, string>} */ ({ OPERAND_NOT_NUMBER: 'number', OPERAND_NOT_INTEGER: 'number', OPERAND_NOT_SAFE_INTEGER: 'number', OPERAND_NOT_ORDERED: 'number', OPERAND_NOT_TEXT: 'text', OPERAND_NOT_KEY: 'text', OPERAND_NOT_MEASURABLE: 'text', OPERAND_NOT_PRIMITIVE: 'text', OPERAND_NOT_LIST: 'list', OPERAND_NOT_ARRAY: 'list', OPERAND_NOT_OBJECT: 'object' });

/**
 * A fixture for a circuit the rules wrote from code, worked out from its structure (see the head of this file). Each value it chooses is one
 * place: an input or a field of one, a call's answer or a field of it. Each place's choices, in order: the kind an operator that refused it
 * asked for, what its kind gives, then each value the steps compare it with.
 * @param {any} view the board's view: its source, its world, its kernels @param {any} context its reading (whether it is a page controller) and examples
 * @param {{ most?: number, ms?: number, sure?: number }} [o] the most choices tried, for how long, and how many are tried whatever the clock says
 */
export function fromWritten(view, context, o = {}) {
  // The first `sure` choices are always tried, so how busy the page is never decides whether a rule or a model writes the fixture. The clock
  // bounds only the choices after them.
  const { source, world = {}, kernel, kernels } = view, page = !!context.reading?.controller, most = o.most ?? 256, until = Date.now() + (o.ms ?? 1500), sure = o.sure ?? 16;
  if (source.unread?.length) return { why: 'unread', tried: 0 };
  const ends = source.outcomes.filter((/** @type {any} */ e) => e.classification === 'success');
  if (!ends.length) return { why: 'noSuccess', tried: 0 };
  const reads = readsByName(source), at = new Map(source.steps.map((/** @type {any} */ s, /** @type {number} */ i) => [s.name, i]));
  const given = new Map((source.given ?? []).map((/** @type {any} */ g, /** @type {number} */ k) => [g.name, { g, k }]));
  const names = new Set([...given.keys(), ...at.keys()]), named = Object.fromEntries((source.named ?? []).map((/** @type {any} */ t) => [t.id, t]));
  /** @type {Map<string, any[]>} what a refusal asked of a place, first */ const learned = new Map();
  /** @type {Set<string>} the calls the structure answers, as they are met */ const byStructure = new Set();
  const key = (/** @type {string} */ head, /** @type {string} */ rest) => `${head}\u0000${rest}`;
  /** The fields read below a place's head: of an input that is an object, or of a written call's answer. @param {string} head */
  const below = (head) => {
    const d = given.get(head)?.g;
    if (d ? d.schema || (d.type && d.type !== 'object') : page) return [];
    return [...(reads.get(head) ?? new Map()).keys()].filter((p) => p);
  };
  /** Each place's choices. @param {string} head @param {string} rest @returns {any[]} */
  const optionsAt = (head, rest) => {
    const m = reads.get(head) ?? new Map(), first = [...(learned.get(key(head, rest)) ?? [])], d = given.get(head);
    const compared = (/** @type {Set<string> | undefined} */ v, /** @type {string} */ name, /** @type {any} */ made) => [...(v ?? [])].map((c) => comparedValue(c, name, made, page));
    if (d) {
      const made = { ref: 4 * MADE + d.k }, name = rest ? rest.split('.').at(-1) ?? rest : d.g.name;
      if (rest) return once([...first, page ? { ref: 4 * MADE + 100 * (d.k + 1) + below(head).indexOf(rest) } : name, ...compared(m.get(rest), name, made)]);
      const typed = d.g.schema ? sampleOf(d.g.schema) : d.g.type ? comparedValue(`type:${d.g.type}`, name, made, page) : undefined;
      return once([...first, below(head).length ? {} : typed ?? name, ...compared(m.get(''), name, made), ...(page && typed === undefined ? [made] : [])]);
    }
    const made = { ref: 2 * MADE + (at.get(head) ?? 0) };
    if (page) {
      // A page answers in its host's form: what the steps read is its item, and whether it failed.
      const held = [...m].filter(([p]) => /(^|\.)item$/.test(p)).flatMap(([p, v]) => compared(v, head, made)), fails = [...m].some(([p, v]) => /(^|\.)failed$/.test(p) && v.has('true'));
      return once([...first, made, ...held, ...(fails ? [{ throws: made }] : [])]);
    }
    if (rest) return once([...first, rest.split('.').at(-1), ...compared(m.get(rest), rest, null)]);
    return once([...first, {}, ...compared(m.get(''), head, null)]);
  };
  /** A place's value for one choice of every place. @param {string} head @param {string} rest @param {Map<string, number>} pick */
  const valueAt = (head, rest, pick) => optionsAt(head, rest)[pick.get(key(head, rest)) ?? 0];
  /** An input or a written call's answer, whole: its own value, with each field read below it. @param {string} head @param {Map<string, number>} pick */
  const whole = (head, pick) => {
    let out = valueAt(head, '', pick);
    if (object(out)) for (const p of below(head)) out = put(out, p, valueAt(head, p, pick));
    return out;
  };
  /** The places a choice is made at, as they are known. @returns {[string, number][]} */
  const places = () => [...given.keys(), ...byStructure].flatMap((head) => ['', ...(given.has(head) || !page ? below(head) : [])].map((rest) => /** @type {[string, number]} */ ([key(head, rest), optionsAt(head, rest).length])));
  /**
   * What a refused step asked for. The engine names the part that refused; its operands, evaluated on this run's own values, say which value it
   * refused, and its refusal the kind it needed. The input or answer that holds that value gets one of the kind first. Where an operand can't be
   * evaluated alone (an item of a map, say), each input and answer read by the smallest part around it that can is given one. A refusal inside
   * a scenario the circuit runs, or a named transformation it calls, is followed there: what it was handed passes the same values on.
   * @param {any} r the attempt: its run and where it stopped @returns {boolean} whether anything was learned
   */
  const learn = (r) => {
    if (!r.run) return false;
    /** The values each step of a run had, by its name. @param {any} run */
    const valuesOf = (run) => { const out = { ...(run.given ?? {}) }; for (const s of run.steps) out[s.name] = s.kind === 'value' ? s.value : s.kind === 'call' ? (s.each ? s.calls.map((/** @type {any} */ c) => c.answer) : s.calls?.[0]?.answer) : s.run?.result; return out; };
    const root = valuesOf(r.run);
    let run = r.run, caught = r.caught, src = source;
    for (let depth = 0; caught?.side === 'scenario' && run.steps.at(-1)?.run?.caught && depth < 8; depth++) {
      const last = run.steps.at(-1);
      src = world[last.scenario] ?? src;
      run = last.run;
      caught = run.caught;
    }
    const message = String(caught?.errors?.[0]?.message ?? '').trim(), step = src.steps.find((/** @type {any} */ s) => s.name === caught?.step), own = Object.fromEntries((src.named ?? []).map((/** @type {any} */ t) => [t.id, t]));
    // A request its host's contract refused names the field and the kind it needed: the value that stood there gets one of that kind.
    if (caught?.side === 'request') {
      const e = caught.errors?.[0], call = run.steps.at(-1)?.calls?.find((/** @type {any} */ c) => c.holds?.length);
      const needs = /string/.test(String(e?.message)) ? 'text' : /integer|number/.test(String(e?.message)) ? 'number' : /array/.test(String(e?.message)) ? 'list' : /object/.test(String(e?.message)) ? 'object' : null;
      const value = call && typeof e?.at === 'string' ? e.at.split('/').slice(1).reduce((/** @type {any} */ a, /** @type {string} */ k) => a?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], call.request) : undefined;
      return !!needs && value !== undefined && teach(needs, [canonical(value)], root);
    }
    // An operator that takes a list and is handed something else (map, find …) says so in its own words.
    const kind = REFUSED[message] ?? (/\b(?:map|find|filter|some|every|reduce|flatMap|forEach|slice|join)\b is not a function|reading '(?:map|find|filter|some|length)'/.test(message) ? 'list' : null);
    if (!kind || !step?.expression) return false;
    let scope = /** @type {any} */ ({ input: valuesOf(run) }), within = step.expression;
    const holds = (/** @type {any} */ x, /** @type {any} */ y) => x === y || (!!x && typeof x === 'object' && Object.values(x).some((v) => holds(v, y)));
    /** The calls an expression makes of named transformations. @param {any} x @returns {any[]} */
    const calls = (x) => (!x || typeof x !== 'object' ? [] : Array.isArray(x) ? x.flatMap(calls) : [...(x.op === 'call' && own[x.target] ? [x] : []), ...Object.entries(x).filter(([k]) => k !== 'op').flatMap(([, v]) => calls(v))]);
    // A part is evaluated alone only where it binds every name it reads (a let's, a map's or a fold's): any other is not what ran.
    const closed = (/** @type {any} */ x) => {
      const bound = new Set(), used = new Set();
      const w = (/** @type {any} */ y) => {
        if (!y || typeof y !== 'object') return;
        if (Array.isArray(y)) { y.forEach(w); return; }
        if (y.op === 'path') { if (y.from && y.from !== 'input') used.add(y.from); return; }
        if (y.op === 'let') for (const k of Object.keys(y.bindings ?? {})) bound.add(k);
        for (const [k, v] of Object.entries(y)) { if (typeof v === 'string' && /^\$/.test(v) && k !== 'op') bound.add(v); else if (k !== 'op') w(v); }
      };
      w(x);
      return [...used].every((u) => bound.has(u));
    };
    let node = /** @type {any} */ (preview(within, scope, own)).node;
    if (node && !holds(within, node)) {
      const call = calls(within).find((c) => holds(own[c.target].expression, node)), handed = call && closed(call.value) && preview(call.value, scope, own);
      if (!handed || !('value' in handed)) return false;
      scope = { input: handed.value };
      within = own[call.target].expression;
    }
    // An operator that failed in its own words names no part: the innermost part that fails so, of those that can be evaluated alone.
    if (!node) {
      const deepest = (/** @type {any} */ x) => {
        if (!x || typeof x !== 'object') return;
        if (Array.isArray(x)) { x.forEach(deepest); return; }
        if (typeof x.op === 'string' && closed(x)) { const v = preview(x, scope, own); if ('refused' in v && String(v.refused).trim() === message) node = x; }
        for (const [k, v] of Object.entries(x)) if (k !== 'op') deepest(v);
      };
      deepest(within);
    }
    if (!node) return false;
    const fits = (/** @type {any} */ v) => (kind === 'number' ? typeof v === 'number' : kind === 'text' ? typeof v === 'string' : kind === 'list' ? Array.isArray(v) : object(v));
    // A list written in place (the parts a join puts together, say) is refused for one of its items: each is an operand too.
    const children = Object.entries(node).filter(([k, v]) => k !== 'op' && v && typeof v === 'object').flatMap(([, v]) => (Array.isArray(v) ? v : [v]))
      .flatMap((v) => (v?.op === 'array' && Array.isArray(v.items) ? [v, ...v.items.filter((/** @type {any} */ i) => i && typeof i === 'object')] : [v]));
    let refusedValues = children.filter(closed).map((v) => preview(v, scope, own)).filter((v) => 'value' in v && !fits(v.value)).map((v) => canonical(v.value));
    if (!refusedValues.length) {
      // The smallest part around it that can be evaluated alone: every value it reads straight from what it was given.
      /** @param {any} x @param {any[]} trail @returns {any[] | null} */
      const trailTo = (x, trail) => { if (x === node) return trail; if (!x || typeof x !== 'object') return null; for (const v of Object.values(x)) { const t = trailTo(v, x.op ? [...trail, x] : trail); if (t) return t; } return null; };
      const around = (trailTo(within, []) ?? []).reverse().find(closed);
      /** @param {any} x @returns {any[]} */
      const paths = (x) => (!x || typeof x !== 'object' ? [] : Array.isArray(x) ? x.flatMap(paths) : x.op === 'path' && (!x.from || x.from === 'input') ? [x] : Object.entries(x).filter(([k]) => k !== 'op').flatMap(([, v]) => paths(v)));
      refusedValues = around ? paths(around).map((p) => preview(p, scope, own)).filter((v) => 'value' in v && !fits(v.value)).map((v) => canonical(v.value)) : [];
    }
    return teach(kind, refusedValues, root);
  };
  /**
   * Where each refused value stands in the circuit's own run (an input or a field of one, a call's answer, a page's item, or a field of it):
   * that place is given a value of the kind first. @param {string} kind @param {string[]} refusedValues @param {any} root @returns {boolean}
   */
  const teach = (kind, refusedValues, root) => {
    const fits = (/** @type {any} */ v) => (kind === 'number' ? typeof v === 'number' : kind === 'text' ? typeof v === 'string' : kind === 'list' ? Array.isArray(v) : object(v));
    const dig = (/** @type {any} */ v, /** @type {string} */ p) => p.split('.').reduce((/** @type {any} */ a, k) => a?.[k], v);
    const held = /** @type {[string, string, any][]} */ ([...given.keys(), ...byStructure].flatMap((head) => {
      const v = given.has(head) || !page ? root[head] : root[head]?.value?.item ?? root[head]?.id?.item;
      return [[head, '', v], ...(given.has(head) || !page ? below(head).map((p) => /** @type {[string, string, any]} */ ([head, p, dig(v, p)])) : [])];
    }));
    let more = false;
    for (const [head, rest, v] of held) {
      if (v === undefined || !refusedValues.includes(canonical(v))) continue;
      const k = key(head, rest), now = kindValue(kind, rest.split('.').at(-1) || head, page ? { ref: 2 * MADE + (at.get(head) ?? 0) } : {}, page && !given.has(head));
      const was = learned.get(k) ?? [];
      if (now !== undefined && fits(now) && !was.some((w) => canonical(w) === canonical(now))) { learned.set(k, [now, ...was]); more = true; }
    }
    return more;
  };
  /** One choice run: the input, every call answered. @param {any} base @param {Map<string, number>} pick @returns {{ run?: any, fixture?: any, caught?: any }} */
  const attempt = (base, pick) => {
    let input = structuredClone(base ?? {});
    for (const name of given.keys()) if (!base || pick.has(key(name, ''))) input[name] = whole(name, pick);
    if (page) {
      const said = Object.fromEntries([...byStructure].map((s) => [s, valueAt(s, '', pick)]));
      const { answers, missing, stuck } = answered(view, { given: input, answers: said }, 'controller', new Map());
      for (const s of missing) byStructure.add(s);
      // Where the page's answers stop it, the run says where and why: a refusal there names what it needed.
      const run = fixtureRunOf(source, { given: input, answers, expect: null }, { world, kernel, kernels });
      if (stuck && !run.caught) return { caught: { step: stuck.step, side: 'stuck', errors: [{ at: '', message: stuck.why }] } };
      return run.caught ? { run, caught: run.caught } : { run, fixture: { given: input, answers } };
    }
    /** @type {Record<string, any>} */ const answers = {};
    for (let k = 0; k <= 4 * source.steps.length + 8; k++) {
      const run = fixtureRunOf(source, { given: input, answers, expect: null }, { world, kernel, kernels });
      if (!run.caught) return { run, fixture: { given: input, answers } };
      const c = run.caught, last = run.steps.at(-1);
      if (c.side !== 'unmocked' || c.step in answers) return { run, caught: c };
      byStructure.add(c.step);
      const one = whole(c.step, pick);
      answers[c.step] = last?.each ? last.calls.map(() => one) : one;
    }
    return { caught: { step: '', side: 'limit', errors: [] } };
  };
  const bases = [...(context.examples ?? view.examples ?? []).filter((/** @type {any} */ f) => object(f.given)).map((/** @type {any} */ f, /** @type {number} */ i) => ({ given: f.given, from: `example ${i + 1}` })), { given: null, from: 'structure' }];
  // A success that returns nothing is kept; a little more is tried for one that returns something, as the function may return nothing at all.
  const empty = (/** @type {any} */ r) => object(r) && Object.keys(r).length <= 2 && 'value' in r && (r.value === null || canonical(r.value) === canonical(ABSENT));
  // Ask the written comparisons which provider values must agree. Try a
  // coordinated example before enumerating unrelated answers individually.
  const probes = page && context.reading?.probes;
  const probeInput = probes?.length ? Object.fromEntries([...given.keys()].map(name=>[name,whole(name,new Map())])) : {};
  /** The first coordinated example that reaches a declared success. @param {any[]} proposed @param {number} before the choices already tried */
  const probe = (proposed, before) => {
    for (const answers of proposed) {
      const input=structuredClone(probeInput);
      const reply=answered(view,{given:input,answers},'controller',new Map());
      if (reply.stuck) continue;
      const fixture={given:input,answers:reply.answers};
      const run=fixtureRunOf(source,{...fixture,expect:null},{world,kernel,kernels});
      if (!run.caught && ends.some((/** @type {any} */ e)=>e.id===run.outcome) &&
          !unsuccessful(run.result) && (!empty(run.result) || run.result?.failed===false && source.outcomes.length>1)) {
        const count=Object.keys(fixture.answers).length, n=before+proposed.indexOf(answers)+1;
        return {drafts:[{fixture:{...fixture,expect:{outcome:run.outcome,response:run.result},fromStructure:'structure'},
          end:run.outcome,tried:n}],tried:n,input:'structure',ruled:count-reply.missing.length,calls:count};
      }
    }
    return null;
  };
  if (probes?.length) {
    const found = probe(pageExamples(source,probes),0);
    if (found) return found;
  }
  let tried = 0, stop = /** @type {any} */ (null), best = /** @type {any} */ (null), from = bases[0], after = Infinity;
  for (from of bases) {
    let pick = new Map();
    for (; tried < most && (tried < sure || Date.now() < until) && tried < after; tried++) {
      const r = attempt(from.given, pick);
      if (r.caught) {
        stop ??= r.caught;
        // A refusal names the kind of value it needed: the places it reads are given one, and the choices start again.
        if ((r.caught.side === 'refused' || r.caught.side === 'scenario' || r.caught.side === 'request') && learn(r)) { pick = new Map(); stop = null; continue; }
      } else {
        const end = r.run.outcome, reached = ends.find((/** @type {any} */ e) => e.id === end);
        if (reached && !unsuccessful(r.run.result)) {
          const draft = { fixture: { ...r.fixture, expect: { outcome: end, response: r.run.result }, fromStructure: from.from }, end, tried: tried + 1 };
          if (!empty(r.run.result)) { best = draft; break; }
          if (!best) { best = draft; after = tried + 24; }
        } else if (!reached && !stop) stop = { step: '', side: 'end', end };
      }
      // The next choice: the first place that has one more, every one before it back to its first.
      const d = places();
      let i = 0;
      for (; i < d.length; i++) { const [k, n] = d[i], v = (pick.get(k) ?? 0) + 1; if (v < n) { pick.set(k, v); break; } pick.set(k, 0); }
      if (i === d.length) { tried += 1; break; }
    }
    if (best) break;
  }
  // Where nothing above reached a success, an answer the steps compare with one of the circuit's own inputs (the page a closure captured, the
  // id it was opened for) is given that input's value. Tried last, so every circuit reached before keeps the fixture it had.
  if (!best && probes?.length && probes.includes('match-comparisons')) {
    const found = probe(pageExamples(source,probes,probeInput),tried);
    if (found) return found;
  }
  const ruled = best ? Object.keys(best.fixture.answers).filter((s) => !byStructure.has(s)).length : 0;
  return best ? { drafts: [best], tried: best.tried, input: best.fixture.fromStructure, ruled, calls: Object.keys(best.fixture.answers).length - ruled } : { why: 'unreached', tried, stop, input: from?.from, ruled, calls: byStructure.size };
}
