// @ts-check
/**
 * A fixture for any circuit a board draws, written by the agent from the circuit itself. The board already holds what runs: its steps, what
 * each takes and what each asks. The model is given those, and says what has to be decided: an input, what each call answers, and what the
 * circuit returns, worked out from the steps. Three kinds of circuit, told apart by what they are:
 *
 *   published   a capability the estate or the API catalogue declares: one value passed along from step to step (published.js);
 *   written     a circuit being written, or one the rules wrote from a function: each step by its name, with the function's own lines;
 *   controller  one the rules wrote from a page's own code, whose steps ask the page.
 *
 * What follows from a step itself is not asked for. In a page controller a value kept is the value kept, an object a step makes is its own,
 * and a field written is read back as it was written (kernel/js/controller.js answers them so), unless a function called in between changed
 * it, which only the model could say. Those answers, and the form every answer takes, are the page's: byRule and wrapped.
 *
 * The kernel decides the rest. The draft is run here on its own answers to see that each call that runs has one, and the model is told only
 * which still need one: never what the circuit answered, so that a fixture that holds says something. Nothing is admitted without the
 * person's press, and nothing is sent when a line could hold a credential.
 *
 *   questionOf(view, context)   what the model reads of one circuit
 *   draftFixtures({ … })        the drafts the board adds, or why there are none
 *   expressionWords(expression)          an expression as a person would say it
 *   answered(view, own, kind, written)    every answer a draft's run takes: the page's own by rule, the draft's, and which are missing
 */
import { canonical } from './declaration.js';
import { agentDrafts, unsuccessful } from './fixture-drafts.js';
import { fixtureRunOf } from './from-sej.js';
import { fill } from './model.js';
import { stepsOf } from './published.js';
import { classifiedIn, holdsCredential, modelReply, questionFor, redacted, replyText } from './ask-model.js';
import WORDS from '../data/inspect.json' with { type: 'json' };

const W = WORDS.author;
const object = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** A long text by its opening: prose and statements far enough to be followed, anything packed by its size alone. @param {string} s */
const clipped = (s) => { const most = /\s/.test(s.slice(0, 200)) ? W.longest : W.packed; return s.length <= most ? s : `${s.slice(0, most)}… (${s.length} characters)`; };
/** A value as the model is shown it: each text by its opening, each list by its first items, and below a few levels each object by its fields' names.
 * @param {any} v @returns {any} */
const shown = (v, depth = 0) => (typeof v === 'string' ? clipped(v) : Array.isArray(v) ? (depth >= W.depth ? `[… ${v.length} items]` : [...v.slice(0, W.items).map((x) => shown(x, depth + 1)), ...(v.length > W.items ? [`… ${v.length} items`] : [])])
  : object(v) ? (depth >= W.depth ? `{${Object.keys(v).join(', ')}}` : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shown(x, depth + 1)]))) : v);

/**
 * An expression as a person would say it: what it reads, what it compares and what it gives. @param {any} x
 * @param {Record<string, string>} [names] what its scopes are called, where a circuit passes one value along @returns {string}
 */
export function expressionWords(x, names) {
  const say = (/** @type {any} */ v) => expressionWords(v, names);
  if (x === null || typeof x !== 'object') return JSON.stringify(shown(x)) ?? 'null';
  if (Array.isArray(x)) return `[${x.map(say).join(', ')}]`;
  const members = (/** @type {Record<string, any>} */ o) => Object.entries(o).map(([k, v]) => `${k}: ${say(v)}`).join(', ');
  switch (x.op) {
    case undefined: return `{${members(x)}}`;
    case 'literal': return JSON.stringify(shown(x.value)) ?? 'null';
    case 'path': return [names ? names[x.from ?? 'input'] ?? x.from : x.from, x.path].filter(Boolean).join('.') || 'input';
    case 'if': return `(${say(x.when)} ? ${say(x.then)} : ${say(x.else)})`;
    case 'structural-equals': case 'equals': return `(${say(x.left)} = ${say(x.right)})`;
    case 'object': return `{${members(x.fields)}}`;
    case 'array': return `[${x.items.map(say).join(', ')}]`;
    default: { const { op, ...rest } = x; return `${op}(${members(rest)})`; }
  }
}

