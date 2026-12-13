// @ts-check
/**
 * What the frontend kernel's tools compose from the kept evidence (docs/frontend-kernel/design/scenes.json.gz) and the kernel's own data:
 * each converted file's sources at every revision its scene writes (the scene's SEJ edits applied by the shared engine's applySejEdits, the
 * one home of the SEJ), and each example's input as it was composed when the evidence was kept (a deck and its detail, or a timeline). The
 * sources, the parity run and the fixtures all read it, so the three cannot disagree.
 *
 *   import { KERNEL, kept, moduleOf, modules, revisionsOf, exampleOf, hostsOf } from './compose.mjs'
 *   revisionsOf(module)   each beat after which every source the module names stands with an outcome, and the sources then, by digest
 *   exampleOf(module, e)  the e-th example's composed input: { data: { deck, detail } } or { timeline }
 *   hostsOf(digest)       the host providers' profiles and contracts, from kernel/data/kernel.json, pinned by the hosts module's digest
 */
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import './register.mjs';
import { foundation, hash, mechanicsOf } from './mapping.mjs';
import { applySejEdits } from '../../live-circuit/circuit/sej/js/from-sej.js';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import '../../live-circuit/circuit/kernel/js/operators.js';

// These client graphs can import a retired helper. Register their resolver
// before Node links the first client, including in a fresh proof process.
export const { activeRead, activationEvidence } = await import('../../live-circuit/circuit/api-catalogue/js/publication.js');
export const { foundationEvidence } = await import('../../live-circuit/circuit/api-catalogue/js/consumer.js');

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CIRCUIT = path.join(ROOT, 'live-circuit/circuit');
export const KERNEL = path.join(CIRCUIT, 'kernel');
/** @param {string} p a path under kernel/ */
export const mine = (p) => JSON.parse(fs.readFileSync(path.join(KERNEL, p), 'utf8'));

/** @type {any} */
let evidence = null;
/** The kept evidence, read once. */
export const kept = () => (evidence ??= JSON.parse(gunzipSync(fs.readFileSync(path.join(ROOT, 'docs/frontend-kernel/design/scenes.json.gz'))).toString('utf8')));

/** @param {string} id */
export const moduleOf = (id) => {
  const m = mine(`modules/${id}.json`);
  const { module, revision, app, original, sources } = mine(`written/${id}.json`);
  if (module !== id) throw new Error(`Wrong boundary for ${id}`);
  return { ...m, revision, app, original, sources };
};
/** Every module, by its file's order. */
export const modules = () => fs.readdirSync(path.join(KERNEL, 'modules')).filter((f) => f.endsWith('.json')).sort().map((f) => f.replace(/\.json$/, ''));
/** @param {any} s */
const beatsOf = (s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats);

/** The digest of what a revision runs: a spec's words and its examples change nothing parity proves, so they never make it stale. @param {Record<string, any>} sources */
export const runsDigest = (sources) => sha256(canonical(Object.fromEntries(Object.entries(sources).map(([k, v]) => { const { feature, examples, ...x } = v; return [k, x]; }))));

/** Replay the writer's edits. Each mend advances the rules' revision.
 * Later writings without a scene also run on the bench with the original spec sentences.
 * @param {string} id
 */
export function revisionsOf(id) {
  const m = mine(`modules/${id}.json`), scene = kept().scenes[m.scene];
  const written = kept().written[id];
  /** @type {Record<string, any>} */
  let world = {};
  let n = scene.rules;
  const out = [];
  for (const b of beatsOf(scene)) {
    if (!b.sej?.length) continue;
    if (!b.write && !b.mend) throw new Error(`${id}/${b.id}: no writer selection`);
    n = b.mend?.n ?? n;
    world = applySejEdits(world, b.sej);
    const w = written.find((/** @type {any} */ x) => !x.again && x.n === n && x.beat === b.id);
    if (!w) continue;
    if (runsDigest(world) !== w.digest) throw new Error(`${id}/${b.id}: edits differ from writing ${n}`);
    out.push({ ...w, sources: world });
  }
  for (const w of written) {
    if (w.holes.length || runsDigest(w.sources) !== w.digest) throw new Error(`${id}: incomplete writing ${w.n}`);
    if (!w.again) continue;
    const sources = Object.fromEntries(Object.entries(w.sources).map(([key, src]) => [key, { ...src, feature: world[key].feature }]));
    out.push({ ...w, sources });
  }
  if (out.length !== written.length) throw new Error(`${id}: missing writing`);
  if (!readingPath) return out;
  active ??= activeWritings(JSON.parse(fs.readFileSync(readingPath, 'utf8')));
  return withAnswers(out, active[id]);
}

/** Use the actual observed executable, boundary and credits at every revision on
 * the bench. Only the accepted spec sentences come from the scene.
 * @param {any[]} rows @param {Map<number,any>} results */
