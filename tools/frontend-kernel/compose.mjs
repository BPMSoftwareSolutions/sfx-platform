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
import { applySejEdits } from '../../live-circuit/circuit/sej/js/from-sej.js';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';
import '../../live-circuit/circuit/kernel/js/operators.js';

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
export const moduleOf = (id) => mine(`modules/${id}.json`);
/** Every module, by its file's order. */
export const modules = () => fs.readdirSync(path.join(KERNEL, 'modules')).filter((f) => f.endsWith('.json')).sort().map((f) => f.replace(/\.json$/, ''));
/** @param {any} s */
const beatsOf = (s) => s.chapters.flatMap((/** @type {any} */ c) => c.beats);

/** The digest of what a revision runs: a spec's words and its examples change nothing parity proves, so they never make it stale. @param {Record<string, any>} sources */
export const runsDigest = (sources) => sha256(canonical(Object.fromEntries(Object.entries(sources).map(([k, v]) => { const { feature, examples, ...x } = v; return [k, x]; }))));

/** Each beat after which the sources stand complete enough to run, with their digest. @param {string} id */
export function revisionsOf(id) {
  const m = moduleOf(id);
  const scene = kept().scenes[m.scene];
  /** @type {{ beat: string, n: number, digest: string, sources: Record<string, any> }[]} */
  const out = [];
  /** @type {Record<string, any>} */
  let world = {};
  for (const b of beatsOf(scene)) {
    if (!b.sej?.length) continue;
    world = applySejEdits(world, b.sej);
    if (!m.sources.every((/** @type {string} */ s) => world[s]?.outcomes?.length)) continue;
    const sources = Object.fromEntries(m.sources.map((/** @type {string} */ s) => [s, world[s]]));
    out.push({ beat: b.id, n: out.length + 1, digest: runsDigest(sources), sources });
  }
  return out;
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