export const ABSENT = { absent: true };
/** The objects the steps make are numbered apart from any the model names. */
export const MADE = 1000;
const MAKES = new Set(['list', 'record', 'create', 'construct', 'bind', 'pattern', 'predicate', 'imported', 'global', 'meta', 'load', 'rest']);
/** What a step asks, where its request says it outright: the action of a page controller's step. @param {any} step */
const actionOf = (step) => { const a = step.expression?.fields?.action; return typeof a === 'string' ? a : a?.value ?? null; };
/** What the page answers itself for a step of a page controller, as the model is told it. @param {any} step @param {number} i */
function ruledWords(step, i) {
  const F = W.ruled, action = actionOf(step);
  if (step.provider === 'embody') return MAKES.has(action) ? fill(F.makes, { ref: MADE + i }) : F[/** @type {keyof typeof F} */ (action)] ?? '';
  if (step.provider === 'timer') return F.timer;
  if (step.provider === 'stream' || (step.provider === 'exchange' && step.expression?.fields?.operation !== 'await')) return fill(F.makes, { ref: MADE + i });
  return '';
}

/** @param {string} name @param {any} step @param {number} i @param {boolean} controller */
function writtenWords(name, step, i, controller) {
  const by = controller && step.provider ? ruledWords(step, i) : '';
  return `${name}${step.provider ? ` [${step.provider}]` : ''}${step.when ? ` only if ${expressionWords(step.when)}` : ''}: ${step.expression ? expressionWords(step.expression) : step.runs ?? step.statement?.language ?? ''}${by ? ` -- ${by}` : ''}`;
}

/** One step of a published circuit, as it changes the value passed along. @param {string} name @param {any} step */
function publishedWords(name, step) {
  const P = W.passing, b = step.bound;
  if (step.runs) return `${name}: ${fill(P.runs, { scenario: step.runs })}`;
  if (step.expression) return `${name}: ${fill(P.becomes, { value: expressionWords(step.expression, P.names) })}`;
  if (!b) return `${name}: ${P.unread}`;
  const item = b.each ? 'item' : 'value', at = (/** @type {string} */ p) => `${item}.${p}`;
  const reads = b.names ? fill(P.names_, { named: at(b.names), beside: [b.space && fill(P.space, { at: at(b.space) }), b.scenario && fill(P.scenario, { at: at(b.scenario) })].filter(Boolean).join(' ') }) + ' ' : '';
  const sends = b.request ? at(b.request) : item, after = b.names ? fill(P.envelope, { names: b.names, named: at(b.names), result: b.result ?? 'result' }) : b.result ? fill(P.placed, { at: at(b.result) }) : P.replaces;
  const about = Object.entries(step.about ?? {}).map(([k, v]) => `${k}: ${JSON.stringify(shown(v))}`).join(', ');
  return `${name} [call${step.calls ? ` ${step.calls}` : ''} ${step.provider}]: ${b.when ? `${fill(P.when, { path: at(b.when.path), value: JSON.stringify(b.when.equals) })} ` : ''}${b.each ? `${fill(P.each, { list: `value.${b.each.replace(/^\//, '')}`, limit: b.limit })} ` : ''}${reads}${fill(P.sends, { request: sends })} ${after}${about ? ` -- ${about}` : ''}`;
}

