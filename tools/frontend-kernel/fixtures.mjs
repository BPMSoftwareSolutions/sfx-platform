// @ts-check
/**
 * Each converted file's fixtures, written from the frontend kernel's own runs. The module's parity examples are replayed through the kernel
 * in Node on its last revision, with the hosts answering as the browser's do (embody answers what it would draw and the view's digest; the
 * clock and the timer the time and ids the example hands both sides). Every run the kernel makes is a candidate: of each source's runs at
 * each outcome, the one that calls the most of its host providers becomes a fixture (the first of those), so a fixture exercises every host its
 * source reaches at that outcome; its host calls' answers are mocked, a scenario it enters held as that scenario's own answers and outcome.
 * The module's cases then give the failure outcomes no example reaches, each from a fixture with values set. A value the examples compose by
 * reference (a deck, a declaration, a timeline) is kept as that reference. Each fixture is run back through the kernel and must end at the
 * outcome it expects before anything is written. Writes live-circuit/circuit/kernel/fixtures/<module>.json; run it when a module's sources
 * change (kernel/fixtures.test.mjs finds them stale by the revision's digest).
 *
 *   node tools/frontend-kernel/fixtures.mjs [module…]
 */
import fs from 'node:fs';
import path from 'node:path';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { checkTurn, turnOf } from '../../live-circuit/circuit/agent/js/frontend-loop.js';
import { createKernel, fixtureRun } from '../../live-circuit/circuit/kernel/js/kernel.js';
import { KERNEL, kept, modules, moduleOf, serving, drive, exampleOf, hostsOf, text } from './compose.mjs';

// The host providers' profiles as the kernels document pins them, by the hosts module's digest.
const { contracts, profiles } = hostsOf(sha256(text(path.join(KERNEL, 'js/hosts.js'))));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : modules();

/** The value at a dotted path. @param {any} v @param {string} p */
const at = (v, p) => p.split('.').reduce((x, k) => (x && typeof x === 'object' ? x[k] : undefined), v);
/** A copy with the value set at a dotted path. @param {any} v @param {string} p @param {any} x */
const setAt = (v, p, x) => { const out = structuredClone(v), keys = p.split('.'); let cur = out; for (const k of keys.slice(0, -1)) cur = cur[k] ??= {}; cur[/** @type {string} */ (keys.at(-1))] = x; return out; };

for (const id of ids) {
  const m = moduleOf(id), rev = /** @type {any} */ (serving(id));
  /** @type {Map<string, any>} */
  const found = new Map();
  const examples = m.examples.map((/** @type {any} */ ex, /** @type {number} */ e) => {
    // What the example composes, kept as its reference in a fixture's given.
    const composed = ex.deck ? exampleOf(id, e).data : null;
    const timeline = ex.actions[0]?.method === 'new' ? exampleOf(id, e).timeline : null;
    const refs = /** @type {[string, any][]} */ ([...(composed ? [['deck', composed.deck], ['detail', composed.detail]] : []), ...(timeline ? [['timeline', timeline]] : [])]);
    const ref = (/** @type {any} */ given) => Object.fromEntries(Object.entries(given ?? {}).map(([k, v]) => { const r = refs.find(([, x]) => canonical(x) === canonical(v)); return [k, r ? { $example: e, at: r[0] } : v]; }));
    return { e, ex, composed, timeline, ref };
  });
  /** @type {any[]} */
  const runs = [];
  for (const { e, ex, ref } of examples) {
    const { kernel } = await drive(id, rev.sources, e, { createKernel, profiles, contracts });
    for (const r of kernel.runs) runs.push({ e, ex, ref, r });
  }
  // One fixture for each source and outcome, the run that calls the most of the source's hosts; a scenario a step enters is answered as its own run was.
  const reach = (/** @type {any} */ run) => new Set(run.steps.filter((/** @type {any} */ s) => s.kind === 'call' && !s.skipped).map((/** @type {any} */ s) => s.provider)).size;
  /** @type {Map<string, number>} */
  const most = new Map();
  const answersOf = (/** @type {any} */ run) => Object.fromEntries(run.steps.filter((/** @type {any} */ s) => s.kind === 'call' && !s.skipped || s.kind === 'scenario').map((/** @type {any} */ s) => [s.name, s.kind === 'scenario' ? { answers: answersOf(s.run), expect: { outcome: s.run.outcome } } : s.each ? s.calls.map((/** @type {any} */ c) => c.answer) : s.calls[0]?.answer]));
  for (const { ex, ref, r } of runs) {
    if (r.caught || !r.outcome) continue;
    const key = `${r.source}#${r.outcome}`;
    if (found.has(key) && reach(r) <= /** @type {number} */ (most.get(key))) continue;
    most.set(key, reach(r));
    const spec = rev.sources[r.source].feature;
    const scenario = spec?.scenarios.find((/** @type {any} */ s) => s.then.includes(`it ends ${r.outcome}`));
    found.set(key, { source: r.source, label: scenario?.title ?? `${r.source} ends ${r.outcome}`, from: `${ex.label} · ${r.why}`, given: ref(r.given), answers: answersOf(r), expect: { outcome: r.outcome } });
  }
  for (const c of m.cases ?? []) {
    const base = found.get(`${c.source}#${c.from}`);
    if (!base) throw new Error(`${id}: case ${c.label} starts from ${c.source} at ${c.from}, which no example reaches`);
    let f = { ...structuredClone(base), label: c.label, from: `case, from ${base.label}`, expect: { outcome: c.expect } };
    for (const [p, v] of Object.entries(c.set)) f = setAt(f, p, v);
    found.set(`${c.source}#${c.expect}`, f);
  }
  // Every fixture run back through the kernel, its references composed again, must end at the outcome it expects.
  const fixtures = [...found.values()];
  for (const f of fixtures) {
    const given = Object.fromEntries(Object.entries(f.given).map(([k, v]) => { const x = /** @type {any} */ (v); if (!x || x.$example === undefined) return [k, v]; const c = exampleOf(id, x.$example); return [k, x.at === 'timeline' ? c.timeline : at(c.data, x.at)]; }));
    const run = await fixtureRun(rev.sources[f.source], { ...f, given }, { contractsOf: (/** @type {string} */ p) => contracts[p] ?? { request: null, answer: null }, resolutionOf: (/** @type {string} */ p) => profiles[p] ?? null, world: rev.sources });
    if (!run.holds) throw new Error(`${id}: ${f.source} on "${f.label}" ended at ${run.outcome ?? JSON.stringify(run.caught)}, not ${f.expect.outcome}`);
  }
  const outcomes = Object.values(rev.sources).flatMap((/** @type {any} */ s) => s.outcomes.map((/** @type {any} */ o) => `${s.id}#${o.id}`));
  const missing = outcomes.filter((o) => !found.has(o));
  if (missing.length) throw new Error(`${id}: no fixture for ${missing.join(', ')}`);
  const failed = checkTurn(turnOf(m.model), { ...rev, mechanics: kept().mechanics, fixtures });
  if (failed) throw new Error(`${id}: conversion reply failed ${failed}`);
  const doc = { $schema: '../contracts/fixtures.schema.json', module: id, revision: { n: rev.n, digest: rev.digest }, fixtures };
  fs.mkdirSync(path.join(KERNEL, 'fixtures'), { recursive: true });
  fs.writeFileSync(path.join(KERNEL, `fixtures/${id}.json`), JSON.stringify(doc, null, 2) + '\n');
  console.log(`${id}: ${fixtures.length} fixtures on revision ${rev.n}, every one held through the kernel`);
}
