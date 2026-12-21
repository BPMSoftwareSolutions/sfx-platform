// @ts-check
/**
 * Offline qualification only: never served. Deterministic scenario resolution's scenes as the design plays them, put together from Project
 * code's served data (agent/registry.json: frontend/data/resolution/), the design's simulation kept as design evidence
 * (docs/frontend-kernel/design/resolution.json.gz: the scenes, the drawing project with its first revision as taken and the later ones as SEJ
 * edits, the declarations and the assembly's members, the evidence sets, the qualification's measurements, the assembly review's recorded
 * runs, the wording, and the resolver with its fixtures), and what this repository already keeps: the shared engine's kernels and drawing,
 * the coding agent's language profiles and the one navigation. Every document is held to its contract, and every file a document names
 * with its bytes is held to them. Nothing is typed: agent/js/resolution.js works every disposition out of this by running the resolver
 * through the kernel.
 *
 *   import { bundle, checked, hold } from './resolution-design.mjs'   bundle() → the data agent/js/resolution.js and resolution-view.js read
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { problems, unknown } from '../../contract-check.js';
import { W } from '../../workbench/js/data.js';
import { J } from '../../sej/js/data.js';
import { sha256, canonical } from '../../sej/js/declaration.js';

const AGENT = new URL('../', import.meta.url);
const text = (/** @type {string} */ f, base = AGENT) => fs.readFileSync(new URL(f, base), 'utf8');
const own = (/** @type {string} */ f) => JSON.parse(text(f));
/** The design's kept evidence, by the path its data names each document under, relative to the design. */
export const inputs = /** @type {Record<string, string>} */ (JSON.parse(gunzipSync(fs.readFileSync(new URL('../../../../docs/frontend-kernel/design/resolution.json.gz', import.meta.url))).toString('utf8')));
const registry = own('registry.json');
/** Project code's served documents, by the design's name for each (data/<name>.json). */
const SERVED = new Map(registry.documents.filter((/** @type {any} */ d) => d.file.startsWith('frontend/data/resolution/')).map((/** @type {any} */ d) => [d.file.replace('frontend/data/resolution/', 'data/'), d.file]));
/** A document by the name the design's data gives it: served where Project code serves it, else kept. @param {string} name */
export function read(name) {
  const served = SERVED.get(name);
  if (served) return own(served);
  if (Object.hasOwn(inputs, name)) return JSON.parse(inputs[name]);
  throw new Error(`no document ${name}`);
}
/** A kept file held to the bytes a document names it with. @param {string} name @param {string} bytes */
function pinned(name, bytes) {
  if (!Object.hasOwn(inputs, name)) throw new Error(`no kept ${name}`);
  const got = `sha256:${crypto.createHash('sha256').update(Buffer.from(inputs[name], 'utf8')).digest('hex')}`;
  if (got !== bytes) throw new Error(`${name} is ${got}, not the ${bytes} it is named with`);
  return JSON.parse(inputs[name]);
}
/** Every kept name under a folder of the design's. @param {string} dir */
const dir = (dir) => Object.keys(inputs).filter((k) => k.startsWith(dir + '/') && k.endsWith('.json')).sort();

// ---------------------------------------------------------------- contracts

