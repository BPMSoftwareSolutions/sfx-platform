// @ts-check
/**
 * A circuit's SEJ written in a language, and an edited expression read back into SEJ, by the language's profile and never by a model: the
 * language projector's rule and the expression reader's, the same for every circuit and for every language a profile is written for.
 *
 * Circuit maintenance's js/expression.js, taken as sfx-platform's own at the revision the adoption commit names (the resolution design's
 * 1e3cfd13), and the one every IDE of the application uses (docs/scenario-driven-architecture.md, "Every IDE holds the same experience
 * contracts"). Two departures from the design's copy: kept() wraps an integer to the profile's bits in two's complement, by BigInt, where
 * the design's wraps through floating point and loses every small value at 64 bits (sej/expression.test.mjs); and the type a schema's
 * value holds, exported at 1e3cfd13 for the adapter generator as typeIn, is typeOfSchema here, since every page's typeIn types text into
 * a field and no page module defines an engine function's name (agent/spec.test.mjs).
 *
 * A profile is data (a design's language-profile contract): how a circuit's file is laid out as code that compiles and runs (a type for
 * its request, each provider's answer and its own answer, from their contracts; a field for each port it calls; its entry, with a line for
 * each step's call under its condition and a line for each outcome's condition), how a path is read (a given field, a step's answer, each
 * member, null-safe where a step may answer nothing), how literals are written, and the forms: each a pattern over SEJ, the source it is
 * written as, its precedence and the least precedence each part takes. The same forms write SEJ as source and read source back as SEJ, so
 * an expression nobody edits reads back to the SEJ it came from. A construct no form writes is refused where it stands, never
 * approximated. What a profile writes is proven by running it: compiled and run natively on every fixture beside its kernel, and every
 * expression read back to its SEJ (sidefx-deterministic-scenario-resolution/scripts/prove).
 *
 * The language's own values are worked out by the profile's own rules (its numbers: how many bits an integer holds and how it divides),
 * and the kernel's by SEJ's evaluator, so the two can be compared node by node: the first node, in the order a run evaluates them, whose
 * value differs while every part of it agrees, is where the languages part.
 *
 *   projectCircuit(src, profile)                    { file, text, ranges: [{ pointer, from, to }], calls }: every expression's range by its SEJ
 *                                                   pointer, and what a host calls the file by (its type, entry, request, ports and methods)
 *   projectAt(src, profile, pointer)                the source the profile writes the expression at a pointer as
 *   readExpression(text, profile, src, pointer)     { sej, tree } or { refused: { code, from, to, name } }: an edited expression read into SEJ
 *   firstDifference(tree, sej, profile, scope)      { pointer, native, sej } where the language's value and the kernel's first part, or null
 *   valueOf(tree, profile, scope)                   the expression's value by the language's own rules
 *   rangesOfTree(tree)                              where each node of a read draft stands in its text, by its pointer
 *
 * The research that asked for it, 2026-12-23: "Language providers project that meaning into the engineer's preferred language and translate
 * supported edits back into SEJ." And: "An unsupported construct should produce a precise diagnostic. The engineer should never receive a
 * silently approximated circuit."
 */
import { preview } from './sej.js';

// ------------------------------------------------------------------ names, paths and contracts

