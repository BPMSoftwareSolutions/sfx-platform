// Formal verification's gain, looking back at code already turned into SEJ (docs/verification/README.md, step 4b). Every installed
// library document's retired original and its SEJ, loaded as both clients load them (the shared loader), answer at every point one step
// from each kept fixture, by the rules in gain/rules.json. A point where they part is a difference parity's kept examples never reached.
// Nothing is admitted and no host is asked: both sides run in this process.
//   node --import ./tools/frontend-kernel/register.mjs tools/verification/gain.mjs [--newest] [--keep] [file.js ...]
// --newest measures each document written again by the newest rules in memory, as the migration tools write it, instead of as installed:
// what a rewrite would bring. It fetches the parser's pinned archive and installs nothing. --keep writes the report to
// docs/verification/gain/<measure>.json; files limit it to those documents.
import fs from 'node:fs';
import { observed } from './attempt-log.mjs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sha256, canonical } from '../../live-circuit/circuit/sej/js/declaration.js';
import { problems } from '../../live-circuit/circuit/contract-check.js';
import { resolveInputs } from '../frontend-kernel/retained.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CIRCUIT = path.join(ROOT, 'live-circuit/circuit');
const here = (/** @type {string} */ p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url), 'utf8'));
export const RULES = here('./gain/rules.json');
const RULES_CONTRACT = here('./gain/contracts/rules.schema.json');
export const REPORT_CONTRACT = here('./gain/contracts/report.schema.json');
/** Where each measure's report is kept. */
export const KEPT = {
  'installed-conversions': path.join(ROOT, 'docs/verification/gain/installed-conversions.json'),
  'newest-rules': path.join(ROOT, 'docs/verification/gain/newest-rules.json'),
};
const SAYS = {
  'installed-conversions': 'Every installed library document, its retired original beside its SEJ, at every point one step from each kept fixture (tools/verification/gain/rules.json). Reported only for this checkout and environment.',
  'newest-rules': "Every installed library document written again by the newest rules in memory, its SEJ on a kernel in this process without the boot's verification, beside its retired original at every point one step from each kept fixture (tools/verification/gain/rules.json). A writing that leaves code is listed by its holes and not run. Nothing is installed. Reported only for this checkout and environment.",
};
const lf = (/** @type {string} */ t) => t.replaceAll('\r\n', '\n');
{ const p = problems(RULES_CONTRACT, RULES); if (p.length) throw Error('gain/rules.json: ' + p.join('; ')); }

/** Every installed library document under live-circuit/circuit/, by its module relative to it. @returns {string[]} */
export function installedLibraries() {
  /** @type {string[]} */ const out = [];
  const scan = (/** @type {string} */ dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!['retirement', 'node_modules'].includes(e.name)) scan(p); continue; }
      if (!e.name.endsWith('.sej.json')) continue;
      const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (doc.written?.original?.kind === 'library' && doc.parity?.copy?.path) out.push(path.relative(CIRCUIT, p).split(path.sep).join('/').replace(/\.sej\.json$/, '.js'));
    }
  };
  scan(CIRCUIT);
  return out.sort();
}