export function withAnswers(rows, results) {
  return rows.map(row => {
    const answer = results.get(row.n);
    const sources = Object.fromEntries(Object.entries(row.sources).map(([key, src]) => {
      const { feature, examples, ...executable } = answer.sources[key];
      return [key, { ...executable, feature: src.feature }];
    }));
    return { ...row, app: answer.app, original: answer.original, trace: answer.trace, sources };
  });
}

/** Check every observation before a tool writes any file. The executable digest excludes
 * the feature and examples. Never import either from an answer into the client.
 * @param {{reading: any, written: any}} answer */
export function checkedWritings(answer) {
  const expected = kept();
  if (canonical(answer.reading) !== canonical(expected.reading)) throw new Error('Reading differs from the retained files');
  const checked = /** @type {Record<string, Map<number, any>>} */ ({});
  for (const [id, revisions] of Object.entries(expected.written)) {
    const results = answer.written?.[id];
    if (!Array.isArray(results) || results.length !== revisions.length) throw new Error(`${id}: missing or extra writings`);
    const byRevision = new Map(results.map((r) => [r.n, r]));
    for (const w of revisions) {
      const result = byRevision.get(w.n);
      if (!result || runsDigest(result.sources) !== w.digest) throw new Error(`${id}: writing ${w.n}`);
      for (const key of ['app', 'original', 'trace', 'holes']) {
        if (canonical(result[key]) !== canonical(w[key])) throw new Error(`${id}: ${key} at revision ${w.n}`);
      }
    }
    checked[id] = byRevision;
  }
  return checked;
}

/** @param {any} answer */
export function activeWritings(answer) {
  const active = activeRead(answer.active, answer.active?.catalogDigest);
  const catalogue = { activation: activationEvidence(active, answer.receipts ?? []) };
  const proof = foundationEvidence({ active, catalogue }, foundation);
  if (!proof.served) throw new Error(`Activation has ${proof.passed}/${proof.total} matching observations`);
  const mapping = mechanicsOf(answer.declaration, kept().mechanics);
  return observedWritings(proof.observed, mapping);
}

/** Extract only the answers the active receipt proved, never a second copy of the
 * results alongside the receipt. Default requests must agree with the last revision.
 * @param {any[]} observed @param {any} mapping */
export function observedWritings(observed, mapping) {
  const files = new Map(modules().map(id => [mine(`modules/${id}.json`).file, id]));
  const latest = mapping.writes.revisions.at(-1).n;
  const { id, revision } = mapping.parser.authority;
  const selected = { id, revision, canonical: foundation.addition.canonical };
  /** @type {Record<string, any>} */
  const reading = {}, written = {};
  for (const [i, f] of foundation.fixtures.entries()) {
    const { file, revision: n } = f.input, record = observed[i], result = record?.outcome;
    const module = files.get(file);
    if (record?.command !== f.observation.command || result?.status !== f.outcome || result.code !== null
        || result.file !== file || result.reading?.digest !== f.input.digest || hash(result.authority) !== hash(selected)
        || hash(result.parser) !== hash(foundation.addition.parser) || hash(result.reading) !== hash(kept().reading[file]))
      throw Error('Reading or authority differs: ' + f.from);
    if (n === undefined) reading[file] = result.reading;
    if (!module) continue;
    const w = result.written;
    if (w?.n !== (n ?? latest)) throw Error('Wrong writing revision: ' + f.from);
    if (n !== undefined) (written[module] ??= []).push(w);
    else {
      const explicit = observed.find(r => r.outcome.file === file && r.input.frontend.revision === latest);
      if (!explicit || hash(explicit.outcome.written) !== hash(w)) throw Error('Default writing differs: ' + file);
    }
  }
  return checkedWritings({ reading, written });
}

const readingPath = process.env.SFX_FRONTEND_READING;
/** @type {ReturnType<typeof activeWritings> | undefined} */
let active;

/** Only the active authority may advance a scene to a later writing. @param {string} id */
export function serving(id) {
  const revisions = revisionsOf(id);
  return (readingPath ? revisions : revisions.filter((r) => !r.again)).at(-1);
}

/** The e-th example's input, as it was composed when the evidence was kept. @param {string} id @param {number} e */
export const exampleOf = (id, e) => kept().examples[id][e];

/** The host providers' profiles and contracts, each profiled onto the kernel by its entry and the hosts module's digest. @param {string} digest */
export function hostsOf(digest) {
  const K = mine('data/kernel.json');
  const profiles = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, { kernel: K.kernel.id, profile: `${K.kernel.id}/${h.id}`, entry: `kernel/js/hosts.js#${h.id}`, digest }]));
  const contracts = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, { request: h.request, answer: h.answer }]));
  return { K, profiles, contracts };
}