/** @param {any} view @param {any} context the board's own facts: its reading (the function's lines, its hosts), its contracts and its published cases */
export function questionOf(view, context = {}) {
  const { source, world = {}, doc } = view, { original = null, controller = false, hosts = {} } = context.reading ?? {}, ends = source.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification, ...(source.carries ? {} : { when: expressionWords(o.when) }) }));
  // A scenario's own steps stand under the step that runs it: an answer is given by that name.
  const every = stepsOf(source, world);
  if (source.carries) {
    const cases = (context.cases ?? []).filter((/** @type {any} */ c) => Object.hasOwn(c, 'expected') && !unsuccessful(c.expected) && !classifiedIn(c) && !holdsCredential(JSON.stringify(c))).map((/** @type {any} */ c) => ({ given: shown(c.input), returns: shown(c.expected) })).filter((/** @type {any} */ c) => JSON.stringify(c).length <= W.caseCharacters).slice(0, W.cases);
    return redacted({
      circuit: source.id, does: doc?.words?.intent ?? doc?.name ?? '',
      takes: { contract: doc?.given?.contract ?? null, fields: source.given.map((/** @type {any} */ g) => g.name), ...(context.inputSchema ? { schema: shown(context.inputSchema) } : {}) },
      returns: { contract: doc?.then?.contract ?? null, ...(context.outputSchema ? { schema: shown(context.outputSchema) } : {}) },
      steps: every.map(({ name, step }) => publishedWords(name, step)), answerUnder: callsIn(every), ends, ...(cases.length ? { cases } : {}),
    });
  }
  const used = [...new Set(source.steps.map((/** @type {any} */ s) => s.provider).filter(Boolean))];
  const answers = Object.fromEntries((source.providers ?? []).filter((/** @type {any} */ p) => p.answer).map((/** @type {any} */ p) => [p.id, p.answer]));
  return {
    circuit: source.id, does: source.intent ?? '',
    takes: source.given.map((/** @type {any} */ g) => ({ name: g.name, ...(g.type ? { type: g.type } : {}) })),
    steps: every.map(({ name, step }, i) => writtenWords(name, step, i, controller)), ...(controller ? {} : { answerUnder: callsIn(every) }), ends,
    ...(controller || !used.length ? {} : { answers: Object.fromEntries(used.map((p) => [p, answers[/** @type {string} */ (p)] ?? hosts[/** @type {string} */ (p)] ?? {}])) }),
    ...(original ? { code: original.text } : {}),
  };
}

/** The steps an answer is given under: each that calls something. @param {{ name: string, step: any }[]} every */
const callsIn = (every) => every.filter(({ step }) => step.provider || step.statement).map(({ name }) => name);

/** @param {any} view @param {boolean} controller */
const kindOf = (view, controller) => (view.source.carries ? 'published' : controller ? 'controller' : 'written');

/**
 * What a circuit's last step gives, from what the function returns: a page controller says whether it failed, a function puts its value in one
 * field, and a class's method gives the whole of what it leaves, which the model then writes field by field.
 * @param {any} source @param {string} kind @returns {{ form: (v: any) => any, whole: boolean, fields: string[] }}
 */
function endingOf(source, kind) {
  if (kind === 'published') return { form: (v) => v, whole: false, fields: [] };
  if (kind === 'controller') return { form: (v) => ({ failed: false, value: v }), whole: false, fields: [] };
  const x = source.steps.at(-1)?.expression, fields = x?.op === 'object' ? Object.keys(x.fields) : [];
  return fields.length === 1 && fields[0] === 'value' ? { form: (v) => ({ value: v }), whole: false, fields: [] } : { form: (v) => v, whole: true, fields };
}

/** The form a page controller's host answers in. @param {string} provider @param {any} v */
const wrapped = (provider, v) => {
  const held = v && typeof v === 'object' && 'throws' in v ? { failed: true, error: v.throws } : { item: v };
  return provider === 'clock' ? { now: typeof v === 'number' ? v : 0 } : provider === 'exchange' ? { status: 200, value: held } : provider === 'timer' || provider === 'stream' ? { id: held } : { value: held };
};
/** A value as the page passes one: itself, absent, or an object by its number. @param {any} v @returns {boolean} */
const passed = (v) => v === null || ['string', 'number', 'boolean'].includes(typeof v) || (object(v) && Object.keys(v).length === 1 && (v.absent === true || (Number.isSafeInteger(v.ref) && v.ref > 0)));
/**
 * The model's value as the page passes it. One it put in a host's own form is the value inside, and an object it wrote out stands by a number
 * of its own, the same wherever the same object stands: what its fields hold is told by the steps that read them.
 * @param {any} v @param {Map<string, number>} written @returns {any}
 */
function passable(v, written) {
  if (v === undefined || passed(v)) return v;
  const keys = object(v) ? Object.keys(v) : [];
  if (keys.length === 1 && keys[0] === 'throws') return { throws: passable(v.throws, written) };
  if (keys.length === 1 && ['value', 'item', 'id'].includes(keys[0]) && object(v[keys[0]])) return passable(v[keys[0]], written);
  const key = canonical(v);
  if (!written.has(key)) written.set(key, 3 * MADE + written.size);
  return { ref: written.get(key) };
}

