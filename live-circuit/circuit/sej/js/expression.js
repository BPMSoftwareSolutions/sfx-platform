// @ts-check
/**
 * A circuit's SEJ written in a language, and an edited expression read back into SEJ, by the language's profile and never by a model: the
 * language projector's rule and the expression reader's, the same for every circuit and for every language a profile is written for.
 *
 * Circuit maintenance's js/expression.js, taken as sfx-platform's own at the revision the adoption commit names (the resolution design's
 * c48a5514), and the one every IDE of the application uses (docs/scenario-driven-architecture.md, "Every IDE holds the same experience
 * contracts").
 *
 * A profile is data (a design's language-profile contract): how a circuit's file is laid out (its head, a line for each step's call with a
 * line for each field it sends, a line for each outcome's condition, its tail), how a path is read (a given field, a step's answer, each
 * member), how literals are written, and the forms: each a pattern over SEJ, the source it is written as, its precedence and the least
 * precedence each part takes. The same forms write SEJ as source and read source back as SEJ, so an expression nobody edits reads back to
 * the SEJ it came from. A construct no form writes is refused where it stands, never approximated.
 *
 * The language's own values are worked out by the profile's own rules (its numbers: how many bits an integer holds and how it divides),
 * and the kernel's by SEJ's evaluator, so the two can be compared node by node: the first node, in the order a run evaluates them, whose
 * value differs while every part of it agrees, is where the languages part.
 *
 *   projectCircuit(src, profile)                    { file, text, ranges: [{ pointer, from, to }] }: every expression's range by its SEJ pointer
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
function cased(id, kase) {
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
  if (part === 'outcomes') return { type: 'boolean' };
  if (part !== 'steps' || rest[0] !== 'expression') return null;
  const step = src.steps.find((/** @type {any} */ s) => s.name === id), port = (src.providers ?? []).find((/** @type {any} */ p) => p.id === step?.provider);
  return rest[1] === 'fields' ? port?.request?.properties?.[rest[2]] ?? null : null;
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

// ------------------------------------------------------------------ writing SEJ as source

