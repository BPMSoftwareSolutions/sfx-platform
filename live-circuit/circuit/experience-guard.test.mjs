// The capability experience's guard: the engine holds no capability, and no word, of its own. Every name below is read
// from the experience's data (its vocabulary, experience/data/kinds.json; its words, words.json; its authored UI/UX
// contracts, data/experiences) and from the kept exports (docs/capability-experience/evidence/<run>/export.json), never
// typed here.
//   No experience module holds, as a string literal, a capability id, an operation name, a port's platform id, an input
//   field's name, a pointer into an output, a region's id or a stage's id that the data or the kept exports name, nor
//   any literal that holds a word of two or more words they name.
//   No experience module holds the walk's rule or a state of the walk (experience/data/repair/walk.json), or a panel's selector or variable
//   (data/panels.json), as a string literal: the walk and the panels are data. Nor does one hold a word of the shared dock's surface
//   (workbench/data/surface.json agent.repair), which the repair dock says.
//   Every glyph they name is one of the console's sprite.
//   Every rule of the tie-out (data/tie-out.json) has its check in the export (experience-export.js), and every check a rule.
//   Every chart the kept playbacks lay out, laid out again from figures made up for it (example, below) so that it draws
//   every mark its form has, holds the live contract's chart and draws only classes experience.css styles.
//   Every value box the kept playbacks lay out is at least as tall as its kind's box and as wide as its label, and
//   experience.css sets the box's lines to the vocabulary's numbers (kinds.json stage.value and each kind's line): the
//   layout derives the box from those numbers and the stylesheet draws it with its own, so where they differ a value is
//   clipped. The box's classes are the stage block's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { K, W, T, registry, documents, localName, blocks, walk, panels } from './experience-data.js';
import { W as Maintenance } from './workbench/js/data.js';
import { valueBox } from './experience-stage.js';
import { iconNames } from './console-data.js';
import { CHECKED } from './experience-export.js';
import { draw, forms } from './experience-chart.js';
import { problems } from './contract-check.js';

const here = new URL('./', import.meta.url), evidence = new URL('../../docs/capability-experience/evidence/', import.meta.url);
const text = file => readFile(new URL(file, here), 'utf8');
const json = async url => JSON.parse(await readFile(url, 'utf8'));
const exports = await Promise.all((await readdir(evidence, { withFileTypes: true })).filter(e => e.isDirectory())
  .map(async e => ({ run: e.name, doc: await json(new URL(`${e.name}/export.json`, evidence)) })));
const modules = (await readdir(here)).filter(f => /^(verify-)?experience[\w-]*\.m?js$/.test(f) && !/\.test\.mjs$/.test(f));
// The authored contracts: the registry's, and every contract a kept export carries (authored or derived).
const contracts = [...registry.documents.filter(d => d.as === 'experience').map(d => documents.get(d.file)),
  ...exports.flatMap(x => x.doc.layers.contracts.map(c => c.contract))];
// The capability documents the kept exports carry.
const capabilityDocuments = exports.flatMap(x => x.doc.layers.circuits.map(c => c.document));

/** Every [key, value] in a document, at any depth, with the keys of the objects above it. */
function* leaves(value, key = null, above = []) {
  if (Array.isArray(value)) for (const v of value) yield* leaves(v, key, above);
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) yield* leaves(v, k, [...above, key]);
  else yield [key, value, above];
}
const strings = function* (value) { for (const [k, v, above] of leaves(value)) if (typeof v === 'string') yield [k, v, above]; };

// What the data names, each with where it was named.
const named = new Map();
const name = (kind, v) => { if (typeof v === 'string' && v && !named.has(v)) named.set(v, kind); };
for (const E of contracts) {
  name('capability id', E.capability);
  name('capability id', E.component?.emblem);
  for (const [k, v] of strings(E)) {
    if (k === 'gathers' || k === 'after') name('capability id', v);
    if (k === 'operation' || k === 'into' || k === 'by' || k === 'cell') name('operation name', v);
    if (v.startsWith('/')) name('pointer', v);
  }
  for (const g of E.component?.given ?? []) name('input field', g.field);
  for (const r of E.component?.regions ?? []) name('region id', r.id);
  for (const s of E.component?.stages ?? []) name('stage id', s.id);
  for (const s of E.steps ?? []) name('stage id', s.stage);
}
for (const platform of Object.keys(K.derive.platforms)) name('port platform id', platform);
for (const D of capabilityDocuments) {
  name('capability id', D.id);
  name('capability id', D.emblem);
  for (const o of D.authority?.operations ?? []) {
    for (const n of [o.id, o.name, o.port, localName(o.id, D.id)]) name('operation name', n);
    name('port platform id', o.platform);
  }
  for (const f of D.given?.fields ?? []) name('input field', f.name);
}
for (const { doc } of exports) {
  name('capability id', doc.run.capability);
  for (const x of doc.layers.evidence.executions) {
    name('capability id', x.capability);
    for (const o of x.operations) name('operation name', o.id);
  }
  for (const [, v] of strings(doc.layers.playback.pointers)) if (v.startsWith('/')) name('pointer', v);
}