/** Steps that call nothing: what an earlier step kept or wrote stands after them. */
const QUIET = new Set(['take', 'keep', 'read', 'write', 'list', 'record', 'bind', 'pattern', 'predicate', 'imported', 'global', 'meta', 'rest', 'operate']);
/** The operators a whole module's page applies (revision 31), on values the run holds outright. */
const OPERATORS = /** @type {Record<string, (a: any, b: any) => any>} */ ({
  '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b, '**': (a, b) => a ** b,
  '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b, '==': (a, b) => a == b, '!=': (a, b) => a != b,
  '&': (a, b) => a & b, '|': (a, b) => a | b, '^': (a, b) => a ^ b, '<<': (a, b) => a << b, '>>': (a, b) => a >> b, '>>>': (a, b) => a >>> b,
  typeof: (a) => typeof a, void: () => undefined, '~': (a) => ~a, 'unary-': (a) => -a, 'unary+': (a) => +a,
});
/** An operator's value where each operand is held outright (no page object), in the form the page answers it. @param {any} q */
function operated(q) {
  const op = OPERATORS[q.name], values = (q.args ?? []).map((/** @type {any} */ p) => p.item);
  if (!op || values.some((/** @type {any} */ v) => v !== null && typeof v === 'object' && v.absent !== true)) return undefined;
  const v = op(...values.map((/** @type {any} */ x) => (x !== null && typeof x === 'object' ? undefined : x)));
  return v === undefined ? ABSENT : typeof v === 'number' && !Number.isFinite(v) ? null : v;
}
/**
 * A step's answer where the step decides it: the value it keeps or writes, the object it makes, a field or a kept value this run itself set.
 * Undefined where only the page could say. @param {any} step @param {number} i @param {any} q what it asked
 * @param {{ kept: Map<string, any>, fields: Map<number, { own: boolean, at: Map<string, any> }>, called: boolean }} seen called: a function ran since, which may have changed either
 */
function byRule(step, i, q, seen) {
  if (step.provider !== 'embody' ? step.provider !== 'clock' : !QUIET.has(q.action)) seen.called = true;
  const made = { ref: MADE + i };
  if (step.provider === 'timer') return q.set ? MADE + i : ABSENT;
  if (step.provider === 'stream') return q.open ? made : ABSENT;
  if (step.provider === 'exchange') return q.operation === 'await' ? undefined : made;
  if (step.provider !== 'embody') return undefined;
  const of = (/** @type {any} */ ref, own = false) => { if (!seen.fields.has(ref)) seen.fields.set(ref, { own, at: new Map() }); return /** @type {{ own: boolean, at: Map<string, any> }} */ (seen.fields.get(ref)); };
  switch (q.action) {
    case 'keep': seen.kept.set(q.name, q.value); return q.value;
    case 'take': return seen.kept.get(q.name);
    case 'write': if (q.receiver?.ref) of(q.receiver.ref).at.set(String(q.name), q.value); return q.value;
    case 'record': { const spread = q.parts.some((/** @type {any} */ p) => 'spread' in p), row = of(made.ref, !spread); for (const p of q.parts) if ('key' in p) row.at.set(String(p.key), p.item); return made; }
    case 'read': { const row = q.receiver?.ref ? seen.fields.get(q.receiver.ref) : null; return row?.at.has(String(q.name)) ? row.at.get(String(q.name)) : row?.own && !seen.called ? ABSENT : undefined; }
    case 'each': case 'repeat': return ABSENT;
    case 'operate': return operated(q);
    default: return MAKES.has(q.action) ? made : undefined;
  }
}

/** Where a run stopped, by the name its answer is given under: inside a scenario a step runs, that scenario's own step. @param {any} run */
function stoppedAt(run) {
  const names = [];
  let r = run, c = run.caught;
  for (; c.side === 'scenario' && r.steps.at(-1)?.run?.caught; c = r.caught) { names.push(c.step); r = r.steps.at(-1).run; }
  return { names: [...names, c.step], caught: c, last: r.steps.at(-1) };
}
/** The step before this one that left the whole value it reads: a call whose answer replaces it, or an expression. @param {any} source @param {string} name */
function before(source, name) {
  const i = source.steps.findIndex((/** @type {any} */ s) => s.name === name), left = (/** @type {any} */ s) => s.expression || s.runs || (s.bound && !s.bound.result && !s.bound.when);
  for (let k = i - 1; k >= 0; k--) {
    const s = source.steps[k];
    if (!left(s)) continue;
    if (!s.expression) return fill(W.leftBy, { step: s.name });
    // An expression makes the value from what an earlier call answered: that answer is the one to change.
    for (let j = k - 1; j >= 0; j--) if (source.steps[j].bound && !source.steps[j].bound.when) return fill(W.madeBy, { step: s.name, call: source.steps[j].name });
    return fill(W.leftBy, { step: s.name });
  }
  return '';
}

