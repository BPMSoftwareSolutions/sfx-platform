// The coding agent's guard: the page names nothing particular in its code. Every name below is read from the kept evidence
// (docs/coding-agent/design/scenes.json.gz: every program, repository reading, code run and proposal), the vocabulary
// (data/transform.json) and the languages (data/languages.json), never typed here.
//   No agent/js module holds, as a string literal, a language, an extension, a file path, a capability ID, a rule, a construct
//   kind, an effect, a verdict or a way in that they name, nor any literal that holds a word of two or more words they name.
//   A member of the page's own contracts is the page addressing a document it reads, whatever the evidence also calls it, and
//   a glyph is the console sprite's (held below). A provider of a circuit the module opens is the circuit's own name for what the
//   module answers it with, declared by the circuit's interface contract and read from its SEJ.
// The vocabulary: every construct kind, effect, verdict and way in the evidence names is one transform.json says, every operator
// it declares answers one of its effects, and every glyph it and the evidence name is one of the console's sprite.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, readdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { W, registry } from './js/data.js';
import { iconNames } from '../console-data.js';

const here = new URL('./', import.meta.url);
const E = JSON.parse(gunzipSync(await readFile(new URL('../../../docs/coding-agent/design/scenes.json.gz', import.meta.url))).toString('utf8'));
const T = W.transform, L = W.languages.languages;
const modules = (await readdir(new URL('js/', here))).filter((f) => f.endsWith('.js'));
const programs = Object.values(E.programs), repositories = Object.values(E.repositories), proposals = Object.values(E.proposals);
const revisions = repositories.flatMap((/** @type {any} */ R) => R.revisions);

/** Every [key, value] of a document, at any depth. @param {any} value @param {string | null} [key] @returns {Generator<[string | null, any]>} */
function* leaves(value, key = null) {
  if (Array.isArray(value)) for (const v of value) yield* leaves(v, key);
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) yield* leaves(v, k);
  else yield [key, value];
}

// What the evidence, the vocabulary and the languages name, each with what it is.
/** @type {Map<string, string>} */
const named = new Map();
const name = (/** @type {string} */ kind, /** @type {any} */ v) => { if (typeof v === 'string' && v && !named.has(v)) named.set(v, kind); };
for (const [id, l] of Object.entries(L)) { name('language', id); for (const e of /** @type {any} */ (l).extensions) name('extension', e); }
for (const P of /** @type {any[]} */ (programs)) {
  name('language', P.language); name('file path', P.file.name); name('file path', P.file.path);
  name('capability ID', P.specification.capability.id);
  for (const c of P.calls) { name('capability ID', c.capability); for (const x of c.candidates ?? []) name('capability ID', x.capability); }
  for (const c of P.constructs) { name('construct kind', c.kind); name('file path', c.file); }
  name('way in', P.entry.trigger);
}
for (const R of /** @type {any[]} */ (repositories)) {
  for (const f of R.files) name('file path', f.path);
  for (const f of [R.build, R.start, ...R.tests]) name('file path', f);
}
for (const r of /** @type {any[]} */ (revisions)) {
  for (const c of r.constructs) { name('construct kind', c.kind); name('rule', c.rule); name('file path', c.file); }
  for (const x of r.rules ?? []) name('rule', x.rule);
  for (const e of r.entries) { name('way in', e.trigger); name('rule', e.rule); name('file path', e.file); }
  for (const m of r.members ?? []) { name('verdict', m.verdict); name('rule', m.rule); name('file path', m.file); for (const e of m.effects) { name('effect', e.effect); name('rule', e.rule); } }
  for (const a of r.authorities) name('language', a.id);
}
for (const X of /** @type {any[]} */ (proposals)) {
  for (const c of X.changes) { name('capability ID', c.capability); name('file path', c.file); }
  for (const f of [...X.files, ...X.added]) name('file path', f.path);
}
for (const k of Object.keys(T.kinds)) name('construct kind', k);
for (const k of Object.keys(T.effects)) name('effect', k);
for (const k of Object.keys(T.verdicts)) name('verdict', k);
for (const k of Object.keys(T.triggers)) name('way in', k);

