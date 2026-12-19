// @ts-check
/**
 * Offline qualification only: never served. Formal verification's scenes as the design plays them, put together from this page's
 * served data (registry.json), the design's simulation kept as design evidence (docs/verification/design/inputs.json.gz: the scenes,
 * the subject, the declared obligations, the acts, the providers' contracts and models, the kernels' observations, the invocations, the
 * store's records, the solver's receipts, the pickup hold's SEJ and its edits, and the estate's declaration and delivery as the design
 * took them), and what this repository already keeps: the coding agent's pickup check, approve() as the Foundry's writer writes it, the
 * catalogue's compare-kernel-evidence, circuit maintenance's kernels and drawing, the language profiles and the one navigation.
 * Every document is held to its contract. Nothing is typed: the shared engine's sej/js/verify.js works every disposition out of this.
 *
 *   import { bundle, checked } from './design.mjs'   bundle() → the page's data, as js/view.js and sej/js/verify.js read it
 */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { problems, unknown } from '../contract-check.js';
import { readDeclaration } from '../sej/js/verify-reader.js';
import { bundle as foundryBundle } from '../estate-foundry/design.mjs';

const HERE = new URL('./', import.meta.url);
const text = (/** @type {string} */ f, base = HERE) => fs.readFileSync(new URL(f, base), 'utf8');
const own = (/** @type {string} */ f) => JSON.parse(text(f));
/** The design's inputs, by the path its data names them under: its own relative to its folder, another design's by that design. */
export const inputs = /** @type {Record<string, string>} */ (JSON.parse(gunzipSync(fs.readFileSync(new URL('../../../docs/verification/design/inputs.json.gz', import.meta.url))).toString('utf8')));
const registry = own('registry.json');
const served = new Map(registry.documents.map((/** @type {any} */ d) => [d.file, d.as]));
/** What the catalogue keeps of the documents the design reads from another design, by the name it reads them under. */
const KEPT = { 'api-catalogue-maintenance/data/sej/compare-kernel-evidence.json': '../api-catalogue/data/sej/compare-kernel-evidence.json' };
/** What the shared engine now keeps of this page's own documents: the claim rules every page's verifier reads. */
const ENGINE = { 'data/dispositions.json': '../sej/data/dispositions.json' };
const MINE = 'formal-verification/';

/** A document by the name the design's data gives it. @param {string} name */
export function read(name) {
  const rel = name.startsWith(MINE) ? name.slice(MINE.length) : name;
  if (served.has(rel)) return own(rel);
  const engine = /** @type {Record<string, string>} */ (ENGINE)[rel];
  if (engine) return own(engine);
  if (Object.hasOwn(inputs, rel)) return JSON.parse(inputs[rel]);
  const kept = /** @type {Record<string, string>} */ (KEPT)[name];
  if (kept) { const d = own(kept); delete d.$schema; return d; }
  throw new Error(`no document ${name}`);
}
/** Every name under a folder of the design's own. @param {string} dir */
const dir = (dir) => Object.keys(inputs).filter((k) => k.startsWith(dir + '/') && k.endsWith('.json')).sort();

// ---------------------------------------------------------------- contracts