/** Where two values differ, by path, a few at most: never what either holds. @param {any} a @param {any} b @param {string} [at] @returns {string[]} */
export function differsAt(a, b, at = '') {
  if (canonical(a) === canonical(b)) return [];
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.flatMap((x, i) => differsAt(x, b[i], `${at}[${i}]`)).slice(0, W.paths);
  if (object(a) && object(b)) return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differsAt(a[k], b[k], at ? `${at}.${k}` : k)).slice(0, W.paths);
  return [at || 'returns'];
}

/** An answer put where its step reads it. @param {Record<string, any>} answers @param {string[]} names @param {any} value */
function answer(answers, names, value) {
  let at = answers;
  for (const name of names.slice(0, -1)) at = (at[name] ??= { answers: {} }).answers;
  at[names[names.length - 1]] = value;
}

/**
 * The draft with every answer its run takes: the page's own by rule, the model's where only it could say, and the steps that run with neither.
 * A step with none is passed with something of its own, so that all that are missing are found at once.
 * @param {any} view @param {any} own @param {string} kind @param {Map<string, number>} written the objects the model wrote out, by their number
 * @returns {{ answers: Record<string, any>, stood: Record<string, any>, missing: string[], stuck: { step: string, why: string } | null }} stuck: a step that cannot take what the draft gives it;
 *   stood: the answers as the draft gave them, without those the page put in to find every one that is missing
 */
export function answered(view, own, kind, written) {
  const { source, world, kernel, kernels } = view, said = own.answers, at = new Map(source.steps.map((/** @type {any} */ s, /** @type {number} */ i) => [s.name, i]));
  /** @type {Record<string, any>} */ const answers = {}, stood = {};
  /** @type {string[]} */ const missing = [], done = new Set();
  const seen = { kept: new Map(), fields: new Map(), called: false };
  // Each step is answered once at most, so a circuit with more steps than the usual bound is still answered whole.
  for (let k = 0; k <= Math.max(W.steps, source.steps.length); k++) {
    const run = fixtureRunOf(source, { given: own.given, answers, expect: null }, { world, kernel, kernels });
    if (!run.caught) return { answers, stood, missing, stuck: null };
    const { names, caught, last } = stoppedAt(run), name = names.join('/'), why = caught.errors.map((/** @type {any} */ e) => e.message).filter(Boolean).join('; ');
    // An answer its host would not give is as good as none; past one that is missing, what stops the run is that one.
    if (caught.side !== 'unmocked' || done.has(name)) {
      if (caught.side === 'answer' && !missing.includes(name)) missing.push(name);
      return { answers, stood, missing, stuck: missing.length ? null : { step: name, why: before(source, names[0]) ? `${why}. ${before(source, names[0])}` : why } };
    }
    done.add(name);
    if (kind !== 'controller') {
      const told = said[name], n = last.each ? last.calls.length : 0, whole = !last.each ? told !== undefined : Array.isArray(told) && told.length >= n;
      if (!whole) missing.push(name); else answer(stood, names, told);
      answer(answers, names, whole ? told : last.each ? last.calls.map((/** @type {any} */ _, /** @type {number} */ i) => (Array.isArray(told) ? told[i] : undefined) ?? {}) : {});
      continue;
    }
    const i = at.get(name), step = source.steps[i], q = last.calls?.[0]?.request;
    const told = passable(said[name], written), called = seen.called, ruled = byRule(step, i, q, seen);
    const v = ruled === undefined || (called && told !== undefined && ['take', 'read'].includes(q.action)) ? told : ruled;
    if (v === undefined) missing.push(name); else stood[name] = wrapped(step.provider, v);
    answers[name] = wrapped(step.provider, v === undefined ? { ref: 2 * MADE + i } : v);
  }
  return { answers, stood, missing, stuck: null };
}