const kindOf = (/** @type {any} */ v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
/** @type {Record<string, (v: any) => any[]>} */
const DERIVED = {
  'append-x': (v) => [v + 'x'], 'first-character': (v) => [v.slice(0, 1)], 'upper-case': (v) => [v.toUpperCase()],
  'plus-one': (v) => [v + 1], 'minus-one': (v) => [v - 1], negated: (v) => [!v],
  empty: (v) => [Array.isArray(v) ? [] : {}], 'first-only': (v) => [v.slice(0, 1)], reversed: (v) => [[...v].reverse()], twice: (v) => [[...v, ...v]],
};
const named = (/** @type {any} */ x) => (JSON.stringify(x) ?? 'undefined').slice(0, 60);
/**
 * Every value one step from v, each with how it was made: another value of its kind, a derived one, and within a list or a record (to the
 * rules' depth) its first item varied, or one field missing or varied. @param {any} v @param {number} depth @param {string} at
 * @returns {{ value: any, how: string }[]}
 */
export function stepsFrom(v, depth = 0, at = '') {
  const k = kindOf(v), rule = RULES.kinds[k], out = [];
  if (!rule) return [];
  for (const x of rule.values) out.push({ value: x, how: `${at || 'it'} → ${named(x)}` });
  for (const d of rule.derived) {
    if (DERIVED[d]) for (const x of DERIVED[d](v)) out.push({ value: x, how: `${at || 'it'} ${d}` });
    else if (d === 'first-item-varied' && v.length && depth < RULES.depth)
      for (const x of stepsFrom(v[0], depth + 1, `${at}[0]`)) out.push({ value: [x.value, ...v.slice(1)], how: x.how });
    else if ((d === 'field-missing' || d === 'field-varied') && depth < RULES.depth)
      for (const f of Object.keys(v)) {
        if (d === 'field-missing') { const { [f]: _, ...rest } = v; out.push({ value: rest, how: `${at}.${f} missing` }); }
        else for (const x of stepsFrom(v[f], depth + 1, `${at}.${f}`)) out.push({ value: { ...v, [f]: x.value }, how: x.how });
      }
  }
  return out;
}

const text = (/** @type {any} */ v) => { try { return JSON.stringify(v === undefined ? null : v) ?? 'null'; } catch { return '"unserializable"'; } };
/** What a function answers on a copy of its arguments: its value as JSON, or that it failed. @param {Function} f @param {any[]} args */
async function answerOf(f, args) {
  try {
    let r = f(...structuredClone(args));
    if (r && typeof r.then === 'function') r = await r;
    return { value: text(r) };
  } catch (e) { return { failed: String(/** @type {any} */ (e)?.message ?? e).slice(0, 120) }; }
}
/** Whether two answers part only where the original held undefined (the rules' convention class). @param {string} a @param {string} b */
export function conventionOnly(a, b) {
  const same = (/** @type {any} */ x, /** @type {any} */ y) => {
    if (typeof x === 'string' && typeof y === 'string') return x.replaceAll('undefined', 'null') === y.replaceAll('undefined', 'null');
    if (x === null || y === null || typeof x !== 'object' || typeof y !== 'object') return x === y;
    if (Array.isArray(x) !== Array.isArray(y)) return false;
    if (Array.isArray(x)) return x.length === y.length && x.every((v, i) => same(v, y[i]));
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (!same(x[k] ?? null, y[k] ?? null)) return false;
    return true;
  };
  return same(JSON.parse(a), JSON.parse(b));
}
/** The first place two answers part, by its path. @param {any} x @param {any} y @returns {string | null} */
function partingOf(x, y, at = '$') {
  if (JSON.stringify(x) === JSON.stringify(y)) return null;
  if (x && y && typeof x === 'object' && typeof y === 'object' && Array.isArray(x) === Array.isArray(y))
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) { const d = partingOf(x[k], y[k], `${at}.${k}`); if (d) return d; }
  return at;
}
const shown = (/** @type {{value?: string, failed?: string}} */ a) => (a.failed !== undefined ? 'failed: ' + a.failed : a.value ?? '').slice(0, 200);

/**
 * The newest rules, ready to write documents again in memory as the migration tools write them (tools/frontend-kernel/writing/modules.mjs).
 * Each writing's SEJ runs on a kernel in this process, without the boot's verification; a writing that leaves code is not run.
 * @param {string[]} files modules relative to live-circuit/circuit/
 */
