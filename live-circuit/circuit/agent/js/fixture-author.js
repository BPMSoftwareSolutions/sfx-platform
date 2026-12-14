// @ts-check
/**
 * A fixture for a circuit the rules wrote from one of the console's own files. The circuit stands only in this page, so no agent could look it
 * up by its name: the model is given the circuit's steps and the function's own lines, and says what has to be decided: an input, what the
 * page holds where a step asks for it, and what the function returns, read off the code.
 *
 * What follows from a step itself is not asked for. In a page controller a value kept is the value kept, an object a step makes is its own,
 * and a field written is read back as it was written (kernel/js/controller.js answers them so), unless a function called in between changed
 * it, which only the model could say. Those answers, and the form every answer takes, are the page's: byRule and wrapped.
 *
 * The kernel decides the rest. The draft is run here on its own answers to see that each step that runs has one, and the model is told only
 * which steps still need one: never what the circuit answered, so that a fixture that holds says something. Nothing is admitted without the
 * person's press, and nothing is sent when a line could hold a credential.
 *
 *   questionOf(source, original, controller)   what the model reads of one circuit
 *   draftFixtures({ … })                       the drafts the board adds, or why there are none
 */
import { canonical, sha256 } from '../../sej/js/declaration.js';
import { agentDrafts } from '../../sej/js/fixture-drafts.js';
import { fixtureRunOf } from '../../sej/js/from-sej.js';
import { fill } from '../../sej/js/model.js';
import { hostAdmissionOf, RUNS } from '../../workbench/js/runs.js';
import { W } from './data.js';
import { modelReply, originalsOf, privateQuestion } from './frontend-loop.js';

/** An expression as a person would say it: what it reads, what it compares and what it gives. @param {any} x @returns {string} */
export function saidOf(x) {
  if (x === null || typeof x !== 'object') return JSON.stringify(x) ?? 'null';
  if (Array.isArray(x)) return `[${x.map(saidOf).join(', ')}]`;
  const members = (/** @type {Record<string, any>} */ o) => Object.entries(o).map(([k, v]) => `${k}: ${saidOf(v)}`).join(', ');
  switch (x.op) {
    case undefined: return `{${members(x)}}`;
    case 'literal': return JSON.stringify(x.value) ?? 'null';
    case 'path': return [x.from, x.path].filter(Boolean).join('.') || 'input';
    case 'if': return `(${saidOf(x.when)} ? ${saidOf(x.then)} : ${saidOf(x.else)})`;
    case 'structural-equals': case 'equals': return `(${saidOf(x.left)} = ${saidOf(x.right)})`;
    case 'object': return `{${members(x.fields)}}`;
    case 'array': return `[${x.items.map(saidOf).join(', ')}]`;
    default: { const { op, ...rest } = x; return `${op}(${members(rest)})`; }
  }
}

/** The lines a circuit was written from: its own port's where the file is a page controller, else its function's. @param {any} doc @param {string} id @param {string | null} code */
export function writtenFrom(doc, id, code) {
  const trace = doc?.trace?.[id];
  if (!code || !trace) return null;
  const port = Object.entries(doc.ports ?? {}).find(([, p]) => p.source === id)?.[0], span = port && doc.entries?.[port];
  const original = originalsOf(code, span ? [span] : doc.members ?? [], { [id]: trace })[id];
  return original.lines.length ? original : null;
}

const object = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v);
const ABSENT = { absent: true };
/** The objects the steps make are numbered apart from any the model names. */
const MADE = 1000;
const MAKES = new Set(['list', 'record', 'create', 'construct', 'bind', 'pattern', 'predicate', 'imported']);
/** What a step asks, where its request says it outright: the action of a page controller's step. @param {any} step */
const actionOf = (step) => { const a = step.expression?.fields?.action; return typeof a === 'string' ? a : a?.value ?? null; };
/** What the page answers itself for a step of a page controller, as the model is told it. @param {any} step @param {number} i */
function ruledWords(step, i) {
  const F = W.frontend.fixture.ruled, action = actionOf(step);
  if (step.provider === 'embody') return MAKES.has(action) ? fill(F.makes, { ref: MADE + i }) : F[/** @type {keyof typeof F} */ (action)] ?? '';
  if (step.provider === 'timer') return F.timer;
  if (step.provider === 'stream' || (step.provider === 'exchange' && step.expression?.fields?.operation !== 'await')) return fill(F.makes, { ref: MADE + i });
  return '';
}