/** @param {any} question @param {string} kind @param {boolean} whole returns is all the last step gives @param {string[]} lineage @param {any} again the last reply, and what was wrong with it */
function admissionOf(question, kind, whole, lineage, again) {
  const asks = again && [again.reply === null ? W.cutOff : again.steps.length ? fill(W.missing, { steps: again.steps.join(', ') }) : again.stuck ? fill(W.stopped, again.stuck) : again.fields.length ? fill(W.partial, { fields: again.fields.join(', ') }) : again.refused ? W.refused : again.differs?.length ? fill(W.recompute, { paths: again.differs.join(', ') }) : W.malformed,
    ...(again.unknown?.length ? [fill(W.unknown, { keys: again.unknown.join(', '), steps: question.answerUnder?.join(', ') ?? '' })] : [])].join(' ');
  return questionFor(W.command, lineage, [
    { role: 'system', content: [kind === 'published' ? W.published : W.instruction, ...(kind === 'controller' ? [W.values, W.controller] : kind === 'written' ? [W.plain, ...(whole ? [W.whole] : [])] : [])].join('\n\n') },
    { role: 'user', content: JSON.stringify(question) },
    ...(again ? [{ role: 'user', content: again.reply === null ? asks : `${asks}\n${JSON.stringify(again.reply)}` }] : []),
  ], question.circuit);
}

/**
 * The answers the model gave under a name no step has, where that name is the one thing a single step calls: the provider it was told the step
 * calls. Each is taken as that step's. The rest are said back to it. @param {Record<string, any>} said @param {{ name: string, step: any }[]} every
 */
function underSteps(said, every) {
  const names = new Set(every.map(({ name }) => name)), answers = /** @type {Record<string, any>} */ ({}), unknown = /** @type {string[]} */ ([]);
  for (const [key, value] of Object.entries(said)) {
    if (names.has(key)) { answers[key] = value; continue; }
    const by = every.filter(({ step }) => step.provider === key || step.calls === key);
    if (by.length === 1 && !(by[0].name in said)) answers[by[0].name] = value; else unknown.push(key);
  }
  return { answers, unknown };
}

/**
 * Each ask, as the board shows it while it goes: the run it is, what the model read, what it answered, what the page found when it ran the
 * draft, and the draft as it stood (check), which the board plays on the circuit.
 * told: the instruction the model was given; read: the question and what it was told since; reply: what it proposed, as it came.
 * @typedef {{ n: number, state: 'asking' | 'answered' | 'failed', run: string | null, ms: number | null, told: string, read: string, reply: string | null, verdict: string, check: any }} Ask
 */

/**
 * @param {{ view: any, scope: any, context?: any, ask: (admission: any, watch: { admitted: (run: string) => void }) => Promise<any>, current?: () => boolean, say?: (words: string) => void, observe?: (asks: Ask[]) => void }} o
 * @returns {Promise<{ drafts?: any[], error?: string, run?: string | null, asks?: Ask[] }>}
 */