export async function newestRules(files) {
  const [{ qualifyModules, latest, inventory }, { graphOf }, { createKernel }, { standIn }] = await Promise.all([
    import('../frontend-kernel/writing/modules.mjs'), import('../frontend-kernel/writing/graph.mjs'),
    import('../../live-circuit/circuit/kernel/js/kernel.js'), import('../../live-circuit/circuit/kernel/js/stand-in.js'),
  ]);
  const idOf = new Map([...inventory({ includeRetired: true })].map(([id, p]) => [path.relative(CIRCUIT, p).split(path.sep).join('/').replace(/^retirement\//, ''), id]));
  for (const f of files) if (!idOf.has(f)) throw Error('Not in the frontend kernel inventory: ' + f);
  const graph = await graphOf(await qualifyModules(), files.map((f) => idOf.get(f)));
  return {
    revision: latest,
    /** @param {string} file */
    writingOf(file) {
      const { written: w, code } = graph.read(idOf.get(file));
      if (!w) throw Error(`${file}: not written (${code})`);
      const holes = w.holes.map((/** @type {any} */ h) => ({ source: h.source, line: h.line, node: h.node }));
      if (holes.length) return { revision: w.n, holes, module: null };
      const kernel = createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true });
      return { revision: w.n, holes, module: standIn(w, () => kernel), digest: sha256(canonical([w.app, w.sources])) };
    },
  };
}

/**
 * One document measured: its SEJ as installed, or a candidate writing of it (newestRules), at the points its kept fixtures give.
 * @param {string} file a module relative to live-circuit/circuit/ @param {{ revision: number, holes: any[], module: any, digest?: string }} [candidate]
 * @param {Set<string>} [only] Specific retained witnesses to recheck, never used for the full report.
 * @param {boolean} [firstFinding] Stop after the first difference or refusal in either diagnostic arm.
 */
export async function measureDocument(file, candidate, only, firstFinding = false) {
  const at = path.join(CIRCUIT, file.replace(/\.js$/, '.sej.json')), raw = lf(fs.readFileSync(at, 'utf8')), doc = JSON.parse(raw);
  const t0 = performance.now();
  /** @type {any} */ const row = { file, digest: sha256(raw), original: doc.parity.copy.digest, revision: candidate?.revision ?? doc.written.revision?.n ?? 0, exports: 0, fixtures: 0, points: 0, ms: 0, 'points-not-agreeing': [] };
  if (candidate?.holes.length) return { ...row, holes: candidate.holes };
  if (candidate?.digest) row.candidate = candidate.digest;
  const inputs = createHash('sha256');
  const sej = candidate?.module ?? await import(pathToFileURL(path.join(CIRCUIT, file)).href);
  const original = await import(pathToFileURL(path.join(CIRCUIT, doc.parity.copy.path)).href);
  const fixtures = resolveInputs(doc.evidence ?? { fixtures: [] }).fixtures ?? [];
  const { construct, out } = doc.written.original;
  exportsLoop: for (const [i, c] of construct.entries()) {
    const id = doc.written.sources[i], name = Object.keys(out).find((n) => out[n] === c.port);
    if (!id?.endsWith('-' + c.port)) throw Error(`${file}: source ${id} is not port ${c.port}`);
    if (c.type !== 'function' || !name || typeof original[name] !== 'function' || typeof sej[name] !== 'function') continue;
    const kept = fixtures.filter((/** @type {any} */ f) => f.source === id);
    row.exports++; row.fixtures += kept.length;
    const seen = new Set();
    for (const fx of kept) {
      const base = c.params.map((/** @type {any} */ p) => fx.given?.[p.name]);
      const points = [{ args: base, step: 'the fixture itself' }];
      base.forEach((/** @type {any} */ v, /** @type {number} */ j) => {
        for (const x of stepsFrom(v)) points.push({ args: base.map((/** @type {any} */ b, /** @type {number} */ n) => (n === j ? x.value : b)), step: `${c.params[j].name}: ${x.how}` });
      });
      for (const { args, step } of points) {
        if (only && !only.has(JSON.stringify([name, fx.label, step]))) continue;
        // A missing parameter and an explicit null are distinct. Both functions receive identical, independent copies.
        const key = JSON.stringify(args.map((/** @type {any} */ a) => a === undefined ? [] : [a]));
        const point = createHash('sha256').update(key).digest('hex');
        if (seen.has(point)) continue;
        seen.add(point); row.points++;
        inputs.update(name).update('\0').update(key).update('\n');
        const o = await answerOf(original[name], args);
        const w = await answerOf(sej[name], args);
        if (o.failed === undefined && w.failed === undefined && o.value === w.value) continue;
        /** @type {any} */ const p = { export: name, fixture: fx.label, step };
        if (o.failed !== undefined && w.failed !== undefined) p.class = 'bothFailed';
        else if (o.failed !== undefined) p.class = 'lenient';
        else if (w.failed !== undefined) p.class = 'refused';
        else if (conventionOnly(/** @type {string} */ (o.value), /** @type {string} */ (w.value))) p.class = 'convention';
        else { p.class = 'differs'; p.where = partingOf(JSON.parse(/** @type {string} */ (o.value)), JSON.parse(/** @type {string} */ (w.value))); }
        p.original = shown(o); p.sej = shown(w);
        row['points-not-agreeing'].push(p);
        if (firstFinding && RULES.classes[p.class].finding) break exportsLoop;
      }
    }
  }
  row.inputs = 'sha256:' + inputs.digest('hex');
  row.ms = Math.round(performance.now() - t0);
  return row;
}

const count = (/** @type {any[]} */ rows, /** @type {string} */ c) => rows.reduce((n, r) => n + r['points-not-agreeing'].filter((/** @type {any} */ p) => p.class === c).length, 0);
/** The report over the documents measured. @param {any[]} rows @param {keyof typeof KEPT} [measure] */
export function reportOf(rows, measure = 'installed-conversions') {
  const dirty = execFileSync('git', ['status', '--porcelain', '--untracked-files=no', '--', 'live-circuit', 'tools/verification'], { cwd: ROOT }).toString().trim();
  const findings = Object.keys(RULES.classes).filter((c) => RULES.classes[c].finding);
  return {
    $schema: '../../../tools/verification/gain/contracts/report.schema.json',
    measure,
    says: SAYS[measure],
    at: new Date().toISOString().slice(0, 16) + 'Z',
    checkout: execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], { cwd: ROOT }).toString().trim() + (dirty ? ' (uncommitted)' : ''),
    environment: { node: process.version, platform: `${os.platform()} ${os.arch()}` },
    rules: sha256(canonical(RULES)),
    documents: rows,
    totals: {
      documents: rows.length,
      exports: rows.reduce((n, r) => n + r.exports, 0),
      fixtures: rows.reduce((n, r) => n + r.fixtures, 0),
      points: rows.reduce((n, r) => n + r.points, 0),
      findings: rows.filter((r) => r['points-not-agreeing'].some((/** @type {any} */ p) => findings.includes(p.class))).length,
      differs: count(rows, 'differs'), refused: count(rows, 'refused'), lenient: count(rows, 'lenient'), convention: count(rows, 'convention'),
      bothFailed: count(rows, 'bothFailed'),
      ms: rows.reduce((n, r) => n + r.ms, 0),
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2), keep = args.includes('--keep'), newest = args.includes('--newest'), files = args.filter((a) => !a.startsWith('--'));
  const all = installedLibraries(), measure = newest ? 'newest-rules' : 'installed-conversions';
  for (const f of files) if (!all.includes(f)) throw Error('Not an installed library document: ' + f);
  if (keep && files.length) throw Error('--keep measures every installed library document');
  const writer = newest ? await newestRules(files.length ? files : all) : null;
  const rows = [];
  for (const file of files.length ? files : all) {
    const r = await observed('comparison', file, () => measureDocument(file, writer?.writingOf(file)),
      row => !row.points || row.holes ? 'incomplete' : row['points-not-agreeing'].length ? 'different' : 'matched');
    rows.push(r);
    if (r.holes) { console.log(`${file} r${r.revision}: leaves code at ${r.holes.map((/** @type {any} */ h) => `${h.source}:${h.line} ${h.node}`).join(', ')}; not run`); continue; }
    const by = Object.fromEntries(Object.keys(RULES.classes).map((c) => [c, r['points-not-agreeing'].filter((/** @type {any} */ p) => p.class === c).length]));
    console.log(`${file} r${r.revision}: ${r.exports} exports, ${r.fixtures} fixtures, ${r.points} points; differs ${by.differs}, refused ${by.refused}, lenient ${by.lenient}, convention ${by.convention}; ${r.ms} ms`);
    for (const p of r['points-not-agreeing'].filter((/** @type {any} */ p) => RULES.classes[p.class].finding)) console.log(`    ${p.class} ${p.export} | ${p.step}${p.where ? ' | at ' + p.where : ''}`);
  }
  const report = reportOf(rows, measure);
  const p = problems(REPORT_CONTRACT, report);
  if (p.length) throw Error('The report breaks its contract: ' + p.slice(0, 5).join('; '));
  console.log(JSON.stringify(report.totals));
  if (keep) {
    fs.mkdirSync(path.dirname(KEPT[measure]), { recursive: true });
    fs.writeFileSync(KEPT[measure], JSON.stringify(report, null, 1) + '\n');
    console.log('Kept ' + path.relative(ROOT, KEPT[measure]));
  }
}