/** The contracts the design's documents are held to: Project code's resolution-<name>, by the design's name, and the shared engine's. */
const contracts = new Map(), byId = new Map();
const take = (/** @type {string} */ name, /** @type {any} */ schema, /** @type {string} */ file) => {
  const refused = unknown(schema);
  if (refused.length) throw new Error(`${file}: ${refused.join(', ')}`);
  if (!contracts.has(name)) contracts.set(name, schema);
  if (schema.$id) byId.set(schema.$id, schema);
};
for (const file of registry.contracts) {
  const m = /^frontend\/contracts\/resolution-([a-z-]+)\.schema\.json$/.exec(file);
  if (m) take(m[1], own(file), file);
}
const sejRegistry = JSON.parse(text('../sej/registry.json'));
for (const file of sejRegistry.contracts) take(file.replace(/^contracts\//, '').replace(/\.schema\.json$/, ''), JSON.parse(text('../sej/' + file)), 'sej/' + file);

/**
 * A contract with every reference to another contract (by its $id) drawn in under its own $defs, so the one check that knows only references
 * within a contract can hold a document to it.
 * @param {any} schema
 */
function resolved(schema) {
  const defs = /** @type {Record<string, any>} */ ({}), alias = new Map();
  /** @param {any} node @param {(r: string) => string} f @returns {any} */
  const walk = (node, f) => Array.isArray(node) ? node.map((x) => walk(x, f)) : !node || typeof node !== 'object' ? node
    : Object.fromEntries(Object.entries(node).map(([k, v]) => [k, k === '$ref' && typeof v === 'string' ? f(v) : walk(v, f)]));
  const pull = (/** @type {string} */ id) => {
    if (alias.has(id)) return alias.get(id);
    const ext = byId.get(id);
    if (!ext) throw new Error(`no contract ${id}`);
    const a = 'ext-' + alias.size;
    alias.set(id, a);
    const copy = structuredClone(ext), inner = copy.$defs ?? {};
    delete copy.$defs; delete copy.$id; delete copy.$schema;
    const local = (/** @type {any} */ n) => walk(n, (r) => (r.startsWith('#/$defs/') ? `#/$defs/${a}.${r.slice(8)}` : r === '#' ? `#/$defs/${a}` : outer(r)));
    for (const [k, v] of Object.entries(inner)) defs[`${a}.${k}`] = local(v);
    defs[a] = local(copy);
    return a;
  };
  /** @param {string} r */
  function outer(r) {
    if (r.startsWith('#')) return r;
    const [id, frag] = r.split('#'), a = pull(id);
    return frag ? `#/$defs/${a}.${frag.replace(/^\/\$defs\//, '')}` : `#/$defs/${a}`;
  }
  const out = walk(schema, outer);
  out.$defs = { ...(out.$defs ?? {}), ...defs };
  return out;
}
/** How many documents each contract held. @type {Map<string, number>} */
export const checked = new Map();
/** A document held to a contract by name, or to one of its definitions (name#/$defs/x). @param {string} id @param {any} doc @param {string} where */
export function hold(id, doc, where) {
  const [name, frag] = id.split('#'), schema = contracts.get(name);
  if (!schema) throw new Error(`no contract ${name}`);
  const whole = resolved(schema), found = problems(frag ? { $defs: whole.$defs, $ref: '#' + frag } : whole, doc);
  if (found.length) throw new Error(`${where} breaks ${id}: ${found.slice(0, 3).join('; ')}`);
  checked.set(name, (checked.get(name) ?? 0) + 1);
}

// ---------------------------------------------------------------- the bundle

/** The resolver's fixtures, each its facts and declarations put together from the example and its change. @param {any} F */
function fixturesOf(F) {
  const decl = (/** @type {any} */ x) => ({ ...F.declarations.stock, ...F.declarations[x.as], ...(x.change ?? {}) });
  return F.fixtures.map((/** @type {any} */ f) => ({ id: f.id, label: f.label, about: f.twin ? `${f.twin}` : f.label, expect: f.expect, ...(f.twin ? { twin: f.twin } : {}), given: { facts: { ...F.facts, ...f.facts }, declarations: f.declarations.map(decl), project: F.project } }));
}

/** The one shell's words the page's own drawing names: navigation.json's, read as the page reads it. */
export function shellOf() {
  const nav = JSON.parse(text('../shell/data/navigation.json'));
  return { places: nav.places, bar: nav.bar, status: nav.status, session: nav.session, trail: nav.trail, dock: nav.dock, rail: nav.rail };
}

export function bundle() {
  checked.clear();
  const doc = (/** @type {string} */ name, /** @type {string} */ file) => { const x = read(file); hold(name, x, file); return x; };
  const kept = doc('project', 'data/project.json'), evidence = doc('evidence', 'data/evidence.json'), obligations = doc('obligations', 'data/obligations.json');
  // How a project is read is served (data/resolution/reading.json): the kept project reads it as Project code serves it.
  const { $schema: _, ...reading } = doc('reading', 'data/reading.json');
  if (canonical(reading) !== canonical(kept.reading)) throw new Error('the served reading is not the reading the design took');
  const project = { ...kept, reading };
  const ruleset = doc('ruleset', 'data/ruleset.json'), F = doc('fixtures', 'data/fixtures.json'), dispositions = doc('dispositions', 'data/dispositions.json');
  const acts = doc('acts', 'data/acts.json'), wording = doc('wording', 'data/wording.json');
  // The assembly's members, and the runs the assembly review kept for it, held to their bytes and to the part of the contract they are.
  const asm = doc('assembly', 'data/assembly.json'), traces = pinned(asm.runs.file, asm.runs.bytes).traces;
  hold('assembly#/$defs/traces', traces, asm.runs.file);
  for (const t of traces) if (!obligations.cases.some((/** @type {any} */ c) => c.id === t.test)) throw new Error(`${asm.runs.file} runs ${t.test}, which no case declares`);
  for (const m of asm.members) if (!obligations.obligations.some((/** @type {any} */ o) => o.id === m)) throw new Error(`data/assembly.json names ${m}, which no obligation declares`);
  /** @type {Record<string, any>} */ const taken = {}, edits = {};
  for (const r of project.revisions) {
    if (r.taken) { taken[r.taken.file] = pinned(r.taken.file, r.taken.bytes); hold('taken', taken[r.taken.file], r.taken.file); }
    if (r.edits) { edits[r.edits] = read(r.edits); hold('sej-edit', edits[r.edits], r.edits); }
  }
  for (const o of obligations.obligations) hold('feature-spec', o.spec, `data/obligations.json ${o.id} spec`);
  for (const [k, d] of Object.entries(F.declarations)) if (/** @type {any} */ (d).spec) hold('feature-spec', /** @type {any} */ (d).spec, `data/fixtures.json ${k} spec`);
  const resolver = read(ruleset.source);
  hold('sej-source', resolver, ruleset.source);
  // The qualification's measurements, held to the digest the evidence names.
  const qualification = pinned(evidence.real.file, evidence.real.bytes);

  // Every circuit is drawn with the shared engine's drawing, the page kernel among its kernels.
  const K = JSON.parse(text('../sej/data/kernels.json'));
  const cm = { ...W, kernels: { kernels: K.kernels, profiles: K.profiles }, models: { providers: [] }, sej: J.sej, strip: W.surface.panels.strip, panels: W.surface.panels };
  const L = own('data/languages.json').languages;

  const surface = doc('surface', 'data/surface.json'), look = doc('look', 'data/look.json'), uses = doc('uses', 'data/uses.json'), needs = doc('needs', 'data/needs.json');
  doc('fit', 'data/fit.json');
  const glyphs = doc('glyphs', 'data/glyphs.json');
  /** @type {Record<string, any>} */ const found = {};
  for (const f of dir('data/scenes')) { const x = read(f); hold('scene', x, f); found[x.id] = x; }
  const scenes = Object.fromEntries([...uses.uses.map((/** @type {any} */ u) => u.scene), ...Object.keys(found)].filter((id, i, a) => found[id] && a.indexOf(id) === i).map((id) => [id, found[id]]));

  return {
    project, taken, edits, evidence, qualification: { observed: qualification.observed, counterexample: qualification.counterexample, coverage: qualification.coverage },
    obligations, resolver, ruleset: { ...ruleset, digest: sha256(canonical(resolver)) }, fixtures: { about: F.about, fixtures: fixturesOf(F) },
    dispositions, acts: acts.acts, wording, assembly: { about: asm.about, members: asm.members, runs: { ...asm.runs, traces: traces.map((/** @type {any} */ t) => ({ test: t.test, revision: t.revision, visits: t.visits, capture: t.capture ?? [] })) } },
    cm, languages: { json: L.json, javascript: L.javascript, gherkin: L.gherkin },
    surface, look, glyphs, uses: uses.uses, usesAbout: uses.about, needs: needs.needs, needsAbout: needs.about, scenes, shell: shellOf(),
  };
}