/** @param {any} source @param {{ text: string, lines: number[] } | null} original @param {boolean} [controller] @param {Record<string, any>} [hosts] each host's answer contract, where a step is answered in it */
export function questionOf(source, original, controller = false, hosts = {}) {
  const steps = source.steps.map((/** @type {any} */ s, /** @type {number} */ i) => {
    const by = controller && s.provider ? ruledWords(s, i) : '';
    return `${s.name}${s.provider ? ` [${s.provider}]` : ''}${s.when ? ` only if ${saidOf(s.when)}` : ''}: ${s.expression ? saidOf(s.expression) : s.runs ?? s.statement?.language ?? ''}${by ? ` -- ${by}` : ''}`;
  });
  const used = [...new Set(source.steps.map((/** @type {any} */ s) => s.provider).filter(Boolean))];
  return {
    circuit: source.id, does: source.intent ?? '',
    takes: source.given.map((/** @type {any} */ g) => ({ name: g.name, ...(g.type ? { type: g.type } : {}) })),
    steps, ends: source.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification, when: saidOf(o.when) })),
    ...(controller || !used.length ? {} : { answers: Object.fromEntries(used.map((p) => [p, hosts[/** @type {string} */ (p)] ?? {}])) }),
    ...(original ? { code: original.text } : {}),
  };
}

/**
 * What a circuit's last step gives, from what the function returns: a page controller says whether it failed, a function puts its value in one
 * field, and a class's method gives the whole of what it leaves, which the model then writes field by field.
 * @param {any} source @param {boolean} controller @returns {{ form: (v: any) => any, whole: boolean, fields: string[] }}
 */
function endingOf(source, controller) {
  if (controller) return { form: (v) => ({ failed: false, value: v }), whole: false, fields: [] };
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
/** Steps that call nothing: what an earlier step kept or wrote stands after them. */
const QUIET = new Set(['take', 'keep', 'read', 'write', 'list', 'record', 'bind', 'pattern', 'predicate', 'imported']);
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
    case 'each': return ABSENT;
    default: return MAKES.has(q.action) ? made : undefined;
  }
}

/**
 * The draft with every answer its run takes: the page's own by rule, the model's where only it could say, and the steps that run with neither.
 * A step with none is passed with an object of its own, so that all that are missing are found at once.
 * @param {any} view @param {any} own @param {boolean} controller @returns {{ answers: Record<string, any>, missing: string[], stuck: { step: string, why: string } | null }} stuck: a step that cannot take what the draft gives it
 */
function answered(view, own, controller) {
  const { source, world, kernel, kernels } = view, said = own.answers, at = new Map(source.steps.map((/** @type {any} */ s, /** @type {number} */ i) => [s.name, i]));
  /** @type {Record<string, any>} */ const answers = {};
  /** @type {string[]} */ const missing = [];
  const seen = { kept: new Map(), fields: new Map(), called: false };
  for (let k = 0; k <= source.steps.length; k++) {
    const run = fixtureRunOf(source, { given: own.given, answers, expect: null }, { world, kernel, kernels }), caught = run.caught;
    if (!caught) return { answers, missing, stuck: null };
    const { step: name, side } = caught, i = at.get(name), step = source.steps[i ?? -1], q = run.steps.at(-1)?.calls?.[0]?.request;
    // An answer its host would not give is as good as none; past one that is missing, what stops the run is that one.
    if (side !== 'unmocked' || name in answers || i === undefined) {
      if (side === 'answer' && !missing.includes(name)) missing.push(name);
      return { answers, missing, stuck: missing.length ? null : { step: name, why: caught.errors.map((/** @type {any} */ e) => e.message).filter(Boolean).join('; ') } };
    }
    if (!controller) {
      if (said[name] === undefined) return { answers, missing: [name], stuck: null };
      answers[name] = said[name];
      continue;
    }
    const told = said[name], sound = passed(told) || (object(told) && Object.keys(told).length === 1 && passed(told.throws ?? {})) ? told : undefined;
    const called = seen.called, ruled = byRule(step, i, q, seen), v = ruled === undefined || (called && sound !== undefined && ['take', 'read'].includes(q.action)) ? sound : ruled;
    if (v === undefined) missing.push(name);
    answers[name] = wrapped(step.provider, v === undefined ? { ref: 2 * MADE + i } : v);
  }
  return { answers, missing, stuck: null };
}