/** A literal as the profile writes it, or null where the profile writes none. @param {any} profile @param {any} v */
function literalText(profile, v) {
  const L = profile.literals;
  if (v === true) return L.true; if (v === false) return L.false; if (v === null) return L.null;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  if (typeof v === 'string') return fill(L.string, { value: v.replace(/\\/g, '\\\\').replace(/"/g, '\\"') });
  return null;
}
/** A path as the profile reads it: a given field from the input, else a step's answer, then each member. @param {any} profile @param {any} src @param {string} path */
function pathText(profile, src, path) {
  const [head, ...rest] = path.split('.'), P = profile.path, given = (src.given ?? []).some((/** @type {any} */ g) => g.name === head) && !src.steps.some((/** @type {any} */ s) => s.name === head);
  return fill(given ? P.given : P.step, { name: head }) + rest.map((m) => fill(P.member, { name: m })).join('');
}
/**
 * An expression written in the profile's language: its text, the precedence it stands at, and every node's range by its pointer below
 * the expression's own. A node no form writes is written as the profile's opaque form, its range marked so, never edited as source.
 * @param {any} profile @param {any} src @param {any} x @param {string} [p] @returns {{ text: string, prec: number, ranges: { pointer: string, from: number, to: number, opaque?: boolean }[] }}
 */
function written(profile, src, x, p = '') {
  const atom = profile.atom;
  if (x?.op === 'literal') { const t = literalText(profile, x.value); if (t != null) return { text: t, prec: atom, ranges: [{ pointer: p, from: 0, to: t.length }] }; }
  if (x?.op === 'path' && typeof x.path === 'string') { const t = pathText(profile, src, x.path); return { text: t, prec: atom, ranges: [{ pointer: p, from: 0, to: t.length }] }; }
  const f = x && typeof x === 'object' ? formOf(profile, x) : null;
  if (!f) { const t = fill(profile.opaque, { pointer: p || '/' }); return { text: t, prec: atom, ranges: [{ pointer: p, from: 0, to: t.length, opaque: true }] }; }
  let text = '';
  const ranges = /** @type {any[]} */ ([]);
  for (const part of partsOf(f.form)) {
    if ('text' in part) { text += part.text; continue; }
    const child = written(profile, src, at(x, part.arg), below(p, part.arg)), need = f.args?.[part.arg] ?? 0, wrap = child.prec < need;
    const open = wrap ? profile.group[0] : '', start = text.length + open.length;
    text += `${open}${child.text}${wrap ? profile.group[1] : ''}`;
    for (const r of child.ranges) ranges.push({ ...r, from: r.from + start, to: r.to + start });
  }
  return { text, prec: f.prec, ranges: [{ pointer: p, from: 0, to: text.length }, ...ranges] };
}
/** The source the profile writes the expression at a pointer as. @param {any} src @param {any} profile @param {string} pointer */
export const projectAt = (src, profile, pointer) => written(profile, src, nodeAt(src, pointer), pointer).text;

/**
 * A circuit written in the profile's language: its file name, its text and every expression's range by its SEJ pointer, laid out as the
 * profile lays a file out. Nothing is written that the SEJ doesn't hold. @param {any} src @param {any} profile
 * @returns {{ file: string, text: string, ranges: { pointer: string, from: number, to: number, line: number, opaque?: boolean }[] }}
 */
export function projectCircuit(src, profile) {
  const N = profile.names, names = { Type: cased(src.id, N.type) }, lines = /** @type {string[]} */ ([]), ranges = /** @type {any[]} */ ([]);
  let off = 0;
  /** A line with an expression in it at a placeholder: the expression's ranges kept where they land. */
  const put = (/** @type {string} */ t, /** @type {Record<string, any>} */ v = {}, /** @type {string} */ slot = '', /** @type {any} */ x = undefined, /** @type {string} */ p = '') => {
    let line = fill(t, { ...names, ...v });
    if (slot && line.includes(`{${slot}}`)) {
      const e = written(profile, src, x, p), i = line.indexOf(`{${slot}}`);
      line = line.slice(0, i) + e.text + line.slice(i + slot.length + 2);
      for (const r of e.ranges) ranges.push({ ...r, from: off + i + r.from, to: off + i + r.to, line: lines.length + 1 });
    }
    lines.push(line); off += line.length + 1;
  };
  for (const t of profile.head) put(t);
  for (const st of src.steps) {
    if (!st.provider) continue;
    const L = profile.step, v = { step: st.name, provider: cased(st.provider, N.provider) }, first = off, row = lines.length + 1;
    put(L.open, v);
    const fields = Object.entries(st.expression?.fields ?? {});
    fields.forEach(([name, x], i) => put(`${L.field}${i < fields.length - 1 ? L.separator : ''}`, { ...v, name }, 'value', x, `/steps/${token(st.name)}/expression/fields/${token(name)}`));
    put(L.close, v);
    ranges.push({ pointer: `/steps/${token(st.name)}`, from: first, to: off - 1, line: row, step: true });
  }
  for (const o of src.outcomes) for (const t of [profile.outcome].flat()) put(t, { id: o.id }, 'when', o.when, `/outcomes/${token(o.id)}/when`);
  for (const t of profile.tail) put(t);
  return { file: fill(profile.file, names), text: lines.join('\n'), ranges };
}

// ------------------------------------------------------------------ reading source back into SEJ

/** A refusal, at a range of the draft. @param {string} code @param {number} from @param {number} to @param {string} [name] */
const refuse = (code, from, to, name = '') => { throw Object.assign(new Error(code), { refusal: { code, from, to, name } }); };

/** The draft as tokens: numbers, strings, words, the forms' marks, brackets and dots, each with where it stands. @param {string} text @param {any} profile */
function tokensOf(text, profile) {
  const marks = [...new Set(profile.forms.flatMap((/** @type {any} */ f) => partsOf(f.form).filter((p) => 'text' in p).map((p) => /** @type {string} */ (p.text).trim()).filter((m) => m && !/^[A-Za-z_]\w*$/.test(m))))];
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
  const toks = tokensOf(text, profile), forms = profile.forms.map((/** @type {any} */ f) => ({ ...f, parts: partsOf(f.form) }));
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
    while (peek()?.text === memberParts[0]) {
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
  if (n.path) return schemaOf(src, n.path)?.type ?? 'object';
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
    if (y?.op === 'equals') { const a = t(y.left), b = t(y.right); if (!(a === b || (numeric(a) && numeric(b)))) bad(y.right, b); return 'boolean'; }
    if (y?.op === 'greater-than') { const a = t(y.left), b = t(y.right); if (!numeric(a)) bad(y.left, a); if (!numeric(b)) bad(y.right, b); return 'boolean'; }
    if (['add', 'subtract', 'multiply', 'divide', 'modulo'].includes(y?.op)) { const a = t(y.left), b = t(y.right); if (!numeric(a)) bad(y.left, a); if (!numeric(b)) bad(y.right, b); return a === 'integer' && b === 'integer' ? 'integer' : 'number'; }
    if (y?.op === 'if') {
      const w = t(y.when), a = t(y.then), b = t(y.else);
      if (w !== 'boolean') bad(y.when, w);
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

/**
 * An edited expression read into SEJ, by rule: parsed by the profile's forms, every path's root a step whose answer is already given there
 * (or a field of the input), every member one its contract declares, every part of the type its form takes, and the whole of the type the
 * pointer's place takes. Anything else is refused at its range: a construct no form names, a provider the feature doesn't declare, a type
 * the place doesn't take. @param {string} text @param {any} profile @param {any} src @param {string} pointer
 * @returns {{ sej: any, tree: any } | { refused: { code: string, from: number, to: number, name: string } }}
 */
export function readExpression(text, profile, src, pointer) {
  try {
    const tree = parse(text, profile), before = stepsBefore(src, pointer).map((/** @type {any} */ s) => s.name), steps = src.steps.map((/** @type {any} */ s) => s.name);
    (function names(/** @type {any} */ n) {
      if (n.path) {
        const isGiven = (src.given ?? []).some((/** @type {any} */ g) => g.name === n.root);
        if (!isGiven && !steps.includes(n.root)) refuse('undeclared', n.rootAt[0], n.rootAt[1], n.root);
        if (!isGiven && !before.includes(n.root)) refuse('unanswered', n.rootAt[0], n.rootAt[1], n.root);
        if (n.path.length > 1 && !schemaOf(src, n.path)) refuse('member', n.from, n.to, n.path.at(-1));
        return;
      }
      for (const v of Object.values(n.args ?? {})) names(v);
    })(tree);
    const got = typeOf(tree, src), want = wantOf(src, pointer);
    if (want?.type && got !== want.type && !(want.type === 'number' && got === 'integer')) refuse('type', tree.from, tree.to, got);
    return { sej: sejOf(tree), tree };
  } catch (e) {
    const r = /** @type {any} */ (e).refusal;
    if (!r) throw e;
    return { refused: r.code === 'type' ? { ...r, name: profile.types[r.name] ?? r.name } : r };
  }
}

// ------------------------------------------------------------------ the two evaluations

/** An integer kept to the profile's bits, as the language keeps it. @param {number} v @param {any} N */
function kept(v, N) {
  if (!N.bits) return v;
  const span = 2 ** N.bits, half = span / 2;
  return ((((v + half) % span) + span) % span) - half;
}
/** Each node's value by the language's own rules, by its pointer below the expression's: what the language's runtime would answer. @param {any} tree @param {any} profile @param {Record<string, any>} scope @returns {Map<string, any>} */
function nativeValues(tree, profile, scope) {
  const out = new Map(), N = profile.numbers;
  /** @param {any} n @param {string} p @returns {{ value: any, integer: boolean }} */
  function ev(n, p) {
    let r;
    if ('literal' in n) r = { value: n.literal, integer: typeof n.literal === 'number' && !n.decimal && Number.isInteger(n.literal) };
    else if (n.path) { const v = n.path.reduce((/** @type {any} */ o, /** @type {string} */ k) => o?.[k], scope); r = { value: v ?? null, integer: Number.isInteger(v) }; }
    else {
      const op = n.form.match.op, kid = (/** @type {string} */ k) => ev(n.args[k], below(p, k)), names = Object.keys(n.args);
      if (op === 'if') {
        // The form's fixed parts stand where the source writes nothing: && is if(when, then, false), || is if(when, true, else).
        const x = sejOf(n), when = names.find((k) => k.startsWith('when')) ? (names.includes('when') ? kid('when').value : nativeOp(x.when, n, p, kid)) : null;
        const pick = (/** @type {string} */ k) => (names.includes(k) ? kid(k) : { value: x[k].value, integer: false });
        r = when ? pick('then') : pick('else');
        if (names.includes('when')) for (const k of ['then', 'else']) if (names.includes(k) && !out.has(below(p, k))) kid(k);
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
    return r;
  }
  /** A comparison the form holds inside its pattern (a != b is if(equals(a, b), false, true)), worked out on the parts it reads. @param {any} x @param {any} n @param {string} p @param {(k: string) => any} kid */
  function nativeOp(x, n, p, kid) {
    const [a, b] = Object.keys(n.args).filter((k) => k.startsWith('when.')).map(kid);
    const v = x.op === 'equals' ? a.value === b.value : a.value > b.value;
    out.set(below(p, 'when'), v);
    return v;
  }
  ev(tree, '');
  return out;
}
/** The expression's value by the language's own rules. @param {any} tree @param {any} profile @param {Record<string, any>} scope */
export const valueOf = (tree, profile, scope) => nativeValues(tree, profile, scope).get('');

/**
 * Where the language and the kernel first part on one input: each node evaluated by the language's rules and by SEJ's evaluator, in the
 * order a run evaluates them (every part before what holds it), and the first that differs while its parts agree, or null where every
 * node agrees. @param {any} tree @param {any} sej @param {any} profile @param {Record<string, any>} scope
 * @returns {{ pointer: string, native: any, sej: any } | null}
 */
export function firstDifference(tree, sej, profile, scope) {
  const native = nativeValues(tree, profile, scope), order = [...native.keys()].sort((a, b) => b.split('/').length - a.split('/').length);
  for (const p of order) {
    const k = preview(nodeAt(sej, p), { input: scope }), v = 'value' in k ? k.value : null;
    if (native.get(p) !== v) return { pointer: p, native: native.get(p), sej: 'value' in k ? v : k.refused };
  }
  return null;
}

/** Where each node of a read draft stands in its text, by its pointer below the expression's own. @param {any} tree @returns {Map<string, [number, number]>} */
export function rangesOfTree(tree) {
  const out = new Map();
  (function walk(/** @type {any} */ n, /** @type {string} */ p) { out.set(p, [n.from, n.to]); for (const [k, v] of Object.entries(n.args ?? {})) walk(v, below(p, k)); })(tree, '');
  return out;
}