/** Every contract this page and the shared engine keep, by name and by $id. */
const contracts = new Map(), byId = new Map();
for (const base of ['./', '../sej/']) {
  const reg = JSON.parse(text(base + 'registry.json'));
  for (const file of reg.contracts) {
    const schema = JSON.parse(text(base + file)), name = file.replace(/^contracts\//, '').replace(/\.schema\.json$/, '');
    const refused = unknown(schema);
    if (refused.length) throw new Error(`${base}${file}: ${refused.join(', ')}`);
    if (!contracts.has(name)) contracts.set(name, schema);
    if (schema.$id) byId.set(schema.$id, schema);
  }
}
/**
 * A contract with every reference to another contract (by its $id) drawn in under its own $defs, each one's own references kept within
 * it, so the one check that knows only references within a contract can hold a document to it.
 * @param {any} schema
 */
export function resolved(schema) {
  const root = structuredClone(schema), defs = (root.$defs ??= {});
  /** @type {Map<string, string>} */ const alias = new Map();
  const pull = (/** @type {string} */ id) => {
    if (alias.has(id)) return alias.get(id);
    const ext = byId.get(id);
    if (!ext) throw new Error(`no contract ${id}`);
    const a = 'ext-' + alias.size;
    alias.set(id, a);
    const copy = structuredClone(ext), inner = copy.$defs ?? {};
    delete copy.$defs; delete copy.$id; delete copy.$schema;
    const local = (/** @type {any} */ node) => walk(node, (/** @type {string} */ r) => (r.startsWith('#/$defs/') ? `#/$defs/${a}.${r.slice(8)}` : r === '#' ? `#/$defs/${a}` : r));
    for (const [k, v] of Object.entries(inner)) defs[`${a}.${k}`] = local(v);
    defs[a] = local(copy);
    return a;
  };
  /** @param {any} node @param {(r: string) => string} f */
  function walk(node, f) {
    if (Array.isArray(node)) return node.map((x) => walk(x, f));
    if (!node || typeof node !== 'object') return node;
    const out = /** @type {any} */ ({});
    for (const [k, v] of Object.entries(node)) out[k] = k === '$ref' && typeof v === 'string' ? f(v) : walk(v, f);
    return out;
  }
  const outer = (/** @type {string} */ r) => {
    if (r.startsWith('#')) return r;
    const [id, frag] = r.split('#'), a = pull(id);
    return frag ? `#/$defs/${a}.${frag.replace(/^\/\$defs\//, '')}` : `#/$defs/${a}`;
  };
  const out = walk(root, outer);
  out.$defs = { ...out.$defs, ...defs };
  return out;
}
/** How many documents each contract held. @type {Map<string, number>} */
export const checked = new Map();
/** @param {string} name @param {any} doc @param {string} where */
export function hold(name, doc, where) {
  const schema = contracts.get(name);
  if (!schema) throw new Error(`no contract ${name}`);
  const found = problems(resolved(schema), doc);
  if (found.length) throw new Error(`${where} breaks ${name}: ${found.slice(0, 3).join('; ')}`);
  checked.set(name, (checked.get(name) ?? 0) + 1);
}

// ---------------------------------------------------------------- what is read where it is kept

/** SHA-256 of a text's UTF-16LE code units, as the estate's own read records a statement's digest. @param {string} t */
const utf16 = (t) => crypto.createHash('sha256').update(Buffer.from(t, 'utf16le')).digest('hex');

/**
 * A declaration the estate keeps, read into SEJ by rule (sej/js/verify-reader.js over data/rules.json), with what its delivery evidence recorded of
 * it: each scenario's statement digest worked out here beside the one the estate's read recorded, the reader's authority, and the one real
 * invocation.
 * @param {any} cap
 */
function declarationOf(cap) {
  const R = cap.reads, taken = read(R.from), doc = taken.document, d = readDeclaration(doc, read(R.rules));
  const plain = doc.scenarios.filter((/** @type {any} */ s) => !s.variants);
  const byContract = Object.fromEntries(plain.map((/** @type {any} */ s) => [s.outcomeContract, s.scenarioId]));
  const readingOf = Object.fromEntries(plain.map((/** @type {any} */ s) => [s.scenarioId, d.contracts[s.outcomeContract]?.properties?.reading?.const ?? null]));
  const ev = read(R.delivery).evidence, set = (/** @type {string} */ n) => ev.find((/** @type {any} */ x) => x.result_set === n);
  const bindings = set('invoked_bindings').rows;
  const rows = doc.scenarios.map((/** @type {any} */ s) => {
    const t = s.portBindings?.[0]?.configuration?.statement ?? '', seen = bindings.find((/** @type {any} */ b) => b.capability_id === cap.id && b.scenario_id === s.scenarioId) ?? null;
    const mine = { chars: t.length, digest: utf16(t) };
    return { scenario: s.scenarioId, declared: mine, observed: seen ? { chars: seen.statement_chars, digest: seen.statement_utf16_digest, operation: seen.execution_operation_pk, provider: seen.provider_id, dispatcher: seen.references_repair_dispatcher } : null, same: !!seen && seen.statement_chars === mine.chars && seen.statement_utf16_digest === mine.digest };
  });
  const others = bindings.filter((/** @type {any} */ b) => b.capability_id !== cap.id).map((/** @type {any} */ b) => ({ capability: b.capability_id, scenario: b.scenario_id }));
  const reader = set('reader_identity'), permission = set('reader_permission'), capture = set('capture'), caps = set('capabilities').rows.find((/** @type {any} */ c) => c.capability_id === cap.id);
  const mineB = bindings.filter((/** @type {any} */ b) => b.capability_id === cap.id);
  const authority = { reader: reader.name, type: reader.type_desc, dispatcher: permission.can_execute_repair_dispatcher, references: mineB.filter((/** @type {any} */ b) => b.references_repair_dispatcher).length, bindings: mineB.length, held: permission.can_execute_repair_dispatcher === 0 && mineB.every((/** @type {any} */ b) => b.references_repair_dispatcher === 0) };
  const faces = set('referenced_contract_faces').rows.map((/** @type {any} */ r) => r.contract_id), selected = set('selected_contracts').rows.map((/** @type {any} */ r) => r.declared_id);
  return {
    ...d, byContract, readingOf, from: taken.from, digest: taken.from.digest, meaning: doc.meaning,
    delivery: { rows, others, authority, captured: { at: capture.captured_utc, estate: capture.estate_model_pk, capability: caps }, faces, unreferenced: selected.filter((/** @type {string} */ x) => !faces.includes(x)) },
    invocation: { ...read(R.invocation).evidence, from: read(R.invocation).from },
  };
}

/** approve() as this repository's Foundry writes it, at the writings the scenes use: its sources, its runs on every case, their parity. @param {any} F */
function foundryOf(F) {
  const keep = [F.roles.first, F.roles.whole];
  return {
    roles: F.roles, subject: { repo: F.subject.repo, method: F.subject.method, kernel: F.subject.kernel, language: F.subject.language },
    writings: Object.fromEntries(keep.map((w) => [w, { sources: F.writings[w].sources, root: F.writings[w].root, rules: F.writings[w].rules, forms: F.writings[w].forms, holes: F.writings[w].holes }])),
    runs: Object.fromEntries(keep.map((w) => [w, Object.fromEntries(Object.entries(F.runs[w]).map(([k, r]) => [k, { differences: /** @type {any} */ (r).differences, observed: /** @type {any} */ (r).observed, outcome: /** @type {any} */ (r).lit.outcome }]))])),
    parity: Object.fromEntries(keep.map((w) => [w, F.parity[w]])),
    cases: F.cases.cases.map((/** @type {any} */ k) => ({ id: k.id, from: k.from, original: k.original })),
    learned: F.rules.revisions.find((/** @type {any} */ r) => r.learned) ?? null,
    scope: { tests: F.measures.tests, fromTests: F.measures.testCases, generated: F.measures.generated },
    kernels: F.cm.kernels.profiles,
  };
}

/** The one shell's words the page's own drawing names: navigation.json's, read as the page reads it. */
export function shellOf() {
  const nav = JSON.parse(text('../shell/data/navigation.json'));
  return { places: nav.places, bar: nav.bar, status: nav.status, session: nav.session, trail: nav.trail, dock: nav.dock, rail: nav.rail };
}

/** The language profiles code in colour reads, as the coding agent keeps them. */
export function languagesOf() {
  const L = JSON.parse(text('../agent/data/languages.json')).languages;
  return { json: L.json, java: L.java, sql: L.sql, tsql: L.sql };
}

// ---------------------------------------------------------------- the bundle

export function bundle() {
  checked.clear();
  const doc = (/** @type {string} */ name, /** @type {string} */ file) => { const x = read(MINE + file); hold(name, x, file); return x; };
  const subject = doc('subject', 'data/subject.json'), obligations = doc('obligations', 'data/obligations.json'), dispositions = doc('dispositions', 'data/dispositions.json');
  const providers = doc('providers', 'data/providers.json'), receipts = doc('receipts', 'data/receipts.json');
  const evidence = Object.fromEntries(dir('data/evidence').map((f) => [f.replace(/^data\/evidence\//, '').replace(/\.json$/, ''), doc('evidence', f)]));

  // Every document a world is read from, by the name it is read under: a subject, the design's SEJ and its edits, the catalogue's comparison.
  /** @type {Record<string, any>} */ const docs = {};
  for (const c of subject.capabilities) {
    if (c.reads.kind === 'subject' || c.reads.kind === 'sej') docs[c.reads.from] = read(c.reads.from);
    if (c.reads.kind === 'sej') hold('sej-source', docs[c.reads.from], c.reads.from);
    for (const s of c.states) for (const e of s.edits ?? []) { docs[e] = read(e); hold('edits', docs[e], e); }
  }
  docs[evidence.kernels.compare.from] = read(evidence.kernels.compare.from);
  hold('sej-source', docs[evidence.kernels.compare.from], evidence.kernels.compare.from);
  /** @type {Record<string, any>} */ const declarations = {};
  for (const c of subject.capabilities.filter((/** @type {any} */ x) => x.reads.kind === 'declaration')) {
    declarations[c.id] = declarationOf(c);
    for (const [id, s] of Object.entries(declarations[c.id].sources)) hold('sej-source', s, `${c.id}/${id}`);
  }
  const F = foundryBundle();
  const foundry = subject.capabilities.some((/** @type {any} */ c) => c.reads.kind === 'writing') ? foundryOf(F) : null;

  const surface = doc('surface', 'data/surface.json'), look = doc('look', 'data/look.json'), uses = doc('uses', 'data/uses.json'), needs = doc('needs', 'data/needs.json'), acts = doc('acts', 'data/acts.json');
  doc('fit', 'data/fit.json'); doc('rules', 'data/rules.json');
  const glyphs = read(MINE + 'data/glyphs.json');
  hold('glyphs', glyphs, 'data/glyphs.json');
  /** @type {Record<string, any>} */ const scenes = {};
  for (const f of dir('data/scenes')) { const x = read(MINE + f); hold('scene', x, f); scenes[x.id] = x; }

  return {
    capabilities: subject.capabilities, obligations, dispositions, providers, receipts, evidence, docs, declarations, foundry, cm: F.cm, languages: languagesOf(),
    surface, look, glyphs, acts: acts.acts, uses: uses.uses, needs: needs.needs, needsAbout: needs.about, scenes, shell: shellOf(),
  };
}