// The member names of the experience's contracts and of the console contracts it names: a module that holds one
// addresses a member of a document it reads (its words' notes, a circuit read's body), whatever a capability calls
// an operation or a field.
const members = new Set();
for (const file of [...registry.contracts, ...registry.console]) {
  const contract = await json(new URL(file, new URL(registry.contracts.includes(file) ? 'experience/' : 'console/', here)));
  (function walk(s) {
    if (!s || typeof s !== 'object') return;
    if (s.properties && !Array.isArray(s.properties)) for (const k of Object.keys(s.properties)) members.add(k);
    for (const v of Object.values(s)) walk(v);
  })(contract);
}

// A word of two or more words: two or more of its parts are words.
const wordy = s => s.split(/\s+/).filter(t => /^[A-Za-z][A-Za-z']*[.,:;!?]?$/.test(t)).length >= 2;
const phrases = new Set();
for (const doc of [K, W, ...registry.documents.map(d => documents.get(d.file)), ...exports.map(x => x.doc)])
  for (const [, v] of strings(doc)) if (wordy(v)) phrases.add(v.trim());
// The shared dock's words, as the repair dock says them.
for (const [, v] of strings(Maintenance.surface.agent.repair)) if (wordy(v)) phrases.add(v.trim());
// The walk's rule and states, and each panel's selector and variable.
const walked = new Map([[walk.rule, "the walk's rule"], ...walk.states.map(x => [x.id, 'a state of the walk']),
  ...Object.values(panels.pages).flat().flatMap(p => [[p.selector, "a panel's selector"], [p.variable, "a panel's variable"]])]);

/**
 * The string literals of a module's source, each the text it says: a quoted string, and each part of a template outside
 * its substitutions. Comments and regular expressions are passed over.
 */
function literalsOf(src) {
  const out = [], stack = [], ESC = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
  const said = s => s.replace(/\\(u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|\r?\n|.)/g, (_, c, u1, u2, x) =>
    u1 || u2 || x ? String.fromCodePoint(parseInt(u1 || u2 || x, 16)) : /^\r?\n$/.test(c) ? '' : ESC[c] ?? c);
  const before = new Set([...'(,=:[!&|?{};+-*%<>~^']), words = new Set(['return', 'typeof', 'case', 'do', 'else', 'in', 'of', 'new', 'delete', 'void', 'throw', 'yield', 'await', 'instanceof']);
  let i = 0, depth = 0, last = '';
  const template = j => {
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
    if (/[A-Za-z_$]/.test(c)) { const m = /^[\w$]+/.exec(src.slice(i, i + 64)); last = m[0]; i += m[0].length; continue; }
    if (/\d/.test(c)) { const m = /^[\w.]+/.exec(src.slice(i, i + 64)); last = 'number'; i += m[0].length; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === '{') depth++;
    else if (c === '}') depth--;
    last = c; i++;
  }
  return out;
}

test('the data names what the guard holds the modules to', () => {
  const kinds = new Set(named.values());
  assert(kinds.size > 1 && phrases.size > 1, 'the data and the kept exports name capabilities, operations and words');
  assert(modules.length > 1);
});

for (const file of modules) test(`${file} holds no name or word the data names`, async () => {
  const literals = literalsOf(await text(file));
  const found = [];
  for (const l of literals) {
    if (named.has(l) && !members.has(l)) found.push(`${named.get(l)} ${JSON.stringify(l)}`);
    if (wordy(l)) for (const p of phrases) if (l.includes(p)) found.push(`a word the data names, ${JSON.stringify(p)}, in ${JSON.stringify(l)}`);
  }
  assert.deepEqual(found, []);
});

for (const file of modules) test(`${file} holds neither the walk nor a panel`, async () => {
  assert(walked.size > 2, 'the data names the walk and the panels');
  assert.deepEqual(literalsOf(await text(file)).filter(l => walked.has(l)).map(l => `${walked.get(l)} ${JSON.stringify(l)}`), []);
});

// A glyph: a member the data calls a glyph, a block part's icon, or a drawn glyph's name. A block's slot fields name
// the kind of each field (a field called glyph is a value), not a glyph; a part's icon that starts with @ reads one.
test('every glyph the data names is one of the console sprite', () => {
  const sprite = new Set(iconNames), missing = new Set();
  let seen = 0;
  for (const doc of [K, W, ...registry.documents.map(d => documents.get(d.file)), ...exports.map(x => x.doc.layers)])
    for (const [k, v, above] of strings(doc)) {
      const glyph = (/glyph$/i.test(k) && above.at(-1) !== 'fields') || k === 'icon' || (k === 'name' && above.at(-1) === 'glyphs');
      if (!glyph || /^[@{]/.test(v)) continue;
      seen++;
      if (!sprite.has(v)) missing.add(`${k} ${v}`);
    }
  assert(seen, 'the data names glyphs');
  assert.deepEqual([...missing], []);
});

test('every tie-out rule has its check, and every check a rule', () => {
  assert.deepEqual(new Set(CHECKED), new Set(T.rules.map(r => r.id)));
});

// Figures made up for a chart so that it draws every mark its form has: a figure and one the output lacks, each step
// of a bridge, each end and mark of a range, each status the vocabulary has and a result with none, rows in two groups.
// Kept here, never in a served module: the experience ships no figures but those a run's output carries.
function example(spec, C) {
  const L = C.label, tones = spec.tones ?? [];
  if (spec.form === 'bars' || spec.form === 'dots') return draw(spec, [{ label: L, text: '12,345,678,901' }, { label: L, text: '24.5x' }, { label: L, text: 'n/a' }], C);
  if (spec.form === 'funnel' || spec.form === 'rings' || spec.form === 'diverge') return draw(spec, [{ label: L, text: '64.20B' }, { label: L, text: '48.10%' }, { label: L, text: '-12.30%' }, { label: L, text: 'n/a' }], C);
  if (spec.form === 'range') return draw(spec, [{ label: L, text: '$200.00', role: 'low' }, { label: L, text: '$400.00', role: 'high' }, { label: L, text: '$310.00', role: 'mark' }, { label: L, text: '$320.00', role: 'mark' }, { label: L, text: 'n/a', role: 'mark' }, { label: L, text: '$290.00', role: 'now' }], C);
  if (spec.form === 'bridge') return draw(spec, [{ label: L, text: '$2.40T', step: 'total' }, { label: L, text: '120,000,000,000', step: 'add' }, { label: L, text: '20,000,000,000', step: 'less' }, { label: L, text: 'n/a', step: 'add' }, { label: L, text: '$2.50T', step: 'total' }], C);
  const spec2 = { ...spec, tones: [...tones, ...C.tones.map(t => ({ is: `${L} ${t}`, tone: t, glyph: tones[0]?.glyph ?? iconNames[0] }))] };
  const results = [...spec2.tones.map(t => t.is), L];
  if (spec.count) return draw(spec2, { head: [spec.count.by], rows: results.flatMap((v, k) => Array.from({ length: k + 1 }, () => [v])) }, C);
  const R = spec.rows ?? {};
  const head = [R.label, R.value, R.max, R.rule, R.result, R.group, R.note].filter(Boolean);
  const cells = (o, k) => head.map(h => (h === R.label ? `${L} ${k + 1}` : h === R.value ? o.v : h === R.max ? o.m : h === R.rule ? o.r : h === R.result ? o.s : h === R.group ? (k % 2 ? `${L} 2` : L) : `${L} ${L} ${L} ${L} ${L}`));
  const rows = [{ v: '1.50', m: '2.00', r: '>= 1', s: results[0] }, { v: 'n/a', m: '2.00', r: '<= 2.5', s: results[1] }, { v: '-0.00', m: '', r: '', s: '' }, ...results.slice(2).map(s => ({ v: '0.40', m: '0.50', r: '> 0', s }))].map(cells);
  return draw(spec2, { head, rows }, C);
}

const charts = exports.flatMap(({ run, doc }) => Object.entries(doc.layers.playback.pointers).filter(([, p]) => p.chart).map(([id, p]) => ({ run, id, chart: p.chart })));

test('the vocabulary names every form the chart lays out, and the kept playbacks lay out every one', () => {
  assert.deepEqual(new Set(K.charts.map(c => c.id)), new Set(forms));
  assert.deepEqual(new Set(charts.map(c => c.chart.form)), new Set(forms));
});

const live = await json(new URL('experience/contracts/live.schema.json', here));
const chartContract = { $defs: live.$defs, $ref: '#/$defs/chart' };
const css = (await text('experience.css')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, ' ');
const styled = new Set([...css.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].map(m => m[1]));
for (const { run, id, chart } of charts) test(`run ${run} ${id}: its ${chart.form} chart, over figures that draw every mark, holds the live contract and draws only styled classes`, () => {
  const drawn = example(chart, { policy: K.stage.chart, words: K.words, label: chart.label, w: chart.w, tones: K.statuses.map(s => s.id) });
  assert(drawn?.chart);
  assert.deepEqual(problems(chartContract, drawn.chart), []);
  const classes = new Set([...strings(drawn.chart)].filter(([k]) => k === 'class').flatMap(([, v]) => v.split(/\s+/)));
  assert.deepEqual([...classes].filter(c => !styled.has(c)), []);
});

// The value box as the stage block draws it: the box a value's foreignObject holds, the class its kind adds, its label
// (the part with the glyph) and its value line (the part shown once the value is read). Read from the block.
function* parts(n) { if (Array.isArray(n)) for (const x of n) yield* parts(x); else if (n && typeof n === 'object') { yield n; for (const v of Object.values(n)) yield* parts(v); } }
const holdsGlyph = n => n?.children?.some(p => p.icon);
const valueBlock = [...parts(Object.values(blocks))].find(n => n.tag === 'foreignObject' && n.children?.some(c => c.children?.some(holdsGlyph)))?.children[0];
const [boxClass, kindClass] = valueBlock?.class ?? [];
const labelClass = valueBlock?.children.find(holdsGlyph)?.class;
const lineClass = valueBlock?.children.find(c => c.class !== labelClass && typeof c.class === 'string' && c.when)?.class;

/**
 * What keeps a value from being clipped (the design's stage.mjs fits): every value box laid out is at least as tall as
 * its kind's box and as wide as its label, and the stylesheet sets the box's padding, border, gap, label line and each
 * kind's value line to the vocabulary's numbers. @param {Record<string, any>} laid the stages @param {string} sheet
 */
function fits(laid, sheet) {
  const V = K.stage.value, box = valueBox(K), found = [];
  // A rule's declarations, by the selector it is written with (one rule a line, as the stylesheet is written).
  const rule = sel => {
    const line = sheet.split('\n').find(l => l.startsWith(`${sel}{`));
    if (!line) return null;
    const body = line.slice(sel.length + 1, line.lastIndexOf('}'));
    return Object.fromEntries(body.split(';').filter(Boolean).map(d => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]));
  };
  const px = v => (v == null ? NaN : Number.parseFloat(v));
  const holds = (sel, prop, want, read = px) => {
    const r = rule(sel), got = r?.[prop] != null ? read(r[prop]) : NaN;
    if (got !== want) found.push(`experience.css ${sel} ${prop} is ${r?.[prop] ?? 'not set'}, the vocabulary's value box says ${want}px`);
  };
  holds(`.${boxClass}`, 'padding', V.padY);
  holds(`.${boxClass}`, 'padding', V.padX, v => px(v.split(/\s+/)[1] ?? v));
  holds(`.${boxClass}`, 'gap', V.gap);
  holds(`.${boxClass}`, 'border', V.border);
  holds(`.${labelClass}`, 'height', V.label);
  holds(`.${labelClass}`, 'line-height', V.label);
  holds(`.${labelClass}`, 'gap', V.glyphGap);
  for (const k of K.shows.filter(k => k.line != null)) {
    const sel = `.${kindClass.replace(/\{[^}]*\}/, k.id)} .${lineClass}`, r = rule(sel);
    const got = r ? px(r['line-height']) + (r.padding ? px(r.padding.split(/\s+/)[0]) * 2 : 0) : NaN;
    if (got !== k.line) found.push(`experience.css ${sel} sets a value line of ${Number.isNaN(got) ? 'nothing' : `${got}px`}, the vocabulary's ${k.id} says ${k.line}px`);
  }
  for (const [id, P] of Object.entries(laid)) {
    for (const v of P.values ?? []) {
      const h = box.h(v.as);
      if (h == null) continue;
      if (v.h < h) found.push(`${id} ${v.id} (${v.label}): its box is ${v.h} tall, a ${v.as} needs ${h}`);
      if (v.w < box.w(v)) found.push(`${id} ${v.id} (${v.label}): its box is ${v.w} wide, its label needs ${Math.round(box.w(v) * 10) / 10}`);
    }
  }
  return found;
}

test('every value box the kept playbacks lay out holds its words, and experience.css draws the box the vocabulary declares', async () => {
  assert(boxClass && kindClass && labelClass && lineClass, 'the stage block draws a value in its box, its label over its value line');
  assert(K.shows.some(k => k.line != null), 'the vocabulary declares a value line');
  const laid = Object.fromEntries(exports.map(x => [x.run, x.doc.layers.playback]));
  assert(Object.values(laid).some(P => P.values.some(v => valueBox(K).h(v.as) != null)), 'the kept playbacks lay out value boxes');
  assert.deepEqual(fits(laid, await text('experience.css')), []);
});
