// @ts-check
/**
 * Each converted file's fixtures, written from the frontend kernel's own runs. The module's parity examples are replayed through the kernel
 * in Node on its last revision, with the hosts answering as the browser's do (embody answers what it would draw and the view's digest; the
 * clock and the timer the time and ids the example hands both sides). Every run the kernel makes is a candidate: the first run of each source
 * at each outcome becomes a fixture, its host calls' answers mocked, a scenario it enters held as that scenario's own answers and outcome.
 * The module's cases then give the failure outcomes no example reaches, each from a fixture with values set. A value the examples compose by
 * reference (a deck, a declaration, a timeline) is kept as that reference. Each fixture is run back through the kernel and must end at the
 * outcome it expects before anything is written. Writes live-circuit/circuit/kernel/fixtures/<module>.json; run it when a module's sources
 * change (kernel/fixtures.test.mjs finds them stale by the revision's digest).
 *
 * Its runs move to the next action once a raise answers, while what that event raised may still be running (the parity bench waits until the
 * kernel is settled; tools/frontend-kernel/compose.mjs drive() waits until it is idle). So a tick can meet a clock a raised pause has just
 * paused, which is how playback-clock-tick's IDLE is reached; every fixture is then held through the kernel before anything is written.
 *
 *   node tools/frontend-kernel/fixtures.mjs [module…]
 */
import fs from 'node:fs';
import path from 'node:path';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import { createKernel, fixtureRun } from '../../live-circuit/circuit/kernel/js/kernel.js';
import { KERNEL, modules, moduleOf, revisionsOf, exampleOf, hostsOf, text } from './compose.mjs';

// The host providers' profiles as the kernels document pins them, by the hosts module's digest.
const { contracts, profiles } = hostsOf(sha256(text(path.join(KERNEL, 'js/hosts.js'))));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : modules();

/** How many elements a view draws, as the embody host counts them. @param {any[]} nodes @returns {number} */
const count = (nodes) => nodes.reduce((s, n) => s + (typeof n === 'string' ? 0 : 1 + count(n.children ?? [])), 0);
/** The value at a dotted path. @param {any} v @param {string} p */
const at = (v, p) => p.split('.').reduce((x, k) => (x && typeof x === 'object' ? x[k] : undefined), v);
/** A copy with the value set at a dotted path. @param {any} v @param {string} p @param {any} x */
const setAt = (v, p, x) => { const out = structuredClone(v), keys = p.split('.'); let cur = out; for (const k of keys.slice(0, -1)) cur = cur[k] ??= {}; cur[/** @type {string} */ (keys.at(-1))] = x; return out; };

/** The node an action presses in a view tree, as the parity bench finds the element: a tree by its path of member labels, its toggle or its
 * More button, the n-th related link. @param {any[]} view @param {any} a */
function nodeOf(view, a) {
  const kids = (/** @type {any} */ n) => (n.children ?? []).filter((/** @type {any} */ c) => typeof c !== 'string');
  const cls = (/** @type {any} */ n, /** @type {string} */ c) => String(n.attrs?.class ?? '').split(/\s+/).includes(c);
  const text = (/** @type {any} */ n) => (typeof n === 'string' ? n : n.text ?? (n.children ?? []).map(text).join(''));
  let t = view.find((n) => typeof n !== 'string' && n.tag === 'details' && cls(n, 'authority-tree'));
  for (const label of a.at ?? []) {
    const box = t && kids(t).find((/** @type {any} */ c) => cls(c, 'authority-children'));
    t = box && kids(box).find((/** @type {any} */ d) => d.tag === 'details' && cls(d, 'authority-tree') && text(kids(d).find((/** @type {any} */ s) => s.tag === 'summary') ?? '').startsWith(`${label} · `));
  }
  if (a.do === 'toggle') return t ? { node: t, event: 'toggle', open: !('open' in (t.attrs ?? {})) } : null;
  if (a.do === 'more') { const b = t && kids(t).find((/** @type {any} */ c) => c.tag === 'button'); return b ? { node: b, event: 'click' } : null; }
  if (a.do === 'link') { const nav = view.find((n) => typeof n !== 'string' && n.tag === 'nav'); const links = nav ? kids(nav).filter((/** @type {any} */ c) => c.tag === 'a') : []; const l = links.at(a.n); return l ? { node: l, event: 'click' } : null; }
  return null;
}

for (const id of ids) {
  const m = moduleOf(id), rev = /** @type {any} */ (revisionsOf(id).at(-1));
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
  for (const { e, ex, composed, timeline, ref } of examples) {
    const handed = /** @type {number[]} */ ([]);
    /** @type {{ id: number, port: string }[]} */
    const timers = [];
    let view = /** @type {any[]} */ ([]);
    const hosts = {
      embody: (/** @type {any} */ req) => { view = req.view; return { drawn: count(req.view), digest: sha256(canonical(req.view)) }; },
      clock: () => ({ now: handed.shift() ?? NaN }),
      timer: (/** @type {any} */ req) => (req.set ? (timers.push({ id: timers.length + 1, port: req.set.port }), { id: timers.length }) : { cleared: req.clear ?? null }),
    };
    const kernel = createKernel({ app: m.app, sources: rev.sources, profiles, hosts, contracts });
    if (m.original.kind !== 'machine') await kernel.mount(m.original.region, /** @type {any} */ ({}));
    for (const a of ex.actions) {
      handed.splice(0, handed.length, ...(a.now ?? []));
      if (a.do === 'open') await kernel.raise('open', { deck: composed.deck, detail: composed.detail });
      else if (a.method === 'new') await kernel.raise(a.port, { ...a.with, timeline });
      else if (a.method || a.get) await kernel.raise(a.port, a.with ?? null);
      else if (a.do === 'fire') { const t = timers.at(-1); if (t) await kernel.raise(t.port, null); }
      else {
        const hit = nodeOf(view, a), b = hit?.node.on?.[hit.event];
        if (b) await kernel.raise(b.port, { ...(b.with ?? {}), ...Object.fromEntries((b.read ?? []).map((/** @type {string} */ p) => [p, p === 'open' ? hit.open : null])) });
      }
    }
    for (const r of kernel.runs) runs.push({ e, ex, ref, r });
  }
  // One fixture for each source and outcome, the first the runs reach; a scenario a step enters is answered as its own run was.
  const answersOf = (/** @type {any} */ run) => Object.fromEntries(run.steps.filter((/** @type {any} */ s) => s.kind === 'call' && !s.skipped || s.kind === 'scenario').map((/** @type {any} */ s) => [s.name, s.kind === 'scenario' ? { answers: answersOf(s.run), expect: { outcome: s.run.outcome } } : s.each ? s.calls.map((/** @type {any} */ c) => c.answer) : s.calls[0]?.answer]));
  for (const { ex, ref, r } of runs) {
    if (r.caught || !r.outcome) continue;
    const key = `${r.source}#${r.outcome}`;
    if (found.has(key)) continue;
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
  const doc = { $schema: '../contracts/fixtures.schema.json', module: id, revision: { n: rev.n, digest: rev.digest }, fixtures };
  fs.mkdirSync(path.join(KERNEL, 'fixtures'), { recursive: true });
  fs.writeFileSync(path.join(KERNEL, `fixtures/${id}.json`), JSON.stringify(doc, null, 2) + '\n');
  console.log(`${id}: ${fixtures.length} fixtures on revision ${rev.n}, every one held through the kernel${missing.length ? `; no fixture yet for ${missing.join(', ')}` : ''}`);
}