// The member names of the page's own contracts: a module that holds one addresses a member of a document it reads. The words'
// and the vocabulary's contracts are not among them: their members are the words and the vocabulary themselves, which a module
// reads by what a line names, never by name.
const VOCABULARY = new Set(registry.documents.filter((/** @type {any} */ d) => d.as === 'surface' || d.as === 'transform')
  .map((/** @type {any} */ d) => JSON.parse(readFileSync(new URL(d.file, here), 'utf8')).$schema));
const members = new Set();
for (const file of registry.contracts.filter((/** @type {string} */ f) => !VOCABULARY.has(f))) {
  (function walk(/** @type {any} */ s) {
    if (!s || typeof s !== 'object') return;
    if (s.properties && !Array.isArray(s.properties)) for (const k of Object.keys(s.properties)) members.add(k);
    for (const v of Object.values(s)) walk(v);
  })(JSON.parse(await readFile(new URL(file, here), 'utf8')));
}

// A word of two or more words: two or more of its parts are words.
const wordy = (/** @type {string} */ s) => s.split(/\s+/).filter((t) => /^[A-Za-z][A-Za-z']*[.,:;!?]?$/.test(t)).length >= 2;
const phrases = new Set();
for (const doc of [E.programs, E.repositories, E.proposals, E.codeRuns, T, ...Object.values(E.scenes).map((/** @type {any} */ s) => s.final)])
  for (const [k, v] of leaves(doc)) if (typeof v === 'string' && k !== 'text' && k !== 'code' && v.length <= 400 && wordy(v)) phrases.add(v.trim());

/**
 * The string literals of a module's source, each the text it says: a quoted string, and each part of a template outside its
 * substitutions. Comments and regular expressions are passed over. (The capability experience's guard reads them the same way.)
 * @param {string} src
 */
function literalsOf(src) {
  /** @type {string[]} */
  const out = [], stack = [];
  /** @type {Record<string, string>} */
  const ESC = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
  const said = (/** @type {string} */ s) => s.replace(/\\(u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|\r?\n|.)/g, (_, c, u1, u2, x) =>
    u1 || u2 || x ? String.fromCodePoint(parseInt(u1 || u2 || x, 16)) : /^\r?\n$/.test(c) ? '' : ESC[c] ?? c);
  const before = new Set([...'(,=:[!&|?{};+-*%<>~^']), words = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'yield', 'await', 'instanceof']);
  let i = 0, depth = 0, last = '';
  const template = (/** @type {number} */ j) => {
    let s = '';
    for (;;) {
      if (src[j] === '\\') { s += src[j] + src[j + 1]; j += 2; continue; }
      if (src[j] === '`') { out.push(said(s)); last = 'literal'; return j + 1; }
      if (src[j] === '$' && src[j + 1] === '{') { out.push(said(s)); depth++; stack.push(depth); last = '{'; return j + 2; }
      if (j >= src.length) throw new Error('an unended template');
      s += src[j++];
    }
  };
  while (i < src.length) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { const n = src.indexOf('\n', i); i = n < 0 ? src.length : n; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1, s = '';
      while (src[j] !== c) { if (src[j] === '\\') { s += src[j] + src[j + 1]; j += 2; } else s += src[j++]; }
      out.push(said(s)); last = 'literal'; i = j + 1; continue;
    }
    if (c === '`') { i = template(i + 1); continue; }
    if (c === '}' && stack.at(-1) === depth) { stack.pop(); depth--; i = template(i + 1); continue; }
    if (c === '/' && (!last || before.has(last) || words.has(last))) {
      let j = i + 1, inClass = false;
      for (; src[j] !== '/' || inClass; j++) { if (src[j] === '\\') j++; else if (src[j] === '[') inClass = true; else if (src[j] === ']') inClass = false; }
      for (j++; /\w/.test(src[j] ?? ''); j++);
      last = 'literal'; i = j; continue;
    }
    if (/[A-Za-z_$]/.test(c)) { const m = /** @type {RegExpExecArray} */ (/^[\w$]+/.exec(src.slice(i, i + 64))); last = m[0]; i += m[0].length; continue; }
    if (/\d/.test(c)) { const m = /** @type {RegExpExecArray} */ (/^[\w.]+/.exec(src.slice(i, i + 64))); last = 'number'; i += m[0].length; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') depth--;
    last = c; i++;
  }
  return out;
}