/** @param {any} question @param {boolean} controller @param {boolean} whole returns is all the last step gives @param {string[]} lineage @param {any} again the last reply, the steps it left without an answer, and the one that could not take what it was given */
function admissionOf(question, controller, whole, lineage, again) {
  const role = W.frontend.dock.round, F = W.frontend.fixture;
  const messages = [
    { role: 'system', content: [F.instruction, ...(controller ? [F.values, F.controller] : [F.plain, ...(whole ? [F.whole] : [])])].join('\n\n') },
    { role: 'user', content: JSON.stringify(question) },
    ...(again ? [{ role: 'user', content: `${again.steps.length ? fill(F.missing, { steps: again.steps.join(', ') }) : again.stuck ? fill(F.stopped, again.stuck) : again.fields.length ? fill(F.partial, { fields: again.fields.join(', ') }) : F.malformed}\n${JSON.stringify(again.reply ?? null)}` }] : []),
  ];
  const requestId = sha256(canonical({ circuit: question.circuit, lineage, messages }));
  return hostAdmissionOf(role.capability, RUNS.namespace, { requestId, requestLineage: [...lineage], modelRequest: { interaction: { messages }, responsePolicy: { format: 'json', temperature: 0 } } });
}

/**
 * @param {{ view: any, scope: any, original: { text: string, lines: number[] } | null, controller?: boolean, hosts?: Record<string, any>, ask: (admission: any) => Promise<any>, current?: () => boolean, say?: (words: string) => void }} o
 * @returns {Promise<{ drafts?: any[], error?: string, run?: string | null }>}
 */
export async function draftFixtures({ view, scope, original, controller = false, hosts = {}, ask, current = () => true, say = () => {} }) {
  const F = W.frontend.fixture, source = view.source, ending = endingOf(source, controller), question = questionOf(source, original, controller, hosts);
  if (privateQuestion(question, {}, original ? { [source.id]: original } : undefined)) return { error: F.private };
  if (JSON.stringify(question).length > F.maxCharacters) return { error: F.large };
  /** @type {string[]} */ const lineage = [];
  let again = /** @type {any} */ (null), left = /** @type {string[]} */ ([]);
  say(F.reading);
  for (let round = 0; round < F.rounds; round++) {
    const admission = admissionOf(question, controller, ending.whole, lineage, again), r = await ask(admission);
    if (!current()) return {};
    const reply = modelReply(r?.output, admission), run = r?.runId ?? null;
    if (run) lineage.push(run);
    if (reply === undefined) return { error: F.unanswered, run };
    left = [];
    again = { reply, steps: left, stuck: null, fields: [] };
    if (object(reply) && object(reply.given ?? {}) && object(reply.answers ?? {}) && 'returns' in reply && (!controller || passed(reply.returns))) {
      const own = { given: reply.given ?? {}, answers: reply.answers ?? {} }, { answers, missing, stuck } = answered(view, own, controller);
      left.push(...missing);
      again.stuck = stuck;
      if (ending.fields.length && !(object(reply.returns) && ending.fields.every((k) => k in reply.returns))) again.fields = ending.fields;
      else if (!stuck && !missing.length) {
        const response = ending.form(reply.returns);
        // The circuit and its definition are the board's own: the model names neither.
        try { return { drafts: agentDrafts(view, scope, { scenario: scope.scenario, definition: scope.definition, fixtures: [{ given: own.given, answers, expect: { outcome: reply.outcome, response } }] }), run }; } catch { /* not in the form the board takes */ }
      }
    }
    say(left.length ? fill(F.again, { steps: left.slice(0, 3).join(', ') + (left.length > 3 ? '…' : '') }) : again.stuck ? fill(F.refit, again.stuck) : F.reshape);
  }
  return { error: left.length ? fill(F.unfinished, { steps: left.slice(0, 3).join(', ') }) : again?.stuck ? fill(F.stops, again.stuck) : F.unanswered, run: lineage.at(-1) ?? null };
}