export async function draftFixtures({ view, scope, context = {}, ask, current = () => true, say = () => {}, observe = () => {} }) {
  const source = view.source, kind = kindOf(view, !!context.reading?.controller), ending = endingOf(source, kind), V = W.verdict;
  if (source.unread?.length) return { error: fill(W.unread, { steps: source.unread.join(', ') }) };
  const question = questionOf(view, context), sent = JSON.stringify(question), every = stepsOf(source, view.world ?? {});
  if (holdsCredential(question.code ?? sent)) return { error: W.private };
  if (sent.length > W.maxCharacters) return { error: W.large };
  /** @type {string[]} */ const lineage = [];
  /** @type {Ask[]} */ const asks = [];
  let again = /** @type {any} */ (null), left = /** @type {string[]} */ ([]);
  say(kind === 'published' ? W.readingSteps : W.readingCode);
  for (let round = 0; round < W.rounds; round++) {
    const admission = admissionOf(question, kind, ending.whole, lineage, again), messages = admission.input.modelRequest.interaction.messages;
    /** @type {Ask} */ const one = { n: round + 1, state: 'asking', run: null, ms: null, told: messages[0].content, read: messages.slice(1).map((/** @type {any} */ m) => m.content).join('\n\n'), reply: null, verdict: '', check: null };
    asks.push(one);
    observe(asks);
    const began = Date.now(), r = await ask(admission, { admitted: (run) => { one.run = run; observe(asks); } });
    if (!current()) return {};
    const reply = modelReply(r?.output, admission, W.outcome), run = r?.runId ?? null;
    Object.assign(one, { run: run ?? one.run, ms: Date.now() - began, reply: replyText(r?.output, W.outcome) });
    if (run) lineage.push(run);
    if (reply === undefined) { Object.assign(one, { state: 'failed', verdict: fill(V.none, { code: r?.code ?? '' }) }); observe(asks); return { error: W.unanswered, run, asks }; }
    one.state = 'answered';
    left = [];
    again = { reply, steps: left, stuck: null, fields: [], refused: false, unknown: [], differs: /** @type {string[]} */ ([]) };
    const lacks = ['given', 'answers', 'outcome', 'returns'].filter((k) => !object(reply) || !(k in reply) || (['given', 'answers'].includes(k) && !object(reply[k])));
    if (reply === null) one.verdict = V.cutOff;
    else if (lacks.length) one.verdict = fill(V.lacks, { fields: lacks.join(', ') });
    else {
      const { answers: said, unknown } = underSteps(reply.answers, every);
      again.unknown = unknown;
      const own = { given: reply.given, answers: said }, written = new Map(), { answers, stood, missing, stuck } = answered(view, own, kind, written);
      const returns = kind === 'controller' ? passable(reply.returns, written) : reply.returns;
      // The draft as it stood, run on the circuit as the board runs a fixture: it stops where an answer is missing.
      one.check = { label: fill(W.checked, { n: one.n }), given: own.given, answers: stood, expect: { outcome: reply.outcome, ...(returns === undefined ? {} : { response: ending.form(returns) }) } };
      left.push(...missing);
      again.stuck = stuck;
      const unnamed = unknown.length ? ' ' + fill(V.unknown, { keys: unknown.join(', ') }) : '';
      if (missing.length) one.verdict = fill(V.missing, { steps: missing.join(', ') }) + unnamed;
      else if (stuck) one.verdict = fill(V.stuck, stuck);
      else if (ending.fields.length && !(object(returns) && ending.fields.every((k) => k in returns))) { again.fields = ending.fields; one.verdict = fill(V.partial, { fields: ending.fields.join(', ') }); }
      else {
        const response = ending.form(returns);
        // A refusal or an empty answer proves nothing, so a draft that ends in one is asked for again.
        again.refused = unsuccessful(response);
        if (again.refused) one.verdict = V.refused;
        else {
          // The circuit and its definition are the board's own: the model names neither.
          try {
            const drafts = agentDrafts(view, scope, { scenario: scope.scenario, definition: scope.definition, fixtures: [{ given: own.given, answers, expect: { outcome: reply.outcome, response } }] });
            // What it expects is checked against what its own answers give, by place only: it is told where it differs, never what is there.
            const ran = fixtureRunOf(source, { given: own.given, answers, expect: null }, { world: view.world, kernel: view.kernel, kernels: view.kernels });
            again.differs = ran.caught ? [] : differsAt(response, ran.result);
            if (ran.outcome && ran.outcome !== reply.outcome) again.differs.unshift('outcome');
            if (again.differs.length && round < W.rounds - 1) one.verdict = fill(V.differs, { paths: again.differs.join(', ') });
            else {
              Object.assign(one, { verdict: again.differs.length ? fill(V.differsKept, { paths: again.differs.join(', ') }) : V.held, check: null });
              observe(asks);
              return { drafts, run, asks };
            }
          } catch (error) { one.verdict = fill(V.rejected, { why: error instanceof Error ? error.message : String(error) }); }
        }
      }
    }
    observe(asks);
    say(`${one.verdict} ${W.asking}`);
  }
  return { error: left.length ? fill(W.unfinished, { steps: left.slice(0, 3).join(', ') }) : again?.stuck ? fill(W.stops, again.stuck) : again?.refused ? W.onlyRefused : W.unanswered, run: lineage.at(-1) ?? null, asks };
}