/**
 * A module's source without what names something other than the evidence's: a glyph the screen draws (icon('…'), one of the
 * console sprite's) and the type an import of a JSON document must name (with: { type: … }).
 * @param {string} src
 */
const ownOf = (src) => src.replace(/\bicon\(\s*'[a-z0-9-]+'/g, 'icon(').replace(/\bwith:\s*\{\s*type:\s*'[a-z]+'\s*\}/g, 'with: {}');

test('the evidence and the vocabulary name what the guard holds the modules to', () => {
  const kinds = new Set(named.values());
  for (const k of ['language', 'extension', 'file path', 'capability ID', 'rule', 'construct kind', 'effect', 'verdict', 'way in']) assert(kinds.has(k), `the evidence names a ${k}`);
  assert(phrases.size > 100, 'the evidence says words');
  assert(modules.length > 3);
});

/**
 * The kinds of press a module draws as its own targets: each literal `<kind>:` it prefixes a target with. A module that names one
 * handles its own press, whatever the evidence also calls it, as one that names a member of its contracts addresses its own document.
 * @param {string[]} literals
 */
const pressesOf = (literals) => new Set(literals.flatMap((l) => /^([a-z][a-z-]*):$/.exec(l)?.[1] ?? []));

/** The providers of the circuits a module opens and answers: every step of the SEJ it names that calls one. @param {string[]} literals */
const answersOf = (literals) => new Set(literals.filter((l) => /^agent\/js\/[a-z-]+[.]sej[.]json$/.test(l)).flatMap((l) => {
  const { module, parts } = JSON.parse(readFileSync(new URL('../' + l, here), 'utf8'));
  return parts ? [] : Object.values(module.sources).flatMap((/** @type {any} */ s) => s.steps.flatMap((/** @type {any} */ step) => step.provider ?? []));
}));

for (const file of modules) test(`js/${file} holds no name or word the evidence or the vocabulary names`, async () => {
  const found = [], literals = literalsOf(ownOf(await readFile(new URL(`js/${file}`, here), 'utf8'))), presses = pressesOf(literals), answers = answersOf(literals);
  for (const l of literals) {
    if (named.has(l) && !members.has(l) && !presses.has(l) && !answers.has(l)) found.push(`${named.get(l)} ${JSON.stringify(l)}`);
    if (wordy(l)) for (const p of phrases) if (l.includes(p)) found.push(`a word the evidence names, ${JSON.stringify(p)}, in ${JSON.stringify(l)}`);
  }
  assert.deepEqual(found, []);
});

test('every construct kind, effect, verdict and way in the evidence names is one the vocabulary says, and every declared operator answers one of its effects', () => {
  const missing = [];
  const holds = (/** @type {string} */ what, /** @type {Record<string, any>} */ in_, /** @type {any} */ v) => { if (v != null && !(v in in_)) missing.push(`${what} ${v}`); };
  for (const P of /** @type {any[]} */ (programs)) { for (const c of P.constructs) holds('construct kind', T.kinds, c.kind); holds('way in', T.triggers, P.entry.trigger); }
  for (const r of /** @type {any[]} */ (revisions)) {
    for (const c of r.constructs) holds('construct kind', T.kinds, c.kind);
    for (const e of r.entries) holds('way in', T.triggers, e.trigger);
    for (const m of r.members ?? []) { holds('verdict', T.verdicts, m.verdict); for (const e of m.effects) holds('effect', T.effects, e.effect); }
  }
  for (const o of T.operators.list) holds('effect', T.effects, o.effect);
  assert.deepEqual(missing, []);
  assert.equal(new Set(T.operators.list.map((/** @type {any} */ o) => o.op)).size, T.operators.list.length, 'each operator is declared once');
});

test('every glyph the vocabulary and the evidence name is one of the console sprite', () => {
  const sprite = new Set(iconNames), missing = new Set();
  for (const doc of [T, E.repositories]) for (const [k, v] of leaves(doc)) if (k === 'glyph' && !sprite.has(v)) missing.add(v);
  assert.deepEqual([...missing], []);
});