/** An id's words. @param {string} id */
const wordsOf = (id) => String(id).split(/[^A-Za-z0-9]+|(?<=[a-z0-9])(?=[A-Z])/).filter(Boolean).map((w) => w.toLowerCase());
/** An id in the case a profile names. @param {string} id @param {string} kase */
export function cased(id, kase) {
  const w = wordsOf(id), up = (/** @type {string} */ x) => x.charAt(0).toUpperCase() + x.slice(1);
  if (kase === 'pascal') return w.map(up).join('');
  if (kase === 'camel') return w.map((x, i) => (i ? up(x) : x)).join('');
  if (kase === 'snake') return w.join('_');
  return id;
}
/** A template filled. @param {string} t @param {Record<string, any>} v */
const fill = (t, v) => t.replace(/\{([A-Za-z.]+)\}/g, (m, k) => (k in v ? String(v[k]) : m));
/** A JSON pointer token. @param {string} k */
const token = (k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1');
/** The node at a pointer: a JSON pointer, where a list's member may be named by its name or id as well as its place (/steps/decide/expression). @param {any} x @param {string} p */
export function nodeAt(x, p) {
  let at = x;
  for (const t of p.split('/').slice(1)) {
    const k = t.replace(/~1/g, '/').replace(/~0/g, '~');
    at = Array.isArray(at) && !/^\d+$/.test(k) ? at.find((/** @type {any} */ m) => m?.name === k || m?.id === k) : at?.[k];
  }
  return at;
}
/** A path's contract: the bound port's answer field for a step's, the given's own schema for the input's. @param {any} src @param {string[]} segs */
function schemaOf(src, segs) {
  const [head, ...rest] = segs, step = (src.steps ?? []).find((/** @type {any} */ s) => s.name === head);
  let s = step ? (src.providers ?? []).find((/** @type {any} */ p) => p.id === step.provider)?.answer ?? null : (src.given ?? []).find((/** @type {any} */ g) => g.name === head)?.schema ?? null;
  for (const k of rest) s = s?.properties?.[k] ?? null;
  return s;
}
/** The contract a pointer's expression must answer: a condition answers a boolean, a field what its port's request contract says. @param {any} src @param {string} pointer */
function wantOf(src, pointer) {
  const [, part, id, ...rest] = pointer.split('/');
  // Only the place itself takes a type: a condition, an outcome's condition, a field its contract declares. A part inside one takes what
  // its form takes, and the form checks that.
  if ((part === 'outcomes' || part === 'steps') && rest.length === 1 && rest[0] === 'when') return { type: 'boolean', nullable: false };
  if (part !== 'steps' || rest[0] !== 'expression' || rest[1] !== 'fields' || rest.length !== 3) return null;
  const step = src.steps.find((/** @type {any} */ s) => s.name === id), port = (src.providers ?? []).find((/** @type {any} */ p) => p.id === step?.provider);
  const s = port?.request?.properties?.[rest[2]] ?? src.answer?.properties?.[rest[2]] ?? null;
  return s ? typeOfSchema(s) : null;
}
/** The step a pointer's expression is evaluated at: a step's request reads only the answers before it; a condition reads them all. @param {any} src @param {string} pointer */
function stepsBefore(src, pointer) {
  const [, part, id] = pointer.split('/'), at = src.steps.findIndex((/** @type {any} */ s) => s.name === id);
  return part === 'steps' && at >= 0 ? src.steps.slice(0, at) : src.steps;
}

// ------------------------------------------------------------------ forms

/** Does a node match a form's pattern, every key the pattern names equal or matching in turn. @param {any} pat @param {any} x @returns {boolean} */
function matches(pat, x) {
  if (pat === null || typeof pat !== 'object') return pat === x;
  if (x === null || typeof x !== 'object') return false;
  return Object.keys(pat).every((k) => matches(pat[k], x[k]));
}
/** A form's source split into its parts: each placeholder (a part of the SEJ, by its dotted path) and each piece of text between. @param {string} form */
const partsOf = (form) => form.split(/(\{[A-Za-z.]+\})/).filter(Boolean).map((p) => (/^\{[A-Za-z.]+\}$/.test(p) ? { arg: p.slice(1, -1) } : { text: p }));
/** A dotted path into a node. @param {any} x @param {string} path */
const at = (x, path) => path.split('.').reduce((v, k) => v?.[k], x);
/** The pointer a dotted path is at, from a node's. @param {string} base @param {string} path */
const below = (base, path) => `${base}/${path.split('.').map(token).join('/')}`;

/** The form a profile writes a node in: the first whose pattern it matches and whose every part it holds. @param {any} profile @param {any} x */
const formOf = (profile, x) => profile.forms.find((/** @type {any} */ f) => f.project !== false && matches(f.match, x) && partsOf(f.form).every((p) => !p.arg || at(x, p.arg) !== undefined)) ?? null;

// ------------------------------------------------------------------ types, from the contracts

/** The type a schema's value holds and whether it may be null: a list of types names its one non-null type and null. @param {any} s */
export function typeOfSchema(s) {
  if (!s || typeof s !== 'object') return { type: 'object', nullable: true };
  const ts = [s.type].flat().filter(Boolean), one = ts.find((t) => t !== 'null');
  const type = one ?? (Array.isArray(s.enum) && s.enum.every((/** @type {any} */ v) => typeof v === 'string') ? 'string' : s.const !== undefined ? typeof s.const : 'object');
  return { type, nullable: ts.includes('null') };
}
/** A condition as the key a guard is kept by. @param {any} x */
const keyOf = (x) => JSON.stringify(x);
/** A literal's type. @param {any} v */
const literalType = (v) => (v === null ? 'null' : typeof v === 'boolean' ? 'boolean' : typeof v === 'string' ? 'string' : Number.isInteger(v) ? 'integer' : 'number');
/**
 * What a path holds where it is read: a given field's type, a provider's answer member by its contract, a step written in SEJ by its own
 * expression. A step run under a condition holds nothing where that condition isn't known to hold, so it may be null there; inside the
 * branch its condition chose (a guard) it holds its answer. @param {any} src @param {string} path @param {string[]} guards
 * @returns {{ type: string, nullable: boolean, skipped: boolean }}
 */
function pathTypeOf(src, path, guards) {
  const [head, ...rest] = String(path).split('.');
  const step = (src.steps ?? []).find((/** @type {any} */ s) => s.name === head);
  if (!step) {
    const g = (src.given ?? []).find((/** @type {any} */ x) => x.name === head);
    let s = g?.schema ?? (g?.type ? { type: g.type } : null);
    for (const k of rest) s = s?.properties?.[k] ?? null;
    const t = typeOfSchema(s);
    return { ...t, nullable: t.nullable || g?.required === false, skipped: false };
  }
  const skipped = !!step.when && !guards.includes(keyOf(step.when));
  if (step.provider) {
    let s = (src.providers ?? []).find((/** @type {any} */ p) => p.id === step.provider)?.answer ?? null;
    if (!rest.length) return { type: 'object', nullable: skipped, skipped };
    for (const k of rest) s = s?.properties?.[k] ?? null;
    const t = typeOfSchema(s);
    return { ...t, nullable: t.nullable || skipped, skipped };
  }
  let e = step.expression;
  for (const k of rest) e = e?.op === 'object' ? e.fields?.[k] : undefined;
  if (e === undefined) return { type: 'object', nullable: true, skipped };
  const t = sejTypeOf(src, e, []);
  return { ...t, nullable: t.nullable || skipped, skipped };
}
/** An SEJ node's type where it stands, by its contracts. @param {any} src @param {any} x @param {string[]} guards @returns {{ type: string, nullable: boolean }} */
function sejTypeOf(src, x, guards) {
  if (x?.op === 'literal') return { type: literalType(x.value), nullable: x.value === null };
  if (x?.op === 'path') { const { type, nullable } = pathTypeOf(src, x.path, guards); return { type, nullable }; }
  if (['equals', 'structural-equals', 'greater-than', 'includes', 'some', 'every'].includes(x?.op)) return { type: 'boolean', nullable: false };
  if (['add', 'subtract', 'multiply', 'divide', 'modulo'].includes(x?.op)) {
    const a = sejTypeOf(src, x.left, guards), b = sejTypeOf(src, x.right, guards);
    return { type: a.type === 'integer' && b.type === 'integer' && x.op !== 'divide' ? 'integer' : 'number', nullable: a.nullable || b.nullable };
  }
  if (x?.op === 'if') {
    const a = sejTypeOf(src, x.then, [...guards, keyOf(x.when)]), b = sejTypeOf(src, x.else, guards);
    return { type: a.type === 'null' ? b.type : a.type, nullable: a.nullable || b.nullable };
  }
  return { type: 'object', nullable: x?.op !== 'object' };
}
/** A type as the profile writes it: its own name, or its nullable name where it may be null. @param {any} profile @param {{ type: string, nullable: boolean }} t */
function typeText(profile, t) {
  const name = profile.types[t.type] ?? profile.types.object;
  if (!t.nullable) return name;
  const n = profile.nullable;
  return typeof n === 'string' ? fill(n, { type: name }) : n?.[t.type] ?? name;
}

// ------------------------------------------------------------------ writing SEJ as source

/** A literal as the profile writes it, or null where the profile writes none. @param {any} profile @param {any} v */
function literalText(profile, v) {
  const L = profile.literals;
  if (v === true) return L.true; if (v === false) return L.false; if (v === null) return L.null;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  if (typeof v === 'string') return fill(L.string, { value: v.replace(/\\/g, '\\\\').replace(/"/g, '\\"') });
  return null;
}
/** A root or member's name as the profile writes it. @param {any} profile @param {string} name @param {string} as */
const nameOf = (profile, name, as) => cased(name, profile.names[as] ?? profile.names.member);
/**
 * A path as the profile reads it: a given field from the input, else a step's answer, then each member. A member of a step that may hold
 * nothing is read safely (the profile's nullable form) where null is a value the reading takes, so it answers null as SEJ's path does;
 * where the reading refuses null (a comparison of order, arithmetic) the plain read fails as SEJ's evaluation does.
 * @param {any} profile @param {any} src @param {string} path @param {string[]} guards @param {boolean} tolerant
 * @returns {{ text: string, prec: number }}
 */
function pathText(profile, src, path, guards, tolerant) {
  const [head, ...rest] = path.split('.'), P = profile.path;
  const given = (src.given ?? []).some((/** @type {any} */ g) => g.name === head) && !(src.steps ?? []).some((/** @type {any} */ s) => s.name === head);
  let text = fill(given ? P.given : P.step, { name: nameOf(profile, head, given ? 'member' : 'step') }), prec = profile.atom;
  // A step run under a condition may answer nothing. Read where it may be null and the place tolerates null, it is read null-safe; read
  // where its own condition holds, or where nothing could follow from null, the profile's asserted read says so (C#'s !), so its compiler
  // checks what the SEJ's conditions prove.
  const conditional = rest.length > 0 && !given && (src.steps ?? []).some((/** @type {any} */ s) => s.name === head && s.when);
  const safe = conditional && tolerant && P.nullable && pathTypeOf(src, head, guards).skipped;
  const members = rest.map((m) => fill(P.member, { name: nameOf(profile, m, 'member') }));
  if (safe) return { text: fill(P.nullable, { base: text, member: members.join('') }), prec: P.nullablePrec ?? 0 };
  if (conditional && P.asserted) return { text: fill(P.asserted, { base: text, member: members.join('') }), prec };
  return { text: text + members.join(''), prec };
}
/**
 * How a profile writes a member read that may be null, or asserts its root was answered, when it writes it as an access of its own: the
 * mark that stands for the member's lead (C#'s ?. and !.) and what follows the read (JavaScript's ?? null). A profile that writes it as a
 * condition (Java's == null ? null :, Python's None if … is None else) is read as that condition and folded back into the path.
 * @param {any} profile @returns {{ access: string, after: string[] }[]}
 */
function accessesOf(profile) {
  const P = profile.path, lead = partsOf(P.member).find((p) => 'text' in p)?.text ?? '';
  return [P.nullable, P.asserted].filter(Boolean).flatMap((form) => {
    const parts = partsOf(form);
    if (parts.filter((p) => 'arg' in p && p.arg === 'base').length !== 1 || !('arg' in parts[0]) || !('text' in parts[1])) return [];
    const tail = parts.slice(3).filter((p) => 'text' in p).map((p) => /** @type {string} */ (p.text)).join('');
    return [{ access: `${/** @type {string} */ (parts[1].text)}${lead}`, after: tail.split(/\s+/).filter(Boolean) }];
  });
}
/** Does a form's guard hold for a node: any part of a type it names, or any part that may be null, and no part the null literal. @param {any} f @param {any} src @param {any} x @param {string[]} guards */
function guardHolds(f, src, x, guards) {
  const o = f.only;
  if (!o) return true;
  const args = partsOf(f.form).filter((p) => 'arg' in p).map((p) => at(x, /** @type {string} */ (p.arg)));
  if (args.some((a) => a?.op === 'literal' && a.value === null)) return false;
  const ts = args.map((a) => sejTypeOf(src, a, guards));
  return ts.some((t) => (o.types ?? []).includes(t.type)) || (o.nullable === true && ts.some((t) => t.nullable));
}
/** The parts a value may be null in and still be read: a comparison of equality, a value an `if` answers, a field of an object. @param {any} x @param {string} arg */
const tolerates = (x, arg) => (x?.op === 'equals' || x?.op === 'structural-equals') || (x?.op === 'if' && (arg === 'then' || arg === 'else'));
/**
 * An expression written in the profile's language: its text, the precedence it stands at, and every node's range by its pointer below
 * the expression's own. A node no form writes is written as the profile's opaque form, its range marked so, never edited as source.
 * @param {any} profile @param {any} src @param {any} x @param {string} [p] @param {string[]} [guards] @param {boolean} [tolerant]
 * @returns {{ text: string, prec: number, ranges: { pointer: string, from: number, to: number, opaque?: boolean }[] }}
 */
function written(profile, src, x, p = '', guards = [], tolerant = true) {
  const atom = profile.atom;
  if (x?.op === 'literal') { const t = literalText(profile, x.value); if (t != null) return { text: t, prec: atom, ranges: [{ pointer: p, from: 0, to: t.length }] }; }
  if (x?.op === 'path' && typeof x.path === 'string') { const t = pathText(profile, src, x.path, guards, tolerant); return { ...t, ranges: [{ pointer: p, from: 0, to: t.text.length }] }; }
  const f = x && typeof x === 'object' ? profile.forms.find((/** @type {any} */ g) => g.project !== false && matches(g.match, x) && partsOf(g.form).every((q) => !q.arg || at(x, q.arg) !== undefined) && guardHolds(g, src, x, guards)) ?? null : null;
  if (!f) { const t = fill(profile.opaque, { pointer: p || '/' }); return { text: t, prec: atom, ranges: [{ pointer: p, from: 0, to: t.length, opaque: true }] }; }
  let text = '';
  const ranges = /** @type {any[]} */ ([]);
  for (const part of partsOf(f.form)) {
    if ('text' in part) { text += part.text; continue; }
    const arg = /** @type {string} */ (part.arg), inner = x.op === 'if' && arg === 'then' ? [...guards, keyOf(x.when)] : guards;
    const child = written(profile, src, at(x, arg), below(p, arg), inner, tolerates(x, arg)), need = f.args?.[arg] ?? 0, wrap = child.prec < need;
    const open = wrap ? profile.group[0] : '', start = text.length + open.length;
    text += `${open}${child.text}${wrap ? profile.group[1] : ''}`;
    for (const r of child.ranges) ranges.push({ ...r, from: r.from + start, to: r.to + start });
  }
  return { text, prec: f.prec, ranges: [{ pointer: p, from: 0, to: text.length }, ...ranges] };
}
/** What is known where the expression at a pointer is read: the guards of every branch above it, and whether null is a value its reading takes. @param {any} src @param {string} pointer */
function contextAt(src, pointer) {
  const toks = pointer.split('/').slice(1).map((t) => t.replace(/~1/g, '/').replace(/~0/g, '~'));
  const guards = /** @type {string[]} */ ([]);
  let tolerant = true, i = 2;
  if (toks[0] === 'steps') { const st = (src.steps ?? []).find((/** @type {any} */ s) => s.name === toks[1]); if (st?.when && toks[2] === 'expression') guards.push(keyOf(st.when)); i = 3; }
  let x = nodeAt(src, `/${toks.slice(0, i).map(token).join('/')}`);
  for (; i < toks.length; i++) {
    const k = toks[i];
    if (x?.op === 'if' && k === 'then') guards.push(keyOf(x.when));
    // An object's field is written as a value of its own, as the projection writes it (exprPiece): the field's name under `fields` is no
    // operator's argument, so the place tolerates null as the object does. (The design's copy takes the field map for an operator here.)
    if (x?.op === 'object' && k === 'fields' && i + 1 < toks.length) { i += 1; tolerant = true; x = x.fields?.[toks[i]]; continue; }
    tolerant = x?.op === 'object' ? true : tolerates(x, k);
    x = x?.[k];
  }
  return { guards, tolerant };
}
/** The source the profile writes the expression at a pointer as. @param {any} src @param {any} profile @param {string} pointer */
export const projectAt = (src, profile, pointer) => { const c = contextAt(src, pointer); return written(profile, src, nodeAt(src, pointer), pointer, c.guards, c.tolerant).text; };

/** A piece of source and the ranges in it. @typedef {{ text: string, ranges: any[] }} Piece */
/** A template filled with text and pieces, every piece's ranges kept where it lands. @param {string} t @param {Record<string, string | Piece>} v @returns {Piece} */
function compose(t, v) {
  let text = '';
  const ranges = /** @type {any[]} */ ([]);
  for (const part of t.split(/(\{[A-Za-z.]+\})/)) {
    const k = /^\{([A-Za-z.]+)\}$/.exec(part)?.[1], val = k !== undefined && k in v ? v[k] : undefined;
    if (val === undefined) { text += part; continue; }
    if (typeof val === 'string') { text += val; continue; }
    for (const r of val.ranges) ranges.push({ ...r, from: r.from + text.length, to: r.to + text.length });
    text += val.text;
  }
  return { text, ranges };
}
/** Pieces joined by a separator. @param {Piece[]} ps @param {string} sep @returns {Piece} */
function joined(ps, sep) {
  let text = '';
  const ranges = /** @type {any[]} */ ([]);
  ps.forEach((q, i) => { if (i) text += sep; for (const r of q.ranges) ranges.push({ ...r, from: r.from + text.length, to: r.to + text.length }); text += q.text; });
  return { text, ranges };
}
/** An expression as a piece, wrapped where its place takes a higher precedence. @param {any} profile @param {any} src @param {any} x @param {string} p @param {string[]} guards @param {number} [need] @returns {Piece} */
function exprPiece(profile, src, x, p, guards, need = 0) {
  const e = written(profile, src, x, p, guards, true), wrap = e.prec < need, o = wrap ? profile.group[0] : '';
  return { text: `${o}${e.text}${wrap ? profile.group[1] : ''}`, ranges: e.ranges.map((r) => ({ ...r, from: r.from + o.length, to: r.to + o.length })) };
}
/** The types a circuit's file declares, from its contracts: its request (the given), each provider's answer and its own answer, each by its title. @param {any} src */
function recordsOf(src) {
  const out = [{ Name: 'Request', fields: (src.given ?? []).map((/** @type {any} */ g) => ({ name: g.name, t: { ...typeOfSchema(g.schema ?? { type: g.type }), nullable: typeOfSchema(g.schema ?? { type: g.type }).nullable || g.required === false } })) }];
  const ofSchema = (/** @type {any} */ s) => ({ Name: s.title, fields: Object.entries(s.properties ?? {}).map(([name, v]) => ({ name, t: typeOfSchema(v) })) });
  for (const st of src.steps ?? []) {
    const port = (src.providers ?? []).find((/** @type {any} */ q) => q.id === st.provider);
    if (port?.answer?.title && !out.some((r) => r.Name === port.answer.title)) out.push(ofSchema(port.answer));
  }
  if (src.answer?.title) out.push(ofSchema(src.answer));
  return out;
}
/** The ports a circuit calls: each provider object once, the operations it is asked for by the part of its id after the slash. @param {any} src */
const portsOf = (src) => [...new Set((src.steps ?? []).filter((/** @type {any} */ s) => s.provider && String(s.provider).includes('/')).map((/** @type {any} */ s) => String(s.provider).split('/')[0]))];

/**
 * A circuit written in the profile's language: its file name, its text and every expression's range by its SEJ pointer, laid out as the
 * profile lays a file out: the types its contracts declare, the ports it calls, a line for each step (a call to its port's operation with
 * each request field in its contract's order, under its condition where it has one; a value; the circuit's own answer constructed) and a
 * line for each outcome's condition. Nothing is written that the SEJ doesn't hold. @param {any} src @param {any} profile
 * @returns {{ file: string, text: string, ranges: { pointer: string, from: number, to: number, line: number, opaque?: boolean, step?: boolean }[], calls: any }}
 */
export function projectCircuit(src, profile) {
  const N = profile.names, S = profile.step, ports = portsOf(src), records = recordsOf(src);
  const answer = src.answer?.title ?? null, result = [...(src.steps ?? [])].reverse().find((/** @type {any} */ s) => s.expression)?.name ?? null;
  const base = {
    id: src.id, file: cased(src.id, N.file ?? N.type), Type: cased(src.id, N.type), intent: src.intent ?? '', Answer: answer ?? profile.types.object,
    result: result ? nameOf(profile, result, 'step') : literalText(profile, null) ?? '',
    ports: ports.map((q) => fill(profile.port, { Port: cased(q, N.port ?? N.type), port: cased(q, N.provider) })).join(', '),
    entry: profile.entry,
  };
  const lines = /** @type {string[]} */ ([]), ranges = /** @type {any[]} */ ([]);
  let off = 0;
  /** A line, its ranges kept where they land. @param {Piece} q @param {any} [extra] */
  const put = (q, extra = null) => {
    for (const r of q.ranges) ranges.push({ ...r, from: off + r.from, to: off + r.to, line: lines.length + 1 });
    if (extra) ranges.push({ ...extra, from: off, to: off + q.text.length, line: lines.length + 1 });
    lines.push(q.text); off += q.text.length + 1;
  };
  /** A step as one line: its call, value or construction, under its condition. @param {any} st */
  const stepLine = (st) => {
    const sp = `/steps/${token(st.name)}`, guards = st.when ? [keyOf(st.when)] : [], x = st.expression;
    const field = (/** @type {string} */ k) => exprPiece(profile, src, x.fields[k], `${sp}/expression/fields/${token(k)}`, guards);
    let value;
    if (st.provider && String(st.provider).includes('/') && x?.op === 'object') {
      const [object, operation] = String(st.provider).split('/'), port = (src.providers ?? []).find((/** @type {any} */ q) => q.id === st.provider);
      const order = Object.keys(port?.request?.properties ?? x.fields).filter((k) => k in x.fields);
      // A value that may be null handed to a parameter that takes none is converted as the profile converts one (C#'s (long)), failing where SEJ's contract would.
      const arg = (/** @type {string} */ k) => {
        const want = typeOfSchema(port?.request?.properties?.[k]), got = sejTypeOf(src, x.fields[k], guards);
        return S.coerce && port?.request?.properties?.[k] && !want.nullable && got.nullable ? compose(S.coerce, { type: typeText(profile, { type: want.type, nullable: false }), value: field(k) }) : field(k);
      };
      value = compose(S.call, { port: cased(object, N.provider), operation: cased(operation, N.operation ?? N.provider), args: joined(order.map(arg), S.separator) });
    } else if (!st.provider && x?.op === 'object' && answer && st.name === result) {
      const keys = Object.keys(src.answer.properties ?? x.fields).filter((k) => k in x.fields);
      value = compose(S.construct, { Name: answer, args: joined(keys.map(field), S.separator), pairs: joined(keys.map((k) => compose(S.pair, { name: nameOf(profile, k, 'member'), value: field(k) })), S.separator) });
    } else value = exprPiece(profile, src, x, `${sp}/expression`, guards);
    if (st.when) value = compose(S.guarded, { when: exprPiece(profile, src, st.when, `${sp}/when`, [], S.whenPrec ?? 0), call: value });
    put(compose(S.line, { step: nameOf(profile, st.name, 'step'), value }), { pointer: sp, step: true });
  };
  /** A line of the layout, or a section of it. @param {any} l @param {Record<string, string>} v */
  const lay = (l, v) => {
    if (typeof l === 'string') return put(compose(l, v));
    if (l.each === 'record') for (const r of records) {
      const fields = r.fields.map((/** @type {any} */ f) => ({ name: nameOf(profile, f.name, 'member'), type: typeText(profile, f.t) }));
      for (const t of l.lines) {
        if (typeof t === 'object' && t.each === 'field') { for (const f of fields) for (const u of t.lines) put(compose(u, { ...v, ...f })); continue; }
        lay(t, { ...v, Name: r.Name, fields: fields.map((f) => fill(profile.field, f)).join(profile.fieldSeparator ?? ', ') });
      }
    }
    else if (l.each === 'port') for (const q of ports) for (const t of l.lines) lay(t, { ...v, Port: cased(q, N.port ?? N.type), port: cased(q, N.provider) });
    else if (l.section === 'steps') for (const st of src.steps ?? []) stepLine(st);
    else if (l.section === 'outcomes') for (const o of src.outcomes ?? []) {
      const p = `/outcomes/${token(o.id)}/when`;
      for (const t of [profile.outcome].flat()) put(compose(t, { ...v, id: o.id, when: o.when === true ? { text: literalText(profile, true) ?? 'true', ranges: [] } : exprPiece(profile, src, o.when, p, []) }));
    }
  };
  for (const l of profile.layout) lay(l, base);
  // What a host calls the written file by: its type, its entry, its request, each port's type and each operation's method.
  const calls = {
    Type: base.Type, entry: profile.entry, request: records[0].Name,
    ports: ports.map((q) => ({ id: q, Type: cased(q, N.type) })),
    operations: Object.fromEntries((src.steps ?? []).filter((/** @type {any} */ s) => s.provider && String(s.provider).includes('/')).map((/** @type {any} */ s) => {
      const [object, operation] = String(s.provider).split('/'), port = (src.providers ?? []).find((/** @type {any} */ q) => q.id === s.provider);
      return [s.provider, { port: object, method: cased(operation, N.operation ?? N.provider), args: Object.keys(port?.request?.properties ?? s.expression?.fields ?? {}) }];
    })),
  };
  return { file: fill(profile.file, base), text: lines.join('\n'), ranges, calls };
}

// ------------------------------------------------------------------ reading source back into SEJ

/** A refusal, at a range of the draft. @param {string} code @param {number} from @param {number} to @param {string} [name] */
const refuse = (code, from, to, name = '') => { throw Object.assign(new Error(code), { refusal: { code, from, to, name } }); };

/** The draft as tokens: numbers, strings, words, the forms' marks, brackets and dots, each with where it stands. @param {string} text @param {any} profile */
function tokensOf(text, profile) {
  const accesses = accessesOf(profile);
  const marks = [...new Set([
    ...profile.forms.map((/** @type {any} */ f) => f.form).flatMap((form) => partsOf(form).filter((p) => 'text' in p).map((p) => /** @type {string} */ (p.text).trim()).filter((m) => m && !/^[A-Za-z_]\w*$/.test(m))),
    ...accesses.flatMap((a) => [a.access, ...a.after.filter((m) => !/^[A-Za-z_]\w*$/.test(m))]),
  ])];
  const punct = [...marks, ...profile.group, ...[profile.path.member].flatMap((m) => partsOf(m).filter((p) => 'text' in p).map((p) => /** @type {string} */ (p.text))).join('').split('')].filter(Boolean).sort((a, b) => b.length - a.length);
  const out = /** @type {{ kind: string, text: string, from: number, to: number }[]} */ ([]);
  for (let i = 0; i < text.length;) {
    const c = text[i];
    if (/\s/.test(c)) { i++; continue; }
    const num = /^\d+(?:\.\d+)?/.exec(text.slice(i));
    if (num) { out.push({ kind: num[0].includes('.') ? 'decimal' : 'integer', text: num[0], from: i, to: i + num[0].length }); i += num[0].length; continue; }
    if (profile.quotes.includes(c)) {
      let j = i + 1; while (j < text.length && text[j] !== c) j += text[j] === '\\' ? 2 : 1;
      if (j >= text.length) refuse('syntax', i, text.length);
      out.push({ kind: 'string', text: text.slice(i, j + 1), from: i, to: j + 1 }); i = j + 1; continue;
    }
    // A mark written with letters (Objects.equals(, is None) is read whole where it stands, before a word is.
    const lettered = punct.find((p) => /[A-Za-z]/.test(p) && text.startsWith(p, i) && !(/\w$/.test(p) && /\w/.test(text[i + p.length] ?? '')));
    if (lettered) { out.push({ kind: 'mark', text: lettered, from: i, to: i + lettered.length }); i += lettered.length; continue; }
    const word = /^[A-Za-z_]\w*/.exec(text.slice(i));
    if (word) { out.push({ kind: 'word', text: word[0], from: i, to: i + word[0].length }); i += word[0].length; continue; }
    const m = punct.find((p) => text.startsWith(p, i));
    if (!m) refuse('unsupported', i, i + 1, c);
    out.push({ kind: 'mark', text: /** @type {string} */ (m), from: i, to: i + /** @type {string} */ (m).length }); i += /** @type {string} */ (m).length;
  }
  return out;
}

/**
 * The draft parsed by the profile's forms: each node its form (or literal or path), its parts by the dotted path the form names them at,
 * and where it stands. A call no form names, a mark no form uses and a comparison chained to another are refused where they stand.
 * @param {string} text @param {any} profile
 */
function parse(text, profile) {
  const toks = tokensOf(text, profile), forms = profile.forms.map((/** @type {any} */ f) => ({ ...f, parts: partsOf(f.form) })), accesses = accessesOf(profile);
  const lead = (/** @type {any} */ f) => f.parts[0];
  const word = (/** @type {string} */ t) => /^[A-Za-z_]\w*$/.test(t.trim());
  const memberParts = partsOf(profile.path.member).map((p) => ('text' in p ? /** @type {string} */ (p.text) : null));
  const givenRoot = partsOf(profile.path.given).find((p) => 'text' in p)?.text?.split('.')[0] ?? '';
  const literalOf = Object.fromEntries(Object.entries(profile.literals).filter(([k]) => k !== 'string').map(([k, v]) => [v, k === 'true' ? true : k === 'false' ? false : null]));
  let i = 0;
  const peek = () => toks[i], end = () => (toks.at(-1)?.to ?? 0);
  const expect = (/** @type {string} */ t) => { const k = toks[i]; if (!k || k.text !== t.trim()) refuse('syntax', k?.from ?? end(), k?.to ?? end(), t.trim()); i++; return k; };
  /** The parens of a call, from its opening one, to refuse it whole. */
  const closing = (/** @type {number} */ j) => { let depth = 0; for (; j < toks.length; j++) { if (toks[j].text === profile.group[0]) depth++; if (toks[j].text === profile.group[1] && --depth === 0) return toks[j].to; } return end(); };
  /** @param {number} min @returns {any} */
  function expr(min) {
    let left = nud();
    for (;;) {
      const k = peek();
      if (!k) break;
      const f = forms.find((/** @type {any} */ x) => 'arg' in lead(x) && x.parts[1] && x.parts[1].text.trim() === k.text);
      if (!f || f.prec < min) break;
      if (f.assoc === 'none' && left.prec === f.prec) refuse('chained', left.from, k.to, k.text);
      if (left.prec < (f.args?.[lead(f).arg] ?? 0)) break;
      const args = { [lead(f).arg]: left };
      for (const p of f.parts.slice(1)) if ('text' in p) expect(p.text); else args[p.arg] = expr(f.args?.[p.arg] ?? 0);
      left = { form: f, args, from: left.from, to: toks[i - 1].to, prec: f.prec };
    }
    return left;
  }
  /** @returns {any} */
  function nud() {
    const k = peek();
    if (!k) refuse('syntax', end(), end());
    const f = forms.find((/** @type {any} */ x) => 'text' in lead(x) && lead(x).text.trim() === k.text);
    if (f) {
      i++;
      const args = /** @type {Record<string, any>} */ ({});
      for (const p of f.parts.slice(1)) if ('text' in p) expect(p.text); else args[p.arg] = expr(f.args?.[p.arg] ?? 0);
      return { form: f, args, from: k.from, to: toks[i - 1].to, prec: f.prec };
    }
    if (k.text === profile.group[0]) { i++; const e = expr(0); expect(profile.group[1]); return { ...e, prec: profile.atom }; }
    i++;
    if (k.kind === 'integer' || k.kind === 'decimal') return { literal: Number(k.text), decimal: k.kind === 'decimal', from: k.from, to: k.to, prec: profile.atom };
    if (k.kind === 'string') return { literal: k.text.slice(1, -1).replace(/\\(.)/g, '$1'), from: k.from, to: k.to, prec: profile.atom };
    if (k.kind === 'word' && k.text in literalOf) return { literal: literalOf[k.text], from: k.from, to: k.to, prec: profile.atom };
    if (k.kind !== 'word' || forms.some((/** @type {any} */ x) => x.parts.some((/** @type {any} */ p) => 'text' in p && word(p.text) && p.text.trim() === k.text))) refuse('syntax', k.from, k.to, k.text);
    // A path: its root, then each member as the profile reads one. A call that hands anything over is no path: refused whole.
    const segs = [{ name: k.text, from: k.from, to: k.to }];
    if (peek()?.text === profile.group[0]) refuse('unsupported', k.from, closing(i), k.text);
    /** @type {{ access: string, after: string[] } | null} */
    let via = null;
    while (peek()?.text === memberParts[0] || (segs.length === 1 && accesses.some((a) => a.access === peek()?.text))) {
      if (segs.length === 1) via = accesses.find((a) => a.access === peek()?.text) ?? null;
      i++;
      const m = peek();
      if (!m || m.kind !== 'word') refuse('syntax', m?.from ?? end(), m?.to ?? end());
      i++;
      for (const t of memberParts.slice(2)) {
        if (t == null) continue;
        for (const ch of t) {
          if (peek()?.text !== ch) {
            if (ch === profile.group[1] && toks[i - 1]?.text === profile.group[0]) refuse('unsupported', segs[0].from, closing(i - 1), m.text);
            refuse('syntax', peek()?.from ?? end(), peek()?.to ?? end(), t);
          }
          i++;
        }
      }
      if (!memberParts.slice(2).some((t) => t) && peek()?.text === profile.group[0]) refuse('unsupported', segs[0].from, closing(i), m.text);
      segs.push({ name: m.text, from: m.from, to: m.to });
    }
    for (const t of via?.after ?? []) expect(t);
    const path = segs[0].name === givenRoot && segs.length > 1 ? segs.slice(1) : segs;
    return { path: path.map((s) => s.name), root: path[0].name, rootAt: [path[0].from, path[0].to], given: path !== segs, from: k.from, to: toks[i - 1].to, prec: profile.atom };
  }
  const tree = expr(0);
  if (i < toks.length) refuse('syntax', toks[i].from, toks[i].to, toks[i].text);
  return tree;
}

/**
 * A parsed node's type, as the contracts tell what each path holds: the node's SEJ checked with each part it reads standing in as its type,
 * so a form checks as the SEJ it writes does, and a part of the wrong type is refused at its own range. @param {any} n @param {any} src
 * @returns {string}
 */
function typeOf(n, src) {
  if ('literal' in n) return n.literal === null ? 'null' : typeof n.literal === 'boolean' ? 'boolean' : typeof n.literal === 'string' ? 'string' : n.decimal || !Number.isInteger(n.literal) ? 'number' : 'integer';
  if (n.path) return pathTypeOf(src, n.path.join('.'), []).type;
  const x = structuredClone(n.form.match);
  for (const [k, v] of Object.entries(n.args)) {
    const keys = k.split('.'); let o = x;
    for (const key of keys.slice(0, -1)) o = o[key] ??= {};
    o[keys.at(-1) ?? k] = { op: 'typed', type: typeOf(v, src), node: v };
  }
  const numeric = (/** @type {string} */ t) => t === 'integer' || t === 'number';
  const bad = (/** @type {any} */ y, /** @type {string} */ t) => refuse('type', y?.node?.from ?? n.from, y?.node?.to ?? n.to, t);
  /** @param {any} y @returns {string} */
  const t = (y) => {
    if (y?.op === 'typed') return y.type;
    if (y?.op === 'literal') return y.value === null ? 'null' : typeof y.value === 'boolean' ? 'boolean' : typeof y.value === 'string' ? 'string' : Number.isInteger(y.value) ? 'integer' : 'number';
    if (y?.op === 'equals') { const a = t(y.left), b = t(y.right); if (!(a === b || a === 'null' || b === 'null' || (numeric(a) && numeric(b)))) bad(y.right, b); return 'boolean'; }
    if (y?.op === 'greater-than') { const a = t(y.left), b = t(y.right); if (!numeric(a)) bad(y.left, a); if (!numeric(b)) bad(y.right, b); return 'boolean'; }
    if (['add', 'subtract', 'multiply', 'divide', 'modulo'].includes(y?.op)) { const a = t(y.left), b = t(y.right); if (!numeric(a)) bad(y.left, a); if (!numeric(b)) bad(y.right, b); return a === 'integer' && b === 'integer' ? 'integer' : 'number'; }
    if (y?.op === 'if') {
      const w = t(y.when), a = t(y.then), b = t(y.else);
      if (w !== 'boolean') bad(y.when, w);
      if (a === 'null') return b;
      if (b === 'null') return a;
      if (!(a === b || (numeric(a) && numeric(b)))) bad(y.else, b);
      return a === b ? a : 'number';
    }
    return 'object';
  };
  return t(x);
}
/** SEJ's keys in the order its circuits write them. @param {any} x @returns {any} */
function tidy(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return x;
  const order = ['op', 'path', 'value', 'left', 'right', 'when', 'then', 'else', 'fields'];
  const keys = [...order.filter((k) => k in x), ...Object.keys(x).filter((k) => !order.includes(k))];
  return Object.fromEntries(keys.map((k) => [k, tidy(x[k])]));
}
/** A parsed node as SEJ: its form's pattern with each part put where the form names it. @param {any} n @returns {any} */
function sejOf(n) {
  if ('literal' in n) return { op: 'literal', value: n.literal };
  if (n.path) return { op: 'path', path: n.path.join('.') };
  const x = structuredClone(n.form.match);
  for (const [k, v] of Object.entries(n.args)) {
    const keys = k.split('.'); let o = x;
    for (const key of keys.slice(0, -1)) o = o[key] ??= {};
    o[keys.at(-1) ?? k] = sejOf(v);
  }
  return tidy(x);
}

/** The members a path's root holds, by its contract: a given field's schema, a provider's answer, a step written in SEJ by its object's fields. @param {any} src @param {string} root */
function membersOf(src, root) {
  const step = (src.steps ?? []).find((/** @type {any} */ s) => s.name === root);
  if (!step) return (src.given ?? []).find((/** @type {any} */ g) => g.name === root)?.schema ?? null;
  if (step.provider) return (src.providers ?? []).find((/** @type {any} */ q) => q.id === step.provider)?.answer ?? null;
  const fields = step.expression?.op === 'object' ? step.expression.fields : null;
  return fields ? { properties: fields } : null;
}
/** Does a path name members its contracts declare. @param {any} src @param {string[]} path */
const memberOf = (src, path) => { let s = membersOf(src, path[0]); for (const k of path.slice(1)) s = s?.properties?.[k] ?? null; return !!s; };
/** A parsed draft with every path named as its contracts name it: a root and each member read back from the case the profile writes it in. @param {any} tree @param {any} profile @param {any} src */
function named(tree, profile, src) {
  (function walk(/** @type {any} */ n) {
    if (n.path) {
      const root = (src.given ?? []).find((/** @type {any} */ g) => nameOf(profile, g.name, 'member') === n.root && !(src.steps ?? []).some((/** @type {any} */ s) => s.name === g.name))?.name
        ?? (src.steps ?? []).find((/** @type {any} */ s) => nameOf(profile, s.name, 'step') === n.root)?.name ?? n.root;
      let s = membersOf(src, root);
      const path = [root, ...n.path.slice(1).map((/** @type {string} */ m) => { const k = Object.keys(s?.properties ?? {}).find((key) => nameOf(profile, key, 'member') === m) ?? m; s = s?.properties?.[k] ?? null; return k; })];
      Object.assign(n, { path, root });
      return;
    }
    for (const v of Object.values(n.args ?? {})) walk(v);
  })(tree);
  return tree;
}
/**
 * An edited expression read into SEJ, by rule: parsed by the profile's forms, every path's root a step whose answer is already given there
 * (or a field of the input), every member one its contract declares, every part of the type its form takes, and the whole of the type the
 * pointer's place takes. Anything else is refused at its range: a construct no form names, a provider the feature doesn't declare, a type
 * the place doesn't take. @param {string} text @param {any} profile @param {any} src @param {string} pointer
 * @returns {{ sej: any, tree: any } | { refused: { code: string, from: number, to: number, name: string } }}
 */
/**
 * A parsed draft with each null-safe read a profile writes as a condition (base == null ? null : base.member) folded back into the path it
 * reads, as SEJ's path answers null over null. @param {any} tree @param {any} profile
 */
function folded(tree, profile) {
  if (accessesOf(profile).length || !String(profile.path.nullable ?? '').includes('{base}')) return tree;
  return (function fold(/** @type {any} */ n) {
    if (!n.form) return n;
    for (const k of Object.keys(n.args)) n.args[k] = fold(n.args[k]);
    if (n.form.match?.op !== 'if') return n;
    const x = sejOf(n), base = x.when?.op === 'equals' && x.when.left?.op === 'path' && x.when.right?.op === 'literal' && x.when.right.value === null ? x.when.left.path : null;
    const read = Object.values(n.args).find((/** @type {any} */ a) => a.path && base && a.path.join('.').startsWith(`${base}.`));
    if (!base || x.then?.op !== 'literal' || x.then.value !== null || x.else?.op !== 'path' || !read || x.else.path !== read.path.join('.')) return n;
    return { ...read, from: n.from, to: n.to, prec: profile.atom };
  })(tree);
}
export function readExpression(text, profile, src, pointer) {
  try {
    const tree = folded(named(parse(text, profile), profile, src), profile), before = stepsBefore(src, pointer).map((/** @type {any} */ s) => s.name), steps = src.steps.map((/** @type {any} */ s) => s.name);
    (function names(/** @type {any} */ n) {
      if (n.path) {
        const isGiven = (src.given ?? []).some((/** @type {any} */ g) => g.name === n.root);
        if (!isGiven && !steps.includes(n.root)) refuse('undeclared', n.rootAt[0], n.rootAt[1], n.root);
        if (!isGiven && !before.includes(n.root)) refuse('unanswered', n.rootAt[0], n.rootAt[1], n.root);
        if (n.path.length > 1 && !memberOf(src, n.path)) refuse('member', n.from, n.to, n.path.at(-1));
        return;
      }
      for (const v of Object.values(n.args ?? {})) names(v);
    })(tree);
    const got = typeOf(tree, src), want = wantOf(src, pointer);
    if (want?.type && got !== want.type && !(want.type === 'number' && got === 'integer') && !(got === 'null' && want.nullable)) refuse('type', tree.from, tree.to, got);
    return { sej: sejOf(tree), tree };
  } catch (e) {
    const r = /** @type {any} */ (e).refusal;
    if (!r) throw e;
    return { refused: r.code === 'type' ? { ...r, name: profile.types[r.name] ?? r.name } : r };
  }
}

// ------------------------------------------------------------------ the two evaluations

/**
 * An integer kept to the profile's bits, as the language keeps it: two's-complement wrapping, as Java's and C#'s int and long wrap, worked
 * out in BigInt so no bit is lost to floating point (the design's copy adds half the span as a double, so at 64 bits every small value
 * rounds to 0). The operation that made the value ran on JavaScript numbers, so a result past 2^53 has already lost its low bits and is
 * wrapped as the double it is; a value that isn't finite (a division by zero) is left as it is. @param {number} v @param {any} N
 */
function kept(v, N) {
  if (!N.bits || !Number.isFinite(v)) return v;
  return Number(BigInt.asIntN(N.bits, BigInt(Math.trunc(v))));
}
/**
 * Each node's value by the language's own rules, by its pointer below the expression's: what the language's runtime would answer. A branch
 * the runtime doesn't take is worked out too, so every range shows a value, but only the nodes a run evaluates are kept in `live`.
 * @param {any} tree @param {any} profile @param {Record<string, any>} scope @returns {{ values: Map<string, any>, live: Set<string> }}
 */
function nativeValues(tree, profile, scope) {
  const out = new Map(), live = new Set(), N = profile.numbers;
  /** @param {any} n @param {string} p @param {boolean} on @returns {{ value: any, integer: boolean }} */
  function ev(n, p, on) {
    let r;
    if ('literal' in n) r = { value: n.literal, integer: typeof n.literal === 'number' && !n.decimal && Number.isInteger(n.literal) };
    else if (n.path) { const v = n.path.reduce((/** @type {any} */ o, /** @type {string} */ k) => o?.[k], scope); r = { value: v ?? null, integer: Number.isInteger(v) }; }
    else {
      const op = n.form.match.op, kid = (/** @type {string} */ k, o = on) => ev(n.args[k], below(p, k), o), names = Object.keys(n.args);
      if (op === 'if') {
        // The form's fixed parts stand where the source writes nothing: && is if(when, then, false), || is if(when, true, else).
        const x = sejOf(n), when = names.find((k) => k.startsWith('when')) ? (names.includes('when') ? kid('when').value : nativeOp(x.when, n, p, kid, on)) : null;
        const taken = when ? 'then' : 'else', pick = (/** @type {string} */ k) => (names.includes(k) ? kid(k) : { value: x[k].value, integer: false });
        r = pick(taken);
        if (names.includes('when')) for (const k of ['then', 'else']) if (k !== taken && names.includes(k) && !out.has(below(p, k))) kid(k, false);
      } else {
        const a = kid('left'), b = kid('right');
        if (op === 'equals') r = { value: a.value === b.value, integer: false };
        else if (op === 'greater-than') r = { value: a.value > b.value, integer: false };
        else {
          const both = a.integer && b.integer, x = a.value, y = b.value;
          const raw = op === 'add' ? x + y : op === 'subtract' ? x - y : op === 'multiply' ? x * y : op === 'divide' ? x / y : x % y;
          const whole = both && (op === 'divide' ? (N.divide === 'floor' ? Math.floor(raw) : Math.trunc(raw)) : op === 'modulo' ? (N.modulo === 'floor' ? ((x % y) + y) % y : raw) : raw);
          r = both ? { value: kept(/** @type {number} */ (whole), N), integer: true } : { value: raw, integer: false };
        }
      }
    }
    out.set(p, r.value);
    if (on) live.add(p);
    return r;
  }
  /**
   * A comparison the form holds inside its pattern (a != b is if(equals(a, b), false, true)), worked out on the parts it reads.
   * @param {any} x @param {any} n @param {string} p @param {(k: string, o?: boolean) => any} kid @param {boolean} on
   */
  function nativeOp(x, n, p, kid, on) {
    const [a, b] = Object.keys(n.args).filter((k) => k.startsWith('when.')).map((k) => kid(k));
    const v = x.op === 'equals' ? a.value === b.value : a.value > b.value;
    out.set(below(p, 'when'), v);
    if (on) live.add(below(p, 'when'));
    return v;
  }
  ev(tree, '', true);
  return { values: out, live };
}
/** The expression's value by the language's own rules. @param {any} tree @param {any} profile @param {Record<string, any>} scope */
export const valueOf = (tree, profile, scope) => nativeValues(tree, profile, scope).values.get('');

/**
 * Where the language and the kernel first part on one input: each node the run evaluates, by the language's rules and by SEJ's evaluator,
 * in the order a run evaluates them (every part before what holds it), and the first that differs while its parts agree, or null where
 * every node agrees. A branch neither runtime takes is never compared. @param {any} tree @param {any} sej @param {any} profile
 * @param {Record<string, any>} scope @returns {{ pointer: string, native: any, sej: any } | null}
 */
export function firstDifference(tree, sej, profile, scope) {
  const { values, live } = nativeValues(tree, profile, scope), order = [...live].sort((a, b) => b.split('/').length - a.split('/').length);
  for (const p of order) {
    const k = preview(nodeAt(sej, p), { input: scope }), v = 'value' in k ? k.value : null;
    if (values.get(p) !== v) return { pointer: p, native: values.get(p), sej: 'value' in k ? v : k.refused };
  }
  return null;
}

/** Where each node of a read draft stands in its text, by its pointer below the expression's own. @param {any} tree @returns {Map<string, [number, number]>} */
export function rangesOfTree(tree) {
  const out = new Map();
  (function walk(/** @type {any} */ n, /** @type {string} */ p) { out.set(p, [n.from, n.to]); for (const [k, v] of Object.entries(n.args ?? {})) walk(v, below(p, k)); })(tree, '');
  return out;
}