/** A file's text with its line ends as the repository keeps them, so a digest is the same on every checkout. @param {string} p */
export const text = (p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

/** Until the kernel has nothing left to run. @param {any} kernel */
export const settled = async (kernel) => { while (!kernel.idle()) await new Promise((r) => setImmediate(r)); };

/** How many elements a view draws, as the embody host counts them. @param {any[]} nodes @returns {number} */
const count = (nodes) => nodes.reduce((s, n) => s + (typeof n === 'string' ? 0 : 1 + count(n.children ?? [])), 0);
/** The node an action presses in a view tree, as the parity bench finds the element. @param {any[]} view @param {any} a */
function nodeOf(view, a) {
  const kids = (/** @type {any} */ n) => (n.children ?? []).filter((/** @type {any} */ c) => typeof c !== 'string');
  const cls = (/** @type {any} */ n, /** @type {string} */ c) => String(n.attrs?.class ?? '').split(/\s+/).includes(c);
  const words = (/** @type {any} */ n) => (typeof n === 'string' ? n : n.text ?? (n.children ?? []).map(words).join(''));
  let t = view.find((n) => typeof n !== 'string' && n.tag === 'details' && cls(n, 'authority-tree'));
  for (const label of a.at ?? []) {
    const box = t && kids(t).find((/** @type {any} */ c) => cls(c, 'authority-children'));
    t = box && kids(box).find((/** @type {any} */ d) => d.tag === 'details' && cls(d, 'authority-tree') && words(kids(d).find((/** @type {any} */ s) => s.tag === 'summary') ?? '').startsWith(`${label} · `));
  }
  if (a.do === 'toggle') return t ? { node: t, event: 'toggle', open: !('open' in (t.attrs ?? {})) } : null;
  if (a.do === 'more') { const b = t && kids(t).find((/** @type {any} */ c) => c.tag === 'button'); return b ? { node: b, event: 'click' } : null; }
  if (a.do === 'link') { const nav = view.find((n) => typeof n !== 'string' && n.tag === 'nav'); const links = nav ? kids(nav).filter((/** @type {any} */ c) => c.tag === 'a') : []; const l = links.at(a.n) ?? null; return l ? { node: l, event: 'click' } : null; }
  return null;
}

/**
 * A module's example run through node-page in Node, as tools/frontend-kernel/fixtures.mjs runs it: the hosts answer as the browser's do
 * (embody what it would draw and the view's digest; the clock and the timer the time and ids the example hands both sides). Each action's
 * state before and after, the runs it made and what it handed out are kept.
 * @param {string} id @param {Record<string, any>} sources @param {number} e @param {{ createKernel: any, profiles: any, contracts: any, hosts?: Record<string, any> }} o
 */
export async function drive(id, sources, e, o) {
  const m = moduleOf(id), ex = m.examples[e], input = exampleOf(id, e);
  /** @type {number[]} */
  const handed = [];
  /** @type {{ id: number, port: string }[]} */
  const timers = [];
  /** @type {any[]} */
  let view = [];
  const hosts = {
    embody: (/** @type {any} */ req) => { view = req.view; return { drawn: count(req.view), digest: sha256(canonical(req.view)) }; },
    clock: () => ({ now: handed.shift() ?? NaN }),
    timer: (/** @type {any} */ req) => (req.set ? (timers.push({ id: timers.length + 1, port: req.set.port }), { id: timers.length }) : { cleared: req.clear ?? null }),
    ...(o.hosts ?? {}),
  };
  const kernel = o.createKernel({ app: m.app, sources, profiles: o.profiles, hosts, contracts: o.contracts });
  /** @type {any[]} */
  const out = [];
  for (const port of Object.keys(m.app.ports).filter((p) => m.app.ports[p].out)) kernel.on(port, (/** @type {any} */ d) => out.push({ port, with: d ?? null }));
  kernel.on('failed', (/** @type {any} */ f) => out.push({ failed: f.outcome }));
  if (m.original.kind !== 'machine') await kernel.mount(m.original.region, /** @type {any} */ ({}));
  const steps = [];
  for (const a of ex.actions) {
    const before = structuredClone(kernel.state()), from = kernel.runs.length, handedFrom = out.length;
    handed.splice(0, handed.length, ...(a.now ?? []));
    if (a.do === 'open') await kernel.raise('open', { deck: input.data.deck, detail: input.data.detail });
    else if (a.method === 'new') await kernel.raise(a.port, { ...a.with, timeline: input.timeline });
    else if (a.method || a.get) await kernel.raise(a.port, a.with ?? null);
    else if (a.do === 'fire') { const t = timers.at(-1); if (t) await kernel.raise(t.port, null); }
    else {
      const hit = nodeOf(view, a), b = hit?.node.on?.[hit.event];
      if (b) await kernel.raise(b.port, { ...(b.with ?? {}), ...Object.fromEntries((b.read ?? []).map((/** @type {string} */ p) => [p, p === 'open' ? hit.open : null])) });
    }
    // A raise answers once its own event has run; what it raised runs on. The next action waits until the kernel is idle, as the parity
    // bench's driver waits until it is settled.
    await settled(kernel);
    steps.push({ action: a, before, after: structuredClone(kernel.state()), runs: kernel.runs.slice(from), handed: out.slice(handedFrom) });
  }
  return { kernel, steps, m, ex, input };
}
