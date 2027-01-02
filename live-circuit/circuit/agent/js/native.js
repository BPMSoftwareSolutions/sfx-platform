// @ts-check
/**
 * Project code in the language the engineer already uses: a native project opened and edited, a capability found from the caret, its
 * binding written in, the client built and run, a rule the engineer wrote extracted into a capability, verified, published and used again
 * in another language, then the same journey walked by the agent (js/native-walk.js) and recorded. Its scenarios are those of
 * the nine features in data/resolution/features that native-project-js provides for, and the branch that answers each says which above it.
 * Every step here is a rule, never a model:
 *
 *   - The language service reads the file open: its namespace, imports and the dependencies its project declares.
 *   - The capability finder searches the index it is given from the words typed at the caret, every match by identity and version.
 *   - The binding generator (agent/js/generate-capability-binding.sej.json) writes the contract's file, the file that sends the call and one
 *     edit at each place the project needs it, by its language's rules (data/resolution/native/bindings/<language>.json).
 *   - A case runs through the circuit's kernels on the answers its providers recorded (runOf). A live run is asked for apart and admitted apart.
 *   - The rule reader reads each branch of the engineer's method with the language profile's own reader (readExpression), and answers the
 *     range it can't read where it stands. What is no branch stays native.
 *   - The result comparer works the native rule out by its language's rules (valueOf) beside the circuit's run on every case.
 *
 * It is pure: it runs nothing outside the page, grants no authority, publishes nothing and uploads nothing. In a project of the engineer's
 * own (js/native-project.js) each press whose work is a provider's waits on the need that provider fills (natNeedOf, data/resolution/needs.json),
 * and the nine scenes replay from kept evidence in the checks alone (frontend/resolution-design.mjs).
 *
 * Every word is data/resolution/native.json's and every glyph a role of it; nothing the data holds is written here.
 *
 *   natStart(D) · natPress(D, s, id) · natType(D, s, t, text) · natField(D, s, t) · natData(D, s) · natDocs(D, s) · natCounts(key)
 *   natPresent(D, s) · natActive(D, s) · natPath(s) · natNeedOf(D, id) · projectOf(D, asked) · namesOf(D, language, name) · unsavedOf(D, n)
 */
import { cased, readExpression, valueOf, projectCircuit } from '../../sej/js/expression.js';
import { applySejEdits } from '../../sej/js/from-sej.js';
import { featureOfGherkin, gherkinOf } from '../../sej/js/feature.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { openSej } from '../../kernel/js/open-sej.js';
import { reservedIn, specificationOf } from './syntax.js';
import { runOf, projectData, buildKernels } from './build.js';
import { walkStart, walkPress, walkType, walkData, walkDocs, walkField, walkFrames, noticed, guidanceOf } from './native-walk.js';

/** The binding generator, the language service, the page walker, the run admission and the screen recorder. None calls a provider, so each
 * answers at once. */
const { generateCapabilityBinding } = await openSej('agent/js/generate-capability-binding.sej.json');
const { resolveLanguageService } = await openSej('agent/js/resolve-language-service.sej.json');
const { walkPage } = await openSej('agent/js/walk-page.sej.json');
const { admitCapabilityRun } = await openSej('agent/js/admit-capability-run.sej.json');
const { holdRecording } = await openSej('agent/js/hold-recording.sej.json');
const { openProjectInLanguage } = await openSej('agent/js/open-project-in-language.sej.json');
const { buildNativeProject } = await openSej('agent/js/build-native-project.sej.json');
const { readNativeRule } = await openSej('agent/js/read-native-rule.sej.json');
const { compareNativeResults } = await openSej('agent/js/compare-native-results.sej.json');
const { exportWalkthroughVideo } = await openSej('agent/js/export-walkthrough-video.sej.json');
const { guideWalkthrough } = await openSej('agent/js/guide-walkthrough.sej.json');

export const short = (/** @type {string} */ d) => String(d ?? '').replace(/^sha256:/, '').slice(0, 10);
/** A template filled: a name it isn't given stays as written. @param {string} t @param {Record<string, any>} v */
export const put = (t, v) => String(t).replace(/\{([A-Za-z_]+)\}/g, (m, k) => (v[k] != null ? String(v[k]) : m));
const sum = (/** @type {number[]} */ xs) => xs.reduce((a, b) => a + b, 0);

/** Nothing open yet. */
export const natStart = () => ({
  project: /** @type {string | null} */ (null), making: /** @type {any} */ (null), made: /** @type {Record<string, any>} */ ({}),
  docs: /** @type {Record<string, string>} */ ({}), saved: /** @type {Record<string, string>} */ ({}), tabs: /** @type {string[]} */ ([]), front: /** @type {string | null} */ (null), line: /** @type {number | null} */ (null),
  query: '', off: /** @type {string[]} */ ([]), sel: /** @type {string | null} */ (null), version: '', chosen: /** @type {Record<string, string>} */ ({}), pins: /** @type {Record<string, any>} */ ({}), held: /** @type {Record<string, any>} */ ({}),
  change: /** @type {any} */ (null), fixed: /** @type {string[]} */ ([]), past: /** @type {any[]} */ ([]), future: /** @type {any[]} */ ([]), again: /** @type {any} */ (null), newer: /** @type {string | null} */ (null),
  built: /** @type {Record<string, any>} */ ({}), runs: /** @type {any[]} */ ([]), run: /** @type {string | null} */ (null), asked: /** @type {string | null} */ (null), into: false,
  // What the engineer approved, as the ask showed it to them, and what the run admission answered for it.
  approval: /** @type {any} */ (null), admission: /** @type {any} */ (null),
  part: /** @type {string | null} */ (null), rule: /** @type {any} */ (null), verified: /** @type {any} */ (null), blocked: /** @type {any} */ (null), approving: false, receipt: /** @type {any} */ (null), traced: false,
  found: /** @type {any} */ (null), met: /** @type {Record<string, any>} */ ({}), tool: /** @type {string | null} */ (null), tools: /** @type {string[]} */ ([]), focus: /** @type {string | null} */ (null), ...walkStart(),
});

// ------------------------------------------------------------------ the projects and their files

/** Every native project open to the engineer, the ones made here included. @param {any} D @param {any} n @returns {Record<string, any>} */
export const projectsOf = (D, n) => ({ ...D.native.projects, ...n.made });
/** @param {string} key */
export const splitKey = (key) => { const i = key.indexOf('/'); return [key.slice(0, i), key.slice(i + 1)]; };
/** A file by its key, `<project>/<path>`: its text as it stands, or a reference (`~<capability>/<file>`) read-only. @param {any} D @param {any} n @param {string} key */
export function fileOf(D, n, key) {
  const [p, path] = splitKey(key);
  if (p.startsWith('~')) {
    const e = entriesOf(D, n).find((x) => refName(x) === p.slice(1) && refsOf(D, n, x)[path]), r = e && refsOf(D, n, e)[path];
    return r ? { key, project: p, path, name: path, reference: true, ...r, base: r.text, dirty: false } : null;
  }
  const P = projectsOf(D, n)[p], f = P?.files[path] ?? n.written?.[key];
  if (!f) return null;
  const text = n.docs[key] ?? f.text;
  return { key, project: p, path, name: path.split('/').at(-1), reference: false, language: f.language, text, base: f.text, dirty: text !== (n.saved[key] ?? f.text) };
}
/** The project's files, as they stand: its own, and each the binding generator wrote. @param {any} D @param {any} n @param {string} p @returns {string[]} */
export const filesOf = (D, n, p) => [...Object.keys(projectsOf(D, n)[p]?.files ?? {}), ...Object.keys(n.written ?? {}).filter((k) => splitKey(k)[0] === p).map((k) => splitKey(k)[1])].sort();
/** Each file whose text isn't what was last saved of it, by its key. @param {any} D @param {any} n @returns {string[]} */
export const unsavedOf = (D, n) => [...new Set([...Object.keys(n.docs), ...Object.keys(n.saved)])].filter((k) => fileOf(D, n, k)?.dirty);
const entryKey = (/** @type {any} */ P) => `${P.id}/${P.entry}`;
const manifestKey = (/** @type {any} */ P) => `${P.id}/${P.manifest}`;
/** What `native-project-result.v1` calls an opening that did not hold. Its own enum's word, never the page's. */
const UNOPENED = 'UNOPENED';
/** What `rule-extraction-result.v1` calls a reading that did not hold. Its own enum's word, never the page's. */
const UNREAD = 'UNREAD';

// @capability:open-project-in-language.v1 @scenario:open-existing @scenario:create-project @scenario:keep-the-unsaved @scenario:main-file-unread @scenario:check-refused @scenario:role-unwritten
/**
 * Where opening a project ends, worked out by its own circuit: every file it holds by digest and whether it is saved, its language's own
 * template, the name a project being started was written under, and what the language service read of its main file. The page decides
 * none of it. @param {any} D @param {any} n @param {any} P the project
 */
function openingOf(D, n, P) {
  const N = D.native, T = N.templates[P.language];
  const role = (/** @type {string} */ path) => (path === P.entry ? N.roles.entry : path === P.manifest ? N.roles.manifest : null);
  const files = filesOf(D, n, P.id).map((path) => { const f = /** @type {any} */ (fileOf(D, n, `${P.id}/${path}`)); return { path, role: role(path), digest: sha256(f.text), saved: !f.dirty }; });
  const read = sourceContext(D, n, P.id, P.entry);
  return openProjectInLanguage(P.id, P.language, P.entry, files, { word: T.word, files: T.files.map((/** @type {any} */ f) => ({ path: f.path, role: f.role })) },
    n.made[P.id] ? P.id : null, read ? { file: read.file, namespace: read.namespace, imports: read.imports, dependencies: read.dependencies, files: read.files } : null, null);
}

// @capability:open-native-project.v1 @scenario:read-context @scenario:switch-language @capability:integrate-capability.v1 @scenario:follow-definition @scenario:follow-source
/**
 * What the language service answers of one file of a project: its namespace, everything it brings in and what the project depends on, or, where
 * a name is given, the file and the line that define it. Every rule is the circuit's, and every word of the language its own row's
 * (data/resolution/native.json `service`). @param {any} D @param {any} n @param {string} project @param {string} file @param {string | null} symbol
 */
export function sourceContext(D, n, project, file, symbol = null) {
  const P = projectsOf(D, n)[project];
  if (!P) return null;
  const files = filesOf(D, n, project).map((path) => ({ path, text: /** @type {any} */ (fileOf(D, n, `${project}/${path}`)).text }));
  return resolveLanguageService(project, P.language, P.namespace, P.manifest, file, symbol, files, D.native.languages[P.language].service);
}
// @capability:open-native-project.v1 @scenario:read-context @scenario:switch-language
/** What the language service reads of the file in front: as the workspace shows it, with the project's own name and the language's word for itself.
 * @param {any} D @param {any} n @param {string | null} key */
export function editorContext(D, n, key) {
  const f = key ? fileOf(D, n, key) : null, P = f ? projectsOf(D, n)[f.project] : null;
  if (!f || !P) return null;
  const read = sourceContext(D, n, f.project, f.path);
  return { project: P.name, language: D.language.profiles[P.language].language, file: read.file, namespace: read.namespace, imports: read.imports, manifest: P.manifest, dependencies: read.dependencies, files: read.files };
}

/** The names a project's files are written with, each one its language takes: never a word the language keeps, nor the type its first file
 * declares beside its own. @param {any} D @param {string} language @param {string} name as the engineer typed it */
export function namesOf(D, language, name) {
  const T = D.native.templates[language], W = D.native.taken ?? {}, paint = T.files.find((/** @type {any} */ f) => f.role === D.native.roles.entry).language, words = cased(name.normalize('NFD').replace(/\p{M}/gu, ''), 'snake') || W.unnamed;
  const at = /^\d/.test(words) ? `${W.unnamed}_${words}` : words, id = at === D.native.languages[language].made.scope || reservedIn(D.languages, paint, at) ? `${at}_${W.suffix}` : at;
  return { name: id.replaceAll('_', '-'), package: id, Type: cased(id, 'pascal') };
}
// @capability:open-native-project.v1 @scenario:create-project
/** A project as its language's template writes it, or as it stands where its files are given: what is written in its namespace, its type and
 * the two files it opens and builds from. @param {any} D @param {{ id?: string, language: string, name: string, named?: string, files?: Record<string, any> }} p */
export function projectOf(D, { id, language, name, named = name, files }) {
  const N = D.native, T = N.templates[language], L = N.languages[language].made, v = namesOf(D, language, named), at = (/** @type {string} */ role) => put(T.files.find((/** @type {any} */ f) => f.role === role).path, v);
  const all = files ?? Object.fromEntries(T.files.map((/** @type {any} */ f) => [put(f.path, v), { language: f.language, role: f.role, text: `${f.lines.map((/** @type {string} */ l) => put(l, v)).join('\n')}\n` }]));
  // A project whose first file was moved opens on the first file it holds in that language.
  const entry = all[at(N.roles.entry)] ? at(N.roles.entry) : Object.keys(all).sort().find((k) => all[k].language === T.files.find((/** @type {any} */ f) => f.role === N.roles.entry).language) ?? at(N.roles.entry);
  return { id: id ?? v.name, name, language, framework: T.word, namespace: put(L.namespace, v), dir: put(L.dir, v), type: put(L.type, v), scope: L.scope, entry, manifest: at(N.roles.manifest), files: all };
}

// ------------------------------------------------------------------ the capabilities

export const tail = (/** @type {string} */ identity) => String(identity).split('/').at(-1) ?? '';
/** A capability by its identity and version, or by the name the finder gave the match. @param {any} e */
export const entryRef = (e) => e.key ?? `${e.identity}@${e.version}`;
/** The version a capability is shown at: its revision where it is known by no other. @param {any} e */
export const versionOf = (e) => e.version ?? short(e.revision);
/** What its documents open under, so two with one name open apart. @param {any} e */
const refName = (e) => (e.found ? `${tail(e.identity)}@${short(e.revision)}` : tail(e.identity));
/** What the finder searches: the index, what it found in the sources it read, and what this engineer published. @param {any} D @param {any} n @returns {any[]} */
export function entriesOf(D, n) {
  const R = D.native.rule, P = projectsOf(D, n);
  return [...D.native.index.entries, ...Object.values(n.met), ...(n.receipt ? [{ identity: R.identity, version: n.receipt.version, source: R.source, purpose: R.spec.title + '.', rule: true, authority: { ...R.authority, granted: Object.keys(P) }, effects: R.effects, usages: R.usages }] : [])];
}
/** @param {any} D @param {any} n @param {string | null} key */
export const entryOf = (D, n, key) => entriesOf(D, n).find((e) => entryRef(e) === key) ?? null;

const sources = new WeakMap();
// @capability:discover-capability.v1 @scenario:inspect-provider
/** The circuit a feature is compiled to, or null where the feature doesn't hold one. @param {string | null} text @returns {any} */
function circuitIn(text) {
  try { const { refused, spec } = /** @type {any} */ (featureOfGherkin(text ?? '')); return refused ? null : applySejEdits({}, [{ source: spec.id, feature: spec }])[spec.id] ?? null; } catch { return null; }
}
/** An entry's circuit: its project's as it stands (D.native.circuits), the engineer's rule, or the contract the finder answered as SEJ. @param {any} D @param {any} n @param {any} e */
export function sourceOf(D, n, e) {
  if (!e) return null;
  if (e.rule) return n.receipt?.source ?? ruleSource(D, n);
  if (e.found) { if (!sources.has(e)) sources.set(e, circuitIn(e.text)); return sources.get(e); }
  if (!sources.has(e)) {
    const own = e.project ? D.native.circuits[e.project] ?? null : null;
    const first = e.steps?.[0]?.name, path = (/** @type {string} */ p) => ({ op: 'path', path: p });
    sources.set(e, own ?? {
      id: tail(e.identity), intent: e.purpose, given: e.given.map((/** @type {any} */ g) => ({ ...g, schema: { type: g.type } })),
      steps: e.steps.map((/** @type {any} */ st) => ({ ...st, expression: { op: 'object', fields: Object.fromEntries(e.given.map((/** @type {any} */ g) => [g.name, path(g.name)])) } })),
      outcomes: e.outcomes.map((/** @type {any} */ o) => ({ ...o, when: { op: 'equals', left: path(`${first}.outcome`), right: { op: 'literal', value: o.id } } })),
    });
  }
  return sources.get(e);
}
const digests = new WeakMap();
/** A circuit's exact revision. @param {any} src */
export const sourceRevision = (src) => { if (!digests.has(src)) digests.set(src, sha256(canonical(src))); return digests.get(src); };
/** A capability's exact revision: the one its contract was read at, or its circuit's. @param {any} D @param {any} n @param {any} e */
const heldRevision = (D, n, e) => (e.found ? e.revision : sourceRevision(sourceOf(D, n, e)));
/** What a capability takes and how it ends, by name. @param {any} D @param {any} n @param {any} e @returns {{ inputs: string[], outcomes: string[] }} */
export function sidesOf(D, n, e) {
  const src = e.found ? null : sourceOf(D, n, e);
  return { inputs: (src?.given ?? e.contract?.input.fields ?? []).map((/** @type {any} */ g) => g.name), outcomes: (src ?? e.contract)?.outcomes.map((/** @type {any} */ o) => o.id) ?? [] };
}
/** The data a circuit's kernels are read from. @param {any} D @param {any} e */
export const kernelData = (D, e) => projectData(D, e?.project);
/** @param {any} D @param {any} e */
export const kernels = (D, e) => buildKernels(kernelData(D, e));
/** The cases that prove a circuit. @param {any} src @returns {any[]} */
const casesOf = (src) => src?.examples ?? [];

const refs = new WeakMap();
/** What a capability opens as, read-only: its feature, its SEJ and its circuit written in each language. @param {any} D @param {any} n @param {any} e @returns {Record<string, any>} */
function refsOf(D, n, e) {
  const src = sourceOf(D, n, e), W = D.native.refs, id = tail(e.identity);
  if (e.found) {
    // Its feature as it was read, and the SEJ compiled from it. One the estate keeps no feature of opens nothing.
    if (!refs.has(e)) refs.set(e, { ...(e.text ? { [put(W.contract, { id })]: { language: specificationOf(D.languages), text: e.text, kind: 'contract' } } : {}), ...(src ? { [put(W.source, { id })]: { language: 'json', text: JSON.stringify({ ...src, feature: undefined }, null, 2), kind: 'source' } } : {}) });
    return refs.get(e);
  }
  if (!src) return {};
  if (!refs.has(src)) {
    const { providers, examples, feature, answer, ...sej } = src, out = /** @type {Record<string, any>} */ ({});
    if (feature) out[put(W.contract, { id })] = { language: specificationOf(D.languages), text: gherkinOf(feature), kind: 'contract' };
    out[put(W.source, { id })] = { language: 'json', text: JSON.stringify(sej, null, 2), kind: 'source' };
    if (providers) for (const p of Object.values(D.language.profiles)) { const x = projectCircuit(src, p); out[put(W.projection, { file: x.file })] = { language: p.colour, text: x.text, kind: 'projection', profile: p.id, ranges: x.ranges }; }
    refs.set(src, out);
  }
  return refs.get(src);
}
/** The reference a capability opens as, by what it is. @param {any} D @param {any} n @param {any} e @param {string} kind @param {string} [profile] */
export const refOf = (D, n, e, kind, profile) => { const x = Object.entries(refsOf(D, n, e)).find(([, r]) => r.kind === kind && (!profile || r.profile === profile)); return x ? `~${refName(e)}/${x[0]}` : null; };

const wordsIn = (/** @type {string} */ x) => String(x).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z]+/).filter(Boolean);
// @capability:discover-capability.v1 @scenario:search-at-caret @scenario:narrow-sources @scenario:search-elsewhere @capability:reuse-capability.v1 @scenario:find-published
/** What the finder answers for the words typed, each source counted, the ones turned off left out. @param {any} D @param {any} n */
export function searchOf(D, n) {
  const S = D.native.index.sources.map((/** @type {any} */ x) => x.id), listed = (/** @type {any[]} */ all) => ({ all, shown: all.filter((e) => !n.off.includes(e.source)), counts: Object.fromEntries(S.map((/** @type {string} */ id) => [id, all.filter((e) => e.source === id).length])) });
  // In a project the sources are read (js/native-search.js), and the matches stand in the order the finder put them.
  if (D.native.finds) return n.found?.words === n.query.trim() ? listed(n.found.keys.map((/** @type {string} */ k) => n.met[k])) : null;
  const q = wordsIn(n.query);
  if (!q.length) return null;
  const score = (/** @type {any} */ e) => { const name = wordsIn(e.identity), all = [...name, ...wordsIn(e.purpose)]; return q.every((w) => all.some((x) => x.startsWith(w))) ? q.filter((w) => wordsIn(tail(e.identity)).includes(w)).length * 2 + q.filter((w) => name.includes(w)).length : -1; };
  const order = (/** @type {any} */ e) => S.indexOf(e.source);
  return listed(entriesOf(D, n).map((e) => ({ e, at: score(e) })).filter((x) => x.at >= 0).sort((a, b) => b.at - a.at || order(a.e) - order(b.e)).map((x) => x.e));
}

// ------------------------------------------------------------------ the binding generator

/** Does the engineer's project hold the authority a capability asks for; null where no read says what it asks for. @param {any} n @param {any} e @param {string} p */
const allowed = (n, e, p) => e.found ? null : e.authority.granted.includes(p) || n.fixed.includes(`access:${p}:${e.authority.scope}`);
/** A capability's contract as the generator takes it: what the finder read of it, or the circuit that stands here. @param {any} D @param {any} n @param {any} e @param {string} p */
function contractOf(D, n, e, p) {
  if (e.contract) return e.contract;
  const src = sourceOf(D, n, e), fields = (/** @type {[string, any, boolean][]} */ xs) => xs.map(([name, type, required]) => ({ name, type: [type ?? 'object'].flat(), items: null, required }));
  return { identity: e.identity, version: e.version, revision: sourceRevision(src), purpose: e.purpose, published: true, access: { scope: e.authority.scope, held: allowed(n, e, p) },
    input: { contract: null, wrapped: false, fields: fields(src.given.map((/** @type {any} */ g) => [g.name, g.schema?.type ?? g.type, g.required !== false])) },
    outcomes: src.outcomes.map((/** @type {any} */ o) => ({ id: o.id, classification: o.classification ?? null })), answer: { says: null, fields: fields(Object.entries(src.answer?.properties ?? {}).map(([k, x]) => [k, /** @type {any} */ (x).type, true])) } };
}
/** What the generator answered for a state, which never changes. @type {WeakMap<any, Map<string, any>>} */
const written = new WeakMap();
// @capability:generate-capability-binding.v1 @scenario:write-call @scenario:take-inputs @scenario:missing-library @scenario:missing-access @scenario:not-published @scenario:beside-my-code
//   @scenario:second-call @scenario:same-name @scenario:write-again @scenario:nowhere-to-go
/** A capability's call as the generator writes it for a project (agent/js/generate-capability-binding.sej.json). @param {any} D @param {any} n @param {string} p @param {any} e @param {boolean} [assumed] */
function bindingOf(D, n, p, e, assumed = false) {
  const had = written.get(n) ?? new Map(), key = canonical([p, entryRef(e), assumed]), P = projectsOf(D, n)[p], L = D.language.profiles[P.language];
  written.set(n, had);
  if (!had.has(key)) {
    const contract = contractOf(D, n, e, p), paint = P.files[P.entry].language, names = [...contract.input.fields, ...contract.answer.fields].flatMap((/** @type {any} */ f) => [f.name, cased(f.name, 'camel'), cased(f.name, 'snake')]);
    had.set(key, generateCapabilityBinding({ id: p, name: P.name }, { entry: P.entry, manifest: P.manifest, namespace: P.namespace, dir: P.dir, type: P.type, scope: P.scope },
      filesOf(D, n, p).map((path) => ({ path, text: /** @type {any} */ (fileOf(D, n, `${p}/${path}`)).text })), n.front === entryKey(P) ? n.line : null, contract, D.native.bindings[P.language],
      { names: D.native.languages[P.language].names, types: L.types, nullable: L.nullable, literals: L.literals, kept: [...new Set(names)].filter((x) => reservedIn(D.languages, paint, x)) },
      [...(assumed || n.fixed.includes(`dependency:${p}`) ? ['dependency'] : []), ...(n.fixed.includes(`access:${p}:${contract.access.scope}`) ? ['access'] : [])]));
  }
  return had.get(key);
}
// @capability:integrate-capability.v1 @scenario:preview-binding @scenario:recover-dependency @scenario:recover-access @scenario:insert-binding @scenario:regenerate-binding @capability:reuse-capability.v1 @scenario:insert-typed-call
/**
 * What writing a capability into a project would change, file by file, each line by the rule that writes it, and what stands in its way.
 * @param {any} D @param {any} n @param {string} p @param {string} key
 */
export function changeOf(D, n, p, key, assumed = n.change?.assumed) {
  const P = projectsOf(D, n)[p], e = entryOf(D, n, key);
  if (!P || !e || (e.found && !e.contract)) return null;
  const made = bindingOf(D, n, p, e, !!assumed);
  return { project: p, key, revision: made.revision, findings: made.findings, lines: made.lines, rules: made.rules,
    files: /** @type {any[]} */ (made.files).map((f) => ({ ...f, key: `${p}/${f.path}`, language: fileOf(D, n, `${p}/${f.path}`)?.language ?? P.files[P.entry].language })) };
}

// ------------------------------------------------------------------ the client, built and run

/** The capability the project in front calls. @param {any} n @param {string | null} [p] */
export const boundOf = (n, p = n.project) => (p ? n.pins[p] ?? null : null);
/** The project's files by digest: what a build is of. @param {any} D @param {any} n @param {string} p */
const buildOf = (D, n, p) => sha256(canonical(filesOf(D, n, p).map((f) => [f, sha256(/** @type {any} */ (fileOf(D, n, `${p}/${f}`)).text)])));
// @capability:build-native-project.v1 @scenario:build-client @scenario:handle-outcome @scenario:source-moved-on @scenario:binding-left-something @scenario:nothing-to-call
/**
 * What a build is of and whether it holds, worked out by its own circuit: every source file by digest, the capability revision the client
 * calls, the binding's own rules and what it could not do, and the digest the build that stands was taken on. The page decides none of it.
 * @param {any} D @param {any} n @param {any} P the project @param {any} b what the project is pinned to @param {any} ch the binding change, or null
 */
function builtOf(D, n, P, b, ch) {
  const e = b ? entryOf(D, n, b.key) : null;
  return buildNativeProject(P.id, P.language, P.entry,
    filesOf(D, n, P.id).map((f) => ({ path: f, digest: sha256(/** @type {any} */ (fileOf(D, n, `${P.id}/${f}`)).text) })),
    e ? { identity: e.identity, revision: b.revision } : null, ch ? ch.rules : null,
    ch ? ch.files.map((/** @type {any} */ x) => ({ path: x.path, lines: x.hunks.reduce((/** @type {number} */ m, /** @type {any} */ h) => m + h.added.length, 0) })) : [],
    ch ? ch.findings.map((/** @type {any} */ x) => ({ kind: x.kind, name: x.name, in: x.in })) : [],
    n.built[P.id] ? String(n.built[P.id].digest).replace(/^sha256:/, '') : null);
}

/** Is the client built as it stands. @param {any} D @param {any} n @param {string | null} [p] */
export const builtNow = (D, n, p = n.project) => !!p && n.built[p]?.digest === buildOf(D, n, p);
/** What the client does with an outcome: the arm of its code that takes it, or the error it raises where no arm does. @param {any} D @param {any} n @param {string} p @param {any} e @param {string | null} outcome */
function clientOf(D, n, p, e, outcome) {
  const P = projectsOf(D, n)[p], B = D.native.bindings[P.language], f = /** @type {any} */ (fileOf(D, n, entryKey(P))), lineAt = (/** @type {number} */ i) => f.text.slice(0, i).split('\n').length;
  const arm = [...f.text.matchAll(new RegExp(B.armed, 'g'))].find((m) => m[1] === outcome), call = lineAt(f.text.indexOf(bindingOf(D, n, p, e).call));
  if (arm) return { handled: true, shows: arm[2].replace(/^["']|["']$/g, ''), line: lineAt(/** @type {number} */ (arm.index)), call };
  return { handled: false, shows: put(B.raises, { id: outcome }), line: lineAt(f.text.indexOf(B.unarmed)), call };
}
/** The run in view. @param {any} n */
export const runIn = (n) => n.runs.find((/** @type {any} */ r) => r.id === n.run) ?? null;
/** A run's calls, step by step, as its circuit made them. @param {any} D @param {any} n @param {any} r */
export function nativeCalls(D, n, r) {
  const e = entryOf(D, n, r.key), src = sourceOf(D, n, e), f = casesOf(src).find((x) => x.label === r.label);
  return f ? runOf(kernelData(D, e), src, f) : null;
}
/** The step that decided a run's outcome, for the code it goes to. @param {any} src @param {string} outcome */
const pointerOf = (src, outcome) => `/outcomes/${outcome}/when`;

// @capability:run-native-client.v1 @scenario:run-case @scenario:unhandled-outcome @scenario:admit-live @capability:reuse-capability.v1 @scenario:run-reused-cases
/** A case run through its circuit, and the client's own code with what it answered. @param {any} D @param {any} n @param {string} label @param {boolean} [live] */
function runCase(D, n, label, live = false) {
  const p = n.project, b = boundOf(n), e = entryOf(D, n, b?.key), src = sourceOf(D, n, e), f = casesOf(src).find((x) => x.label === label);
  if (!p || !f) return n;
  const r = runOf(kernelData(D, e), src, f), no = n.runs.length + 1, K = D.native.live, answers = r.steps.flatMap((/** @type {any} */ st) => st.calls?.map((/** @type {any} */ c) => c.answer) ?? []);
  const stock = answers.map((/** @type {any} */ a) => a?.[K.stock]).find((/** @type {any} */ x) => x != null), done = src.outcomes.find((/** @type {any} */ o) => o.id === r.outcome)?.classification === 'success';
  const run = { id: put(live ? K.id : D.native.fixture.id, { n: String(no).padStart(4, '0') }), live, project: p, key: b.key, revision: sourceRevision(src), build: n.built[p]?.digest ?? null, label, given: f.given, outcome: r.outcome, result: r.result ?? r.steps.at(-1)?.value ?? null, kernel: r.kernel, calls: r.steps.filter((/** @type {any} */ st) => st.calls?.length).length, ...clientOf(D, n, p, e, r.outcome),
    ...(live ? { scope: e.authority.scope, before: stock ?? null, after: done && stock != null ? stock - f.given[K.takes] : stock ?? null } : {}) };
  return { ...n, runs: [...n.runs, run], run: run.id, asked: null, into: false, part: null, focus: live ? 'run' : null };
}

// ------------------------------------------------------------------ the engineer's own rule

const R = (/** @type {any} */ D) => D.native.rule;
/** The rule's file, or null where the project holds no rule of the engineer's yet. @param {any} D */
export const ruleKey = (D) => (R(D) ? `${R(D).project}/${R(D).path}` : null);
const readings = new Map();
// @capability:contribute-native-rule.v1 @scenario:extract-rule @scenario:find-unread @scenario:rewrite-branch @scenario:keep-native
/**
 * What the rule reader reads in the engineer's method: each branch's condition into SEJ by the language's profile, or the range it can't
 * read and why, and every other statement, which stays native. @param {any} D @param {string} text
 */
export function readRule(D, text) {
  if (readings.has(text)) return readings.get(text);
  const r = R(D), lines = text.split('\n'), a = lines.findIndex((l) => l.includes(r.method)), z = lines.findIndex((l, i) => i > a && l === r.closes), src = applySejEdits({}, [{ source: r.spec.id, feature: r.spec }])[r.spec.id];
  const branches = /** @type {any[]} */ ([]), native = /** @type {any[]} */ ([]), skipped = /** @type {number[]} */ ([]);
  for (let i = a + 1; i < z; i++) {
    const m = new RegExp(r.branch).exec(lines[i]);
    // A line the language counts as nothing at all is said so, not passed over: the reading accounts for every line of the method.
    if (!m) { if (new RegExp(r.skip).test(lines[i])) skipped.push(i + 1); else native.push({ line: i + 1, text: lines[i].trim() }); continue; }
    const x = readExpression(m[1], D.language.profiles[r.language], src, pointerOf(src, m[2])), from = lines[i].indexOf(m[1]);
    // An operator the profile doesn't name is read whole: the reader stops at the first character of it that it can't take.
    const op = x.refused ? [...new Array(x.refused.from).keys()].reverse().findIndex((k) => !/[<>=!&|]/.test(m[1][k])) : 0, left = x.refused && /^[<>=!&|]/.test(x.refused.name) ? x.refused.from - Math.max(0, op) : x.refused?.from;
    branches.push({ line: i + 1, id: m[2], text: m[1], ...(x.refused ? { refused: { code: x.refused.code, name: m[1].slice(left, x.refused.from) + x.refused.name, from: from + left + 1, to: from + x.refused.to } } : { sej: x.sej, tree: x.tree }) });
  }
  const out = { branches, native, skipped, from: a + 1, to: z + 1, source: src };
  readings.set(text, out);
  return out;
}
const ruleWorlds = new Map();
/** The rule's circuit as it was last read: its feature, each condition read, and its cases. @param {any} D @param {any} n @param {string} [text] */
export function ruleSource(D, n, text = n.rule?.read) {
  if (text == null) return null;
  const r = R(D), cases = [...r.cases, ...(n.rule?.kept ?? [])], k = canonical([text, cases]);
  if (!ruleWorlds.has(k)) {
    const x = readRule(D, text), id = r.spec.id;
    ruleWorlds.set(k, applySejEdits({ [id]: x.source }, [...x.branches.filter((/** @type {any} */ b) => b.sej).map((/** @type {any} */ b) => ({ source: id, change: pointerOf(x.source, b.id), to: b.sej })), ...cases.map((c) => ({ source: id, example: { label: c.label, given: c.given, expect: { outcome: c.expect } } }))])[id]);
  }
  return ruleWorlds.get(k);
}
/** The rule's circuit before its last reading. @param {any} D @param {any} n */
export const ruleBefore = (D, n) => (n.rule?.was ? ruleSource(D, n, n.rule.was) : n.rule?.read != null ? readRule(D, n.rule.read).source : null);
// @capability:read-native-rule.v1 @scenario:extract-rule @scenario:rewrite-branch @scenario:find-unread @scenario:keep-native @scenario:count-twice @scenario:leave-nothing-behind
/** What the reading says, by the circuit's own rule: the page hands it what the reader found, line by line, and every line of the
 * method. @param {any} D @param {any} n @param {any} x what the rule reader read @param {any} src the rule's circuit */
function readingOf(D, n, x, src) {
  const r = R(D);
  return readNativeRule(r.identity, r.path, r.language, sha256(n.rule.read).slice(7), sourceRevision(src).slice(7), x.from, x.to,
    x.branches.map((/** @type {any} */ b) => ({ line: b.line, outcome: b.id, ...(b.sej ? { pointer: pointerOf(src, b.id) } : {}), ...(b.refused ? { code: b.refused.code, from: b.refused.from, to: b.refused.to } : {}) })),
    x.native.map((/** @type {any} */ y) => y.line), x.skipped);
}
/** The rule as its language works it out: the first branch that holds. @param {any} D @param {any} x @param {any} given */
const nativeOf = (D, x, given) => x.branches.find((/** @type {any} */ b) => b.tree && valueOf(b.tree, D.language.profiles[R(D).language], given) === true)?.id ?? null;
/** The inputs at each condition's boundary that no case holds: a value either side of every number the rule or its circuit compares a boundary
 * field with, where the feature admits it. @param {any} D @param {any} src @param {any} x what the rule reader read @returns {any[]} */
function probesOf(D, src, x) {
  const r = R(D), base = casesOf(src)[0]?.given, at = /** @type {Record<string, Set<number>>} */ (Object.fromEntries(r.boundary.map((/** @type {string} */ f) => [f, new Set()])));
  const walk = (/** @type {any} */ e) => { if (!e || typeof e !== 'object') return; for (const [a, b] of [[e.left, e.right], [e.right, e.left]]) if (at[a?.path] && typeof b?.value === 'number') [-1, 0, 1].forEach((d) => at[a.path].add(b.value + d)); Object.values(e).forEach(walk); };
  [...x.branches.map((/** @type {any} */ b) => b.sej), ...src.outcomes.map((/** @type {any} */ o) => o.when)].forEach(walk);
  return Object.entries(at).flatMap(([f, vs]) => { const s = src.given.find((/** @type {any} */ g) => g.name === f)?.schema ?? {}; return [...vs].sort((a, b) => a - b).filter((v) => v >= (s.minimum ?? -Infinity) && v <= (s.maximum ?? Infinity) && !casesOf(src).some((c) => c.given[f] === v)).map((v) => ({ label: put(r.keeps, { given: `${f} ${v}` }), given: { ...base, [f]: v } })); });
}
// @capability:publish-native-rule.v1 @scenario:compare-results @scenario:find-mismatch @scenario:verify-again
/** The native rule beside its circuit on every case and at every boundary no case holds, and the first condition the two part at. @param {any} D @param {any} n */
export function compareOf(D, n) {
  const src = ruleSource(D, n), key = ruleKey(D), text = /** @type {any} */ (fileOf(D, n, key)).text, x = readRule(D, text), P = D.language.profiles[R(D).language];
  // The cases the circuit holds and the boundary inputs no case holds are named apart, so the comparer can say what it was not run on.
  const kept = casesOf(src), probes = probesOf(D, src, x);
  const rows = [...kept, ...probes].map((/** @type {any} */ f) => { const sej = runOf(D, src, f).outcome, native = nativeOf(D, x, f.given), agree = sej === native; const off = agree ? null : x.branches.find((/** @type {any} */ b) => b.tree && (valueOf(b.tree, P, f.given) === true) !== (b.id === sej)); return { label: f.label, given: f.given, native, sej, expect: f.expect?.outcome ?? sej, probe: !f.expect, agree: agree && (!f.expect || sej === f.expect.outcome), pointer: off ? pointerOf(src, off.id) : null, line: off?.line ?? null }; });
  return { revision: sourceRevision(src), native: sha256(text), rows, holds: rows.every((r) => r.agree), kept: kept.map((/** @type {any} */ f) => f.label), probes: probes.map((/** @type {any} */ f) => f.label) };
}
// @capability:compare-native-results.v1 @scenario:compare-results @scenario:find-mismatch @scenario:verify-again @scenario:block-stale @scenario:answer-nothing @scenario:cover-every-case
/** What the comparison says, by the circuit's own rule: the page hands it each input the two were run on, what each answered, the cases
 * and boundaries it had to cover, and the method and circuit as they stand. @param {any} D @param {any} n @param {any} c the kept comparison */
export function comparisonOf(D, n, c) {
  const bare = (/** @type {string} */ d) => String(d).replace(/^sha256:/, '');
  return compareNativeResults(R(D).identity, bare(c.native), bare(c.revision),
    { native: bare(sha256(/** @type {any} */ (fileOf(D, n, ruleKey(D))).text)), revision: bare(sourceRevision(ruleSource(D, n))) },
    c.rows.map((/** @type {any} */ y) => ({ label: y.label, native: y.native, sej: y.sej, expect: y.expect ?? null, probe: y.probe, pointer: y.pointer, line: y.line })),
    c.kept ?? [], c.probes ?? []);
}
// @capability:publish-native-rule.v1 @scenario:block-stale @scenario:verify-again
/** Is the comparison kept of the rule as it stands now: the comparer's own answer, never the page's. @param {any} D @param {any} n */
export const verifiedNow = (D, n) => !!n.verified && !!n.compared && comparisonOf(D, n, n.compared).current;
// @capability:contribute-native-rule.v1 @scenario:compare-reuse
/** Another capability tried on the rule's cases: what it asks for that a case doesn't hold. @param {any} D @param {any} n */
export function reuseOf(D, n) {
  const e = entriesOf(D, n).find((x) => x.identity === R(D).reuse), src = sourceOf(D, n, e), cases = R(D).cases;
  const rows = cases.map((/** @type {any} */ c) => ({ label: c.label, missing: src.given.filter((/** @type {any} */ g) => !(g.name in c.given)).map((/** @type {any} */ g) => g.name), answers: src.outcomes.map((/** @type {any} */ o) => o.id), expect: c.expect }));
  return { e, rows, fits: rows.filter((/** @type {any} */ r) => !r.missing.length && r.answers.includes(r.expect)).length, total: cases.length };
}

// ------------------------------------------------------------------ the presses

/** The workspace's own hooks, as the walkthrough presses them: the ones a person uses, never another path. */
const HOOKS = { natPress, natType, natField, natData, walkPage, holdRecording, exportWalkthroughVideo, guideWalkthrough };
/** The states a walkthrough's press passes through, each with how long it stands; null where it plays nothing. @param {any} D @param {any} s @param {string} id */
export const natFrames = (D, s, id) => walkFrames(D, s, id, HOOKS);
/** What the walkthrough does next: the walkthrough agent's own answer, on the circuit the page runs. @param {any} D @param {any} s */
export const natGuidance = (D, s) => guidanceOf(D, s, HOOKS);

/** A run key with what the step handled: compared, placed, checked, traced, proved, stored. @param {string} what @param {any} id @param {number[]} c */
const tally = (what, id, ...c) => `nat|${what}|${id}|${c.join(':')}`;
/** The workspace's presses that do its work, so the steps saved count them; the rest select and inspect. */
const WORKS = new Set(['open', 'create', 'save', 'choose', 'pin', 'bind', 'fix', 'insert', 'undo', 'redo', 'regenerate', 'build', 'case', 'admit', 'extract', 'keep-native', 'verify', 'retain', 'publish', 'approve', 'walk-approve', 'walk-step', 'walk-play', 'rec-ask', 'rec-start', 'rec-continue', 'rec-replay', 'rec-export']);
/** Is a press one that does the workspace's work. @param {string} id the target after `nat:` */
export const natWorks = (id) => WORKS.has(id.split(':')[0]);
/** The need each press waits on in a project until the provider that meets it is served (data/resolution/needs.json). */
const NEEDS = /** @type {Record<string, string>} */ ({
  open: 'native-projects', new: 'native-projects', create: 'native-projects', find: 'capability-finder', context: 'language-services', projection: 'project-expression', bind: 'typed-bindings', insert: 'typed-bindings', regenerate: 'typed-bindings',
  build: 'native-builds', case: 'execute', ask: 'live-run-approval', admit: 'live-run-approval', extract: 'rule-reader', verify: 'native-comparison', approve: 'publish',
  watch: 'walkthrough-agent', 'walk-approve': 'walkthrough-agent', 'walk-step': 'page-walker', 'walk-play': 'page-walker',
  'rec-ask': 'walkthrough-recording', 'rec-start': 'walkthrough-recording', 'rec-continue': 'walkthrough-recording', 'rec-export': 'walkthrough-video',
});
/** The presses of the workspace's that the page runs itself: each step of a walkthrough, made as SEJ on the frontend kernel. */
const RUNS = new Set(['walk-step', 'walk-play', 'ask', 'admit']);
/**
 * What of the platform's own runtime the page runs for a project of the engineer's own language: each consumer the experience contract kinds as
 * the platform's that a need of a press the page runs itself names. The page runs walk-page.v1 on node-page for every step of a walkthrough
 * and admit-capability-run.v1 for every live run the engineer approves
 * (js/native-walk.js reading), so what it runs is served. These are what servedOf's `runs` takes. @param {{ needs: any[], experience: any }} o
 * @returns {string[]}
 */
export function nativeRunners({ needs, experience }) {
  const kinds = new Map(experience.consumers.map((/** @type {any} */ c) => [c.id, c.kind])), ran = new Set([...RUNS].map((cmd) => NEEDS[cmd]));
  return [...new Set(needs.filter((n) => ran.has(n.id)).flatMap((n) => n.by).filter((/** @type {string} */ id) => kinds.get(id) === 'platform'))];
}
/** The need a press of the workspace's waits on in a project, or null for one that runs nothing outside the page: a project already read opens
 * from what the page holds. @param {any} D @param {string} id the target after `nat:` */
export function natNeedOf(D, id) {
  const [cmd, ...rest] = id.split(':'), need = cmd === 'open' && D.native?.projects[rest.join(':')] ? null : NEEDS[cmd] ?? null;
  return need && D.needs.some((/** @type {any} */ n) => n.id === need) ? need : null;
}
// @capability:open-native-project.v1 @scenario:open-savings @capability:discover-capability.v1 @scenario:find-savings @capability:integrate-capability.v1 @scenario:bind-savings @capability:run-native-client.v1 @scenario:client-savings @capability:contribute-native-rule.v1 @scenario:rule-savings @capability:publish-native-rule.v1 @scenario:release-savings @capability:reuse-capability.v1 @scenario:reuse-savings @capability:direct-walkthrough.v1 @scenario:walk-savings @capability:record-walkthrough.v1 @scenario:record-savings
/** What a press compared, placed, checked, traced, proved and kept, as its record counts them: what the comparison of the engineer's time is worked out from. @param {string} key */
export function natCounts(key) { const [compared, placed, checked, traced, proved, stored] = key.split('|').at(-1)?.split(':').map(Number) ?? []; return { compared, placed, checked, traced, proved, stored }; }

// @capability:direct-walkthrough.v1 @scenario:teach-step @scenario:take-over
/** The state after a press. @param {any} D @param {any} s @param {string} id the target after `nat:` @returns {any} */
export function natPress(D, s, id) {
  const y = pressed(D, s, id);
  // A press of the engineer's may finish the step the walkthrough waits on: taught, or taken over.
  return y === s || /^(walk|rec|watch)/.test(id) ? y : noticed(D, { ...y, nat: { ...y.nat, lastPress: id } }, { natData, walkPage });
}
/** @param {any} D @param {any} s @param {string} id @returns {any} */
function pressed(D, s, id) {
  const n = s.nat, [cmd, ...rest] = id.split(':'), arg = rest.join(':'), N = D.native;
  const open = n.tools.includes.bind(n.tools), P = projectsOf(D, n), here = n.project ? P[n.project] : null;
  const set = (/** @type {any} */ x, /** @type {string[]} */ ...keys) => { const t = x.tool && !open(x.tool) ? { tools: [...n.tools, x.tool] } : {}; return { ...s, quiet: false, focus: null, nat: { ...n, ...t, ...x }, ...(x.focus ? { dock: true } : {}), runs: [...s.runs, ...keys] }; };
  const show = (/** @type {string | null} */ key, /** @type {any} */ x = {}, /** @type {string[]} */ ...keys) => (key ? set({ tabs: n.tabs.includes(key) ? n.tabs : [...n.tabs, key], front: key, project: key.startsWith('~') ? n.project : splitKey(key)[0], line: null, ...x }, ...keys) : s);
  const walked = walkPress(D, s, id, { set, ...HOOKS });
  if (walked) return walked;
  switch (cmd) {
    // ---- the workspace
    // @capability:open-native-project.v1 @scenario:open-existing @scenario:switch-language @scenario:return-unsaved
    case 'open': { const p = P[arg], last = n.tabs.findLast((/** @type {string} */ t) => splitKey(t)[0] === arg) ?? entryKey(p), c = /** @type {any} */ (editorContext(D, n, last)); return show(last, { making: null, query: '', change: null }, tally('open', `${arg}|${last}`, 0, 1, c.imports.length + c.dependencies.length + 1, 0, 0, 0)); }
    // @capability:open-native-project.v1 @scenario:create-project
    case 'new': return set({ making: n.making ? null : { name: '', language: null }, focus: null });
    case 'lang': return set({ making: { ...n.making, language: arg } });
    // @capability:open-native-project.v1 @scenario:create-project
    case 'create': { const p = projectOf(D, n.making); return show(entryKey(p), { made: { ...n.made, [p.id]: p }, making: null, query: '', change: null }, tally('create', p.id, 0, Object.keys(p.files).length, 0, 0, 0, 0)); }
    case 'file': return show(arg, { making: null });
    // @capability:open-native-project.v1 @scenario:return-unsaved
    case 'close': { const tabs = n.tabs.filter((/** @type {string} */ t) => t !== arg), front = n.front === arg ? tabs.at(-1) ?? null : n.front; return set({ tabs, front, project: front && !front.startsWith('~') ? splitKey(front)[0] : n.project }); }
    // @capability:open-native-project.v1 @scenario:edit-source
    case 'save': { const all = unsavedOf(D, n).map((k) => [k, /** @type {any} */ (fileOf(D, n, k)).text]); return set({ saved: { ...n.saved, ...Object.fromEntries(all) } }, tally('save', all.map(([, text]) => sha256(text).slice(7, 19)).join(','), 0, 0, 0, 0, 0, all.length)); }
    // @capability:open-native-project.v1 @scenario:read-context
    case 'context': return set({ focus: n.focus === 'context' ? null : 'context' });
    // @capability:open-native-project.v1 @scenario:compare-projection
    case 'projection': { const e = entryOf(D, n, N.opens), key = refOf(D, n, e, 'projection', here.language), ranges = fileOf(D, n, /** @type {string} */ (key))?.ranges; return show(key, {}, tally('projection', key, 0, ranges.length, 0, 0, 0, 0)); }
    case 'tool': return set({ tool: arg });
    // ---- the finder
    // @capability:discover-capability.v1 @scenario:search-at-caret
    case 'find': return set({ tool: N.tools.finder });
    // @capability:discover-capability.v1 @scenario:narrow-sources @scenario:resolve-same-name
    case 'scope': return set({ off: n.off.includes(arg) ? n.off.filter((/** @type {string} */ x) => x !== arg) : [...n.off, arg] });
    // @capability:discover-capability.v1 @scenario:resolve-same-name @scenario:search-elsewhere
    case 'pick': { const e = entryOf(D, n, arg); return set({ sel: n.sel === arg ? null : arg, part: null, focus: null, version: '', rule: n.rule && { ...n.rule, shown: false } }, tally('pick', arg, 0, 0, sidesOf(D, n, e).inputs.length + sidesOf(D, n, e).outcomes.length, 0, 0, 0)); }
    // @capability:integrate-capability.v1 @scenario:compare-contract
    case 'contract': return show(refOf(D, n, entryOf(D, n, n.sel), 'contract') ?? refOf(D, n, entryOf(D, n, n.sel), 'source'));
    // @capability:discover-capability.v1 @scenario:inspect-authority
    case 'authority': return set({ focus: n.focus === 'authority' ? null : 'authority' });
    // @capability:discover-capability.v1 @scenario:inspect-usage
    case 'usage': return set({ focus: n.focus === `usage:${arg}` ? null : `usage:${arg}` }, tally('usage', `${n.sel}|${arg}`, 0, 0, 0, 1, 0, 0));
    // @capability:discover-capability.v1 @scenario:inspect-provider @capability:contribute-native-rule.v1 @scenario:follow-outcome
    case 'part': {
      // A fixture standing in the circuit's Given runs from there: one, or every one from the head; the engineer's rule verifies on all of them.
      if (/^fixtures?(:|$)/.test(arg)) {
        if (!boundOf(n) || circuitOf(D, s)?.rule && !n.sel) return natPress(D, s, 'verify');
        if (arg.startsWith('fixture:')) return natPress(D, s, `case:${arg.slice(8)}`);
        return casesOf(sourceOf(D, n, entryOf(D, n, boundOf(n).key))).reduce((x, f) => { const y = natPress(D, x, `case:${f.label}`); return y.nat.run ? y : x; }, { ...s, nat: { ...n, run: null } });
      }
      return set({ part: n.part === arg ? null : arg, focus: null }, tally('part', arg, 0, 0, 1, 0, 0, 0));
    }
    // @capability:discover-capability.v1 @scenario:choose-capability @capability:reuse-capability.v1 @scenario:pin-version
    case 'choose': { const e = entryOf(D, n, n.sel);
      // One that was found is chosen and its binding shown at once. Its contract has to be read first.
      if (e.found) return e.contract ? natPress(D, { ...s, nat: { ...n, chosen: { ...n.chosen, [n.project]: n.sel }, version: '' } }, 'bind') : s;
      return set({ chosen: { ...n.chosen, [n.project]: n.sel }, version: '', change: null, tool: 'change', focus: 'chosen' }, tally('choose', `${n.project}|${n.sel}`, 0, 0, 1, 0, 0, 0)); }
    // @capability:reuse-capability.v1 @scenario:pin-version
    case 'pin': {
      const key = n.chosen[n.project], e = entryOf(D, n, key);
      if (n.version !== e.version) return set({ focus: n.focus === 'unpinned' ? null : 'unpinned' });
      return set({ held: { ...n.held, [n.project]: { key, version: e.version, revision: heldRevision(D, n, e) } }, focus: 'pinned' }, tally('pin', `${n.project}|${key}`, 0, 0, 1, 0, 0, 1));
    }
    // ---- the binding
    // @capability:integrate-capability.v1 @scenario:preview-binding @capability:reuse-capability.v1 @scenario:insert-typed-call
    case 'bind': { const c = /** @type {any} */ (changeOf(D, n, n.project, n.chosen[n.project])); return set({ change: { project: n.project, key: n.chosen[n.project] }, tool: 'change', again: null, newer: null }, tally('bind', `${n.project}|${c.key}`, 0, c.lines, c.findings.length, 0, 0, 0)); }
    // @capability:integrate-capability.v1 @scenario:recover-dependency @scenario:recover-access @scenario:keep-version
    case 'fix': {
      const c = n.change ? changeOf(D, n, n.change.project, n.change.key) : null, f = c?.findings.find((x) => x.kind === arg);
      if (arg === 'contract') return set({ newer: null, focus: null, kept: n.newer }, tally('contract', n.newer, 1, 0, 1, 0, 0, 0));
      return f && c ? set({ fixed: [...n.fixed, arg === 'access' ? `access:${c.project}:${f.name}` : `dependency:${c.project}`] }, tally('fix', `${arg}|${c.project}`, 0, 1, 1, 0, 0, 0)) : s;
    }
    case 'drop': return set({ change: null });
    // @capability:integrate-capability.v1 @scenario:insert-binding @capability:reuse-capability.v1 @scenario:insert-typed-call
    case 'insert': {
      const c = n.change && /** @type {any} */ (changeOf(D, n, n.change.project, n.change.key));
      // Nothing is written while what stands in its way still does: the client library, or authority the project doesn't hold.
      if (!c || c.findings.length) return s;
      const P1 = P[c.project], docs = { ...n.docs }, written = { ...n.written };
      for (const f of c.files) { if (f.before == null) written[f.key] = { language: f.language, text: f.after }; else docs[f.key] = f.after; }
      const was = { docs: n.docs, written: n.written, pins: n.pins, change: n.change };
      return show(entryKey(P1), { docs, written, pins: { ...n.pins, [c.project]: { key: c.key, version: entryOf(D, n, c.key).version, revision: c.revision } }, past: [...n.past, was], future: [], change: null, inserted: { ...c, files: c.files.map((/** @type {any} */ f) => f.key) }, query: '', sel: c.key }, tally('insert', `${c.project}|${c.key}|${n.past.length}`, 0, c.lines, 0, 0, 0, c.files.length));
    }
    // @capability:integrate-capability.v1 @scenario:undo-binding
    case 'undo': { const w = n.past.at(-1); return set({ ...w, past: n.past.slice(0, -1), future: [...n.future, { docs: n.docs, written: n.written, pins: n.pins, change: n.change }], undone: true }); }
    // @capability:integrate-capability.v1 @scenario:regenerate-binding
    case 'redo': { const w = n.future.at(-1); return set({ ...w, future: n.future.slice(0, -1), past: [...n.past, { docs: n.docs, written: n.written, pins: n.pins, change: n.change }], undone: false }); }
    // @capability:integrate-capability.v1 @scenario:regenerate-binding
    case 'regenerate': { const b = boundOf(n), c = /** @type {any} */ (changeOf(D, n, n.project, b.key)); return set({ again: { lines: c.lines, files: c.files.length, key: b.key, no: (n.again?.no ?? 0) + 1 }, tool: 'change', change: null }, tally('regenerate', `${n.project}|${b.key}`, 0, 0, D.native.bindings[here.language].edits.length, 0, 0, 0)); }
    // @capability:integrate-capability.v1 @scenario:follow-definition @scenario:follow-source
    case 'follow': {
      const b = boundOf(n), e = entryOf(D, n, b?.key), B = N.bindings[here.language];
      if (arg === 'circuit') return set({ sel: b.key, part: n.part === N.follows ? null : N.follows, focus: null });
      const path = bindingOf(D, n, here.id, e).file, key = arg === 'definition' ? `${here.id}/${path}` : refOf(D, n, e, arg), text = /** @type {any} */ (fileOf(D, n, /** @type {string} */ (key))).text;
      return show(key, { line: arg === 'definition' ? text.split('\n').findIndex((/** @type {string} */ l) => l.includes(B.follows)) : 0, sel: b.key }, tally('follow', `${b.key}|${arg}`, 0, 0, 0, 1, 0, 0));
    }
    // @capability:integrate-capability.v1 @scenario:compare-contract
    case 'newer': return set({ newer: n.newer ? null : boundOf(n).key, focus: n.newer ? null : 'newer' }, tally('newer', boundOf(n).key, 1, 0, 0, 0, 0, 0));
    // ---- the client, built and run
    // @capability:run-native-client.v1 @scenario:build-client @scenario:handle-outcome @capability:reuse-capability.v1 @scenario:run-reused-cases
    case 'build': { const p = n.project, x = { ...n, saved: { ...n.saved, ...Object.fromEntries(filesOf(D, n, p).map((f) => `${p}/${f}`).filter((k) => n.docs[k] != null).map((k) => [k, n.docs[k]])) } }; return set({ saved: x.saved, built: { ...n.built, [p]: { digest: buildOf(D, x, p), files: filesOf(D, n, p).length } }, tool: 'cases', asked: null, run: null, into: false }, tally('build', `${p}|${short(buildOf(D, x, p))}`, 0, 0, filesOf(D, n, p).length, 0, 0, 0)); }
    // @capability:run-native-client.v1 @scenario:run-case @scenario:unhandled-outcome @scenario:handle-outcome @capability:reuse-capability.v1 @scenario:run-reused-cases
    case 'case': {
      // A case already run on this build is the evidence kept of it: pressed, it opens that run and starts no other.
      const b = boundOf(n), had = n.runs.findLast((/** @type {any} */ r) => !r.live && r.label === arg && r.key === b.key && r.project === n.project && r.build === n.built[n.project]?.digest);
      if (had) return set({ run: n.run === had.id ? null : had.id, into: false, part: null, focus: null, asked: null });
      const y = runCase(D, n, arg), r = y.runs.at(-1);
      return set({ ...y, sel: b.key }, tally('case', `${n.project}|${r.build?.slice(7, 19)}|${arg}`, 1, 0, 0, r.calls + 1, r.handled ? 1 : 0, 0));
    }
    case 'run': { const r = n.runs.find((/** @type {any} */ x) => x.id === arg); return show(entryKey(P[r.project]), { run: n.run === arg ? null : arg, into: false, part: null, focus: n.run === arg ? null : 'run', sel: r.key }); }
    // @capability:run-native-client.v1 @scenario:step-into-source
    case 'into': { const r = runIn(n), e = entryOf(D, n, r.key), key = refOf(D, n, e, 'source'), at = fileOf(D, n, /** @type {string} */ (key))?.text.split('\n').findIndex((/** @type {string} */ l) => l.includes(`"id": "${r.outcome}"`)) ?? 0; return show(key, { into: true, part: `variant:${r.outcome}`, line: at, sel: r.key }, tally('into', r.id, 0, 0, 0, r.calls + 1, 0, 0)); }
    // @capability:run-native-client.v1 @scenario:step-back-out
    case 'back': { const r = runIn(n); return show(entryKey(P[r.project]), { into: false, line: r.line - 1, part: null }); }
    // @capability:run-native-client.v1 @scenario:request-live
    case 'ask': {
      // The approval is for the run the ask shows: this case, of this revision, on this input. A press that closes it approves nothing.
      const b = boundOf(n), e = b ? entryOf(D, n, b.key) : null, src = e ? sourceOf(D, n, e) : null, f = casesOf(src).find((/** @type {any} */ x) => x.label === arg);
      const off = n.asked === arg || !f;
      return set({ asked: off ? null : arg, admission: null, focus: null,
        approval: off ? null : { fixture: arg, revision: sourceRevision(src), input: sha256(canonical(f.given)) } });
    }
    // @capability:run-native-client.v1 @scenario:admit-live
    case 'admit': {
      if (!n.asked || !n.approval) return s;
      const b = boundOf(n), e = entryOf(D, n, b.key), src = sourceOf(D, n, e), f = casesOf(src).find((/** @type {any} */ x) => x.label === n.asked);
      if (!f) return s;
      const lives = n.runs.filter((/** @type {any} */ r) => r.live);
      // Whether this run may be admitted at all is the run admission's to say: agent/js/admit-capability-run.sej.json, on the frontend kernel.
      const reading = admitCapabilityRun(n.project, e.identity, sourceRevision(src), n.asked, sha256(canonical(f.given)), N.modes.live, n.approval, e.authority.scope,
        lives.map((/** @type {any} */ r) => ({ run: r.id, capability: entryOf(D, n, r.key).identity, revision: r.revision, input: sha256(canonical(r.given)) })),
        put(N.live.id, { n: String(n.runs.length + 1).padStart(4, '0') }), true);
      // A receipt that names no run admitted none: nothing is run and the reading says why.
      if (!reading.run) return set({ admission: reading, focus: 'run' });
      const y = runCase(D, n, n.asked, true), r = y.runs.at(-1);
      return set({ ...y, admission: reading, sel: r.key }, tally('live', r.id, 0, 0, 1, r.calls + 1, 1, 1));
    }
    // @capability:run-native-client.v1 @scenario:tell-runs-apart
    case 'evidence': return set({ focus: n.focus === 'evidence' ? null : 'evidence' }, tally('evidence', n.runs.length, 1, 0, 0, 0, 0, 0));
    // @capability:reuse-capability.v1 @scenario:trace-revision
    case 'trace': return set({ focus: 'trace', traced: true }, tally('trace', n.project, 1, 0, 0, n.runs.filter((/** @type {any} */ r) => r.project === n.project).length, 0, 0));
    // @capability:reuse-capability.v1 @scenario:see-languages
    case 'same': { const was = n.change?.assumed ? n.change : { key: boundOf(n).key, from: n.project }, key = was.key; return show(entryKey(P[arg]), { change: { project: arg, key, assumed: true, from: was.from }, sel: key, run: null, tool: 'change', again: null }, tally('same', arg, 0, changeOf(D, n, arg, key, true)?.lines ?? 0, 0, 0, 0, 0)); }
    // ---- the engineer's rule
    // @capability:contribute-native-rule.v1 @scenario:write-rule
    case 'rule': return show(ruleKey(D), { rule: n.rule ?? { read: null, was: null, kept: [], shown: false, native: false }, sel: null });
    // @capability:contribute-native-rule.v1 @scenario:compare-reuse
    case 'reuse': { const x = reuseOf(D, n); return set({ tool: 'cases', rule: { ...n.rule, reuse: !n.rule.reuse }, run: null }, tally('reuse', x.e.identity, x.total, 0, 0, 0, 0, 0)); }
    // @capability:contribute-native-rule.v1 @scenario:extract-rule @scenario:rewrite-branch
    case 'extract': {
      const text = /** @type {any} */ (fileOf(D, n, ruleKey(D))).text, x = readRule(D, text), read = x.branches.filter((/** @type {any} */ b) => b.sej).length, bad = x.branches.find((/** @type {any} */ b) => b.refused);
      return set({ rule: { ...n.rule, was: n.rule.read, read: text, reuse: false, shown: true, native: false }, sel: null, part: null, tool: 'changes', front: ruleKey(D), line: bad ? bad.line - 1 : null }, tally('extract', sha256(text).slice(7, 19), 0, read, x.branches.length + x.native.length, 0, 0, 0));
    }
    // @capability:contribute-native-rule.v1 @scenario:find-unread
    case 'range': return show(ruleKey(D), { line: Number(arg) - 1, focus: 'range' });
    // @capability:contribute-native-rule.v1 @scenario:keep-native
    case 'keep-native': return set({ rule: { ...n.rule, native: true }, focus: N.focus.kept }, tally(N.focus.kept, ruleKey(D), 0, readRule(D, n.rule.read).native.length, 0, 0, 0, 0));
    // @capability:publish-native-rule.v1 @scenario:compare-results @scenario:find-mismatch @scenario:verify-again
    case 'verify': { const c = compareOf(D, n), off = c.rows.find((r) => !r.agree); return set({ verified: { revision: c.revision, native: c.native, holds: c.holds }, compared: c, tool: 'cases', blocked: null, line: off?.line ? off.line - 1 : null, rule: { ...n.rule, shown: true, reuse: false }, sel: null, front: ruleKey(D), run: null }, tally('verify', `${short(c.revision)}|${c.native.slice(7, 19)}`, c.rows.length, 0, 0, 0, c.rows.filter((r) => r.agree).length, 0)); }
    // @capability:publish-native-rule.v1 @scenario:retain-mismatch
    case 'retain': { const off = n.compared.rows.find((/** @type {any} */ r) => !r.agree); return set({ rule: { ...n.rule, kept: [...n.rule.kept, { label: off.label, given: off.given, expect: off.expect, was: { native: off.native, sej: off.sej, pointer: off.pointer } }] }, focus: 'retained' }, tally('retain', n.rule.kept.length, 0, 0, 0, 0, 0, 1)); }
    // @capability:publish-native-rule.v1 @scenario:block-stale @scenario:review-publication
    case 'publish': {
      // Only the revision the comparison holds on can be approved: any change since, to the rule, its circuit or its cases, blocks it.
      const now = { verified: n.verified?.revision ?? null, current: sourceRevision(ruleSource(D, n)), native: verifiedNow(D, n) };
      return verifiedNow(D, n) && n.verified.holds ? set({ approving: true, blocked: null, focus: 'approval' }, tally('review', now.current, 0, 0, 1, 0, 0, 0)) : set({ blocked: now, approving: false, focus: 'blocked' }, tally('blocked', now.current, 1, 0, 0, 0, 0, 0));
    }
    case 'decline': return set({ approving: false, asked: null, focus: null });
    // @capability:publish-native-rule.v1 @scenario:approve-revision
    case 'approve': {
      // Only what the engineer is reviewing is stored, and only while the comparison still holds of it as it stands.
      if (!n.approving || !n.verified?.holds || !verifiedNow(D, n)) return s;
      const src = ruleSource(D, n), revision = sourceRevision(src), r = R(D), receipt = { version: r.version, revision, native: n.verified.native, source: src, at: put(r.store, { hex: revision.slice(7) }), cases: casesOf(src).length };
      return set({ receipt, approving: false, focus: 'receipt' }, tally('publish', revision, 0, 0, 0, 0, 0, 3));
    }
    case 'receipt': return set({ focus: n.focus === 'receipt' ? null : 'receipt' });
    default: throw new Error(`no target nat:${id}`);
  }
}

/** What a field of the workspace holds now. @param {any} D @param {any} s @param {string} t */
export function natField(D, s, t) {
  const n = s.nat, f = t.slice('input:nat-'.length);
  return f === 'file' ? (n.front ? fileOf(D, n, n.front)?.text ?? '' : '') : f === 'name' ? n.making?.name ?? '' : f === 'query' ? n.query : f === 'version' ? n.version : walkField(D, s, f) ?? '';
}
// @capability:open-native-project.v1 @scenario:edit-source @capability:discover-capability.v1 @scenario:search-at-caret @capability:contribute-native-rule.v1 @scenario:write-rule
/** What the engineer types: a file, read at every keystroke, or a field. The words alone on the line typed are what the finder searches. @param {any} D @param {any} s @param {string} t @param {string} text */
export function natType(D, s, t, text) {
  const n = s.nat, f = t.slice('input:nat-'.length), to = (/** @type {any} */ x) => ({ ...s, nat: { ...n, ...x } });
  if (f === 'name') return to({ making: { ...n.making, name: text } });
  // What was selected goes with the search it was found by, and the record of it with it.
  if (f === 'query') return to({ query: text, sel: null, focus: null, part: null, tool: 'finder', tools: n.tools.includes('finder') ? n.tools : [...n.tools, 'finder'] });
  if (f === 'version') return to({ version: text });
  if (f !== 'file') return walkType(D, s, f, text);
  const was = fileOf(D, n, n.front);
  // The same words again (the page taking the field's last value once it is typed) leave the line where the typing ended.
  if (!was || was.reference || was.text === text) return s;
  const a = was.text.split('\n'), b = text.split('\n'); let i = 0;
  while (i < b.length && a[i] === b[i]) i++;
  // The line the typing ends on: counted back from what follows it unchanged.
  let j = b.length - 1, k = a.length - 1;
  while (j > i && k >= i && a[k] === b[j]) { j--; k--; }
  let line = Math.min(j, b.length - 1);
  while (line > i && !b[line].trim()) line--;
  // The words alone are a search only where the finder has a source to search.
  const asks = D.native.index.sources.length ? new RegExp(D.native.asks).exec(b[line] ?? '') : null;
  return to({ docs: { ...n.docs, [n.front]: text }, line, ...(asks ? { query: asks[1], sel: null, focus: null, part: null, tool: 'finder', tools: n.tools.includes('finder') ? n.tools : [...n.tools, 'finder'] } : {}) });
}

// ------------------------------------------------------------------ what the screens read

/** The circuit in focus: the run's, the capability selected, or the engineer's rule. @param {any} D @param {any} s */
export function circuitOf(D, s) {
  const n = s.nat, r = runIn(n);
  if (!r && n.rule?.shown && !n.sel && n.rule.read != null) return { entry: null, src: ruleSource(D, n), rule: true };
  const e = entryOf(D, n, r?.key ?? n.sel), src = sourceOf(D, n, e);
  return e && src ? { entry: e, src, rule: !!e.rule } : null;
}
/** Every window the workspace draws for the state. What a step shows beside its scenario belongs to the replay, and no part of a project. @param {any} D @param {any} s */
export const natPresent = (D, s) => { const n = s.nat, W = D.native.window;
  return [...(n.making || !n.tabs.length ? [`${W}:${D.native.picker}`] : []), ...n.tabs.map((/** @type {string} */ t) => `${W}:${t}`), ...(circuitOf(D, s) ? ['circuit'] : []), ...n.tools, ...(D.takes ? [] : ['scenario'])]; };
/** The window the engineer works in. @param {any} D @param {any} s */
export const natActive = (D, s) => `${D.native.window}:${s.nat.making || !s.nat.front ? D.native.picker : s.nat.front}`;
/**
 * What a key does here: the first of the presses its chord stands for that the screen offers. Escape closes what was asked last, and Enter
 * in a field makes the press its form is for. @param {any} D @param {any} s @param {string} chord @param {Set<string>} drawn @param {string} field the field the key is pressed in, or ''
 */
export function natKey(D, s, chord, drawn, field = '') {
  const K = D.native.keys, n = s.nat, c = n.rec?.caption;
  const does = { [K.save]: ['save'], [K.build]: ['build'], [K.definition]: ['follow:definition'], [K.into]: ['into'], [K.out]: ['back'], [K.undo]: ['undo'], [K.redo]: ['redo'],
    [K.close]: ['decline', 'drop', ...(n.making ? ['new'] : []), ...(c ? [`rec-caption:${c}`] : [])], [K.enter]: field === 'nat-name' ? ['create'] : field === 'nat-version' ? ['pin'] : field === 'nat-caption' && c ? [`rec-caption:${c}`] : [] };
  const t = (does[chord] ?? []).find((x) => drawn.has(`nat:${x}`));
  return t ? `nat:${t}` : null;
}
/** The path the Explorer shows open. @param {any} s */
export const natPath = (s) => s.nat.front ?? '';

/** Every document the journey answers at the state, each held to its flow contract. @param {any} D @param {any} s @returns {Record<string, any>} */
export function natDocs(D, s) {
  const n = s.nat, N = D.native, C = N.contracts, P = projectsOf(D, n), here = n.project ? P[n.project] : null, c = here ? editorContext(D, n, n.front?.startsWith('~') ? entryKey(here) : n.front) : null, out = /** @type {Record<string, any>} */ ({});
  if (here && c) {
    out.projectRequest = { contractId: C.projectRequest, project: here.id, language: here.language };
    out.context = { contractId: C.context, project: here.id, language: here.language, files: c.files, file: c.file, namespace: c.namespace, imports: c.imports, dependencies: c.dependencies };
  }
  const f = searchOf(D, n), e = entryOf(D, n, n.sel);
  if (here && f) {
    out.searchRequest = { contractId: C.searchRequest, words: n.query, language: here.language, scopes: N.index.sources.map((/** @type {any} */ x) => x.id).filter((/** @type {string} */ x) => !n.off.includes(x)) };
    out.candidates = { contractId: C.candidates, words: n.query, candidates: f.shown.map((x) => ({ identity: x.identity, version: x.version, revision: heldRevision(D, n, x), source: x.source, scope: x.authority.scope, allowed: allowed(n, x, here.id) })) };
  }
  const ch = n.change ? changeOf(D, n, n.change.project, n.change.key) : null, bound = boundOf(n);
  if (ch) {
    const to = P[ch.project];
    out.bindingRequest = { contractId: C.bindingRequest, project: to.id, language: to.language, capability: entryOf(D, n, ch.key).identity, revision: ch.revision };
    out.change = { contractId: C.change, project: to.id, capability: entryOf(D, n, ch.key).identity, revision: ch.revision, rules: N.bindings[to.language].revision, files: ch.files.map((x) => ({ path: x.path, before: x.before == null ? null : sha256(x.before), after: sha256(x.after), lines: sum(x.hunks.map((/** @type {any} */ h) => h.added.length)) })), findings: ch.findings };
  }
  // What a build is of, and whether it holds, is the circuit's answer: the page hands it the source, the binding and the call.
  if (here && n.built[here.id]) { const r = builtOf(D, n, here, bound, ch); out.build = { contractId: C.build, project: r.project, files: `sha256:${r.files}`, compiled: r.compiled, capability: r.identity ? { identity: r.identity, revision: r.revision } : null }; }
  const r = runIn(n);
  if (r) {
    out.runRequest = { contractId: C.runRequest, project: r.project, capability: entryOf(D, n, r.key).identity, revision: r.revision, fixture: r.label, mode: N.modes[r.live ? 'live' : 'fixture'] };
    // The receipt is what the run admission answered for this run, not a second one of the page's own.
    if (r.live && n.admission?.run === r.id) { const { contractId: _c, status: _s, says: _y, ...held } = n.admission; out.admission = { contractId: C.admission, ...held }; }
  }
  if (n.rule?.read != null) {
    const x = readRule(D, n.rule.read), src = ruleSource(D, n);
    out.ruleRequest = { contractId: C.ruleRequest, project: R(D).project, file: R(D).path, lines: [x.from, x.to], language: R(D).language };
    // What the reading says is the circuit's answer: which branch became which condition, which was left where, and what stays.
    const g = readingOf(D, n, x, src);
    out.reading = { contractId: C.reading, file: g.file, native: `sha256:${g.native}`, capability: g.capability, revision: `sha256:${g.revision}`, read: g.read, unread: g.unread, stays: g.stays };
  }
  // What the comparison says — which cases agree, where the two part, and whether it still holds — is the comparer's answer.
  if (n.compared) { const v = comparisonOf(D, n, n.compared); out.comparison = { contractId: C.comparison, capability: v.capability, revision: `sha256:${v.revision}`, native: `sha256:${v.native}`, cases: v.cases.map((/** @type {any} */ y) => ({ label: y.label, native: y.native || null, sej: y.sej || null, agree: y.agree, ...(y.pointer ? { pointer: y.pointer } : {}) })), holds: v.holds }; }
  if (n.approving || n.receipt) out.publicationRequest = { contractId: C.publicationRequest, capability: R(D).identity, version: R(D).version, revision: n.receipt?.revision ?? n.verified.revision, scope: R(D).authority.publishes };
  if (n.receipt) out.receipt = { contractId: C.receipt, capability: R(D).identity, version: n.receipt.version, revision: n.receipt.revision, at: n.receipt.at, cases: n.receipt.cases, simulated: true };
  if (here && e?.rule && n.chosen[here.id] === n.sel) out.reuseRequest = { contractId: C.reuseRequest, project: here.id, language: here.language, capability: e.identity, revision: heldRevision(D, n, e) };
  return { ...out, ...walkDocs(D, s, HOOKS) };
}
/** What a scene ends on: its outcome contract, from the state and what the scene handled. @param {any} D @param {any} s @param {string} contract @param {any} handled */
export function natResult(D, s, contract, handled) {
  const n = s.nat, C = D.native.contracts, d = natDocs(D, s), P = projectsOf(D, n), here = n.project ? P[n.project] : null, b = boundOf(n), last = n.runs.at(-1), ref = (/** @type {any} */ x) => ({ contract: x.contractId, digest: sha256(canonical(x)) });
  const id = (/** @type {string | undefined} */ key) => entryOf(D, n, key ?? null)?.identity;
  // Where opening ends is the circuit's answer, not the page's: it says OPENED only once the language service has read the main file.
  const opened = contract === C.projectResult && here ? openingOf(D, n, here) : null;
  // Where the reading ends is the circuit's answer too: EXTRACTED only once every branch is a condition and every line is accounted for.
  const got = contract === C.ruleResult ? readingOf(D, n, readRule(D, n.rule.read), ruleSource(D, n)) : null;
  const body = contract === C.projectResult ? { status: opened.open ? D.native.outcomes.opened : UNOPENED, project: here?.id, language: here?.language, file: d.context.file, context: ref(d.context), unsaved: opened.unsaved, ...(opened.open ? {} : { refused: { check: opened.status.toLowerCase(), says: opened.says } }) }
    : contract === C.selection ? { status: D.native.outcomes.selected, capability: id(n.chosen[n.project]), version: entryOf(D, n, n.chosen[n.project])?.version, revision: heldRevision(D, n, entryOf(D, n, n.chosen[n.project])), from: ref(d.candidates ?? { contractId: C.candidates }) }
    : contract === C.bindingResult ? { status: D.native.outcomes.bound, project: here?.id, capability: id(b?.key), revision: b?.revision, files: n.inserted.files.length, lines: n.inserted.lines, duplicated: n.again?.lines ?? 0 }
    : contract === C.runResult ? { status: D.native.outcomes.reached, run: last.id, mode: D.native.modes[last.live ? 'live' : 'fixture'], capability: id(last.key), revision: last.revision, outcome: last.outcome, retained: n.runs.filter((/** @type {any} */ r) => !r.live).length, executed: n.runs.filter((/** @type {any} */ r) => r.live).length }
    : contract === C.ruleResult ? { status: got.status === 'READ' ? D.native.outcomes.extracted : UNREAD, capability: R(D).identity, revision: d.reading.revision, reading: ref(d.reading), native: d.reading.stays.length, unread: d.reading.unread.length }
    : contract === C.publicationResult ? { status: D.native.outcomes.published, capability: d.receipt.capability, version: d.receipt.version, revision: d.receipt.revision, receipt: ref(d.receipt), comparison: ref(d.comparison) }
    : contract === C.reuseResult ? { status: D.native.outcomes.reused, project: n.runs.at(-1).project, capability: id(n.runs.at(-1).key), revision: n.runs.at(-1).revision, runs: n.runs.filter((/** @type {any} */ r) => r.project === n.runs.at(-1).project).map((/** @type {any} */ r) => r.id), ordered: n.runs.filter((/** @type {any} */ r) => r.live && r.project === n.runs.at(-1).project).length }
    : d.results[contract];
  return { contractId: contract, ...body, handled };
}

/** What a step is shown by, and what the screens draw. @param {any} D @param {any} s */
export function natData(D, s) {
  const n = s.nat;
  if (!n) return null;
  const N = D.native, P = projectsOf(D, n), here = n.project ? P[n.project] : null, front = n.front ? fileOf(D, n, n.front) : null, c = here ? editorContext(D, n, front && !front.reference ? n.front : entryKey(here)) : null;
  const profile = (/** @type {string | undefined} */ id) => D.language.profiles[id ?? '']?.language ?? '';
  const f = searchOf(D, n), circuit = circuitOf(D, s), e = circuit?.entry ?? null, src = circuit?.src ?? null, list = (/** @type {any[]} */ xs) => xs.join(', ');
  const ch = n.change ? changeOf(D, n, n.change.project, n.change.key) : null, b = boundOf(n), be = entryOf(D, n, b?.key), r = runIn(n), C = n.compared, rr = n.rule?.read != null ? readRule(D, n.rule.read) : null;
  const same = (f?.shown ?? []).filter((x) => e && tail(x.identity) === tail(e.identity)), worked = r ? nativeCalls(D, n, r) : null, lives = n.runs.filter((/** @type {any} */ x) => x.live), off = C?.rows.find((/** @type {any} */ x) => !x.agree);
  const dirty = unsavedOf(D, n), u = n.focus?.startsWith('usage:') ? e?.usages[Number(n.focus.slice(6))] : null, call = worked?.steps.findLast((/** @type {any} */ x) => x.calls?.length);
  const first = rr?.branches.find((/** @type {any} */ x) => x.refused), mine = n.runs.filter((/** @type {any} */ x) => x.project === n.project);
  const made = Object.values(n.made).at(-1);
  return {
    projects: Object.keys(P).length, project: here?.name ?? '', language: profile(here?.language), framework: here?.framework ?? '', file: front?.name ?? '', path: front?.path ?? '', line: n.line == null ? '' : n.line + 1,
    // The line typed, or the last above it with words while the engineer stands on an empty one.
    typed: front && n.line != null ? front.text.split('\n').slice(0, n.line + 1).filter((/** @type {string} */ l) => l.trim()).at(-1)?.trim() ?? '' : '', namespace: c?.namespace ?? '', imports: c?.imports.length ?? 0, importList: list(c?.imports ?? []), dependencies: c?.dependencies.length ?? 0, dependencyList: list(c?.dependencies ?? []), manifest: here?.manifest ?? '',
    dirty: dirty.length, dirtyFile: dirty[0]?.split('/').at(-1) ?? '', open: n.tabs.length, reference: !!front?.reference, readOnly: front?.reference ? N.words.readOnly : N.words.editable, ranges: front?.ranges?.length ?? 0, made: made ? { name: made.name, language: profile(made.language), files: Object.keys(made.files).length, list: Object.keys(made.files).map((x) => x.split('/').at(-1)).join(', ') } : null,
    search: f ? { query: n.query, count: f.all.length, shown: f.shown.length, sources: N.index.sources.filter((/** @type {any} */ x) => f.counts[x.id] && !n.off.includes(x.id)).map((/** @type {any} */ x) => `${x.word} ${f.counts[x.id]}`).join(' · '), asked: N.index.sources.length - n.off.length, first: f.shown[0] ? entryRef(f.shown[0]) : '', names: list(f.shown.map((x) => tail(x.identity))) } : null,
    sel: e && src ? { identity: e.identity, version: e.version, key: entryRef(e), revision: short(heldRevision(D, n, e)), inputs: list(src.given.map((/** @type {any} */ g) => g.name)), outcomes: list(src.outcomes.map((/** @type {any} */ o) => o.id)), count: src.outcomes.length, scope: e.authority.scope, owner: e.authority.owner, effects: e.effects?.length ?? 0, effect: e.effects?.at(-1), examples: casesOf(src).length,
      providers: list([...new Set(src.steps.filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => x.provider))]), kernel: kernels(D, e).kernel, usages: e.usages?.length ?? 0, purpose: e.purpose, source: N.index.sources.find((/** @type {any} */ x) => x.id === e.source)?.word, same: same.length, sameNames: same.map(entryRef).join(' · ') } : null,
    usage: u ? { project: u.project, file: u.file, line: u.line, text: u.text } : null, part: n.part ? n.part.split(':').slice(1).join(':') || n.part : '',
    chosen: here && n.chosen[here.id] ? { key: n.chosen[here.id], revision: short(heldRevision(D, n, entryOf(D, n, n.chosen[here.id]))) } : null, version: n.version,
    change: ch ? { project: P[ch.project].name, language: profile(P[ch.project].language), files: ch.files.length, list: list(ch.files.map((x) => x.path.split('/').at(-1))), lines: ch.lines, rules: ch.rules, findings: ch.findings.length, blocked: list(ch.findings.map((x) => x.name)), revision: short(ch.revision), import: ch.files.flatMap((x) => x.hunks).find((/** @type {any} */ h) => h.rule === N.importRule)?.added.at(-1) ?? '' } : null,
    fixed: n.fixed.length, fixedLast: n.fixed.at(-1)?.split(':').at(-1) ?? '', inserted: n.inserted ? { files: n.inserted.files.length, lines: n.inserted.lines } : null, past: n.past.length, future: n.future.length, again: n.again, entry: here ? short(sha256(/** @type {any} */ (fileOf(D, n, entryKey(here))).text)) : '', wasEntry: here ? short(sha256(n.past[0]?.docs[entryKey(here)] ?? here.files[here.entry].text)) : '',
    pinned: here && n.held[here.id] ? { version: n.held[here.id].version, revision: short(n.held[here.id].revision), key: n.held[here.id].key } : null, bound: b && be ? { key: b.key, name: tail(be.identity), version: b.version, revision: short(b.revision), call: here ? bindingOf(D, n, here.id, be).call + '…)' : '' } : null, newer: be?.newer ? { version: be.newer.version, adds: be.newer.adds.name, says: be.newer.says } : null, kept: n.kept ?? '',
    built: here && n.built[here.id] ? { files: n.built[here.id].files, now: builtNow(D, n), digest: short(n.built[here.id].digest) } : null,
    run: r ? { id: r.id, label: r.label, outcome: r.outcome, shows: r.shows, line: r.line, call: r.call, handled: r.handled, calls: r.calls, kernel: r.kernel, revision: short(r.revision), given: Object.entries(r.given).map(([k, v]) => `${k} ${v}`).join(', '), mode: r.live ? N.words.live : N.words.fixture, scope: r.scope ?? '', before: r.before ?? '', after: r.after ?? '', receipt: r.result?.[N.live.receipt] ?? '', provider: call?.provider ?? '', request: call ? JSON.stringify(call.calls[0].request) : '', pointer: pointerOf(src, r.outcome) } : null,
    asked: n.asked ?? '', into: n.into, runs: n.runs.length, retained: n.runs.length - lives.length, executed: lives.length, placed: lives.length, lastLive: lives.at(-1)?.id ?? '',
    rule: n.rule ? { branches: readRule(D, /** @type {any} */ (fileOf(D, n, ruleKey(D))).text).branches.length, last: readRule(D, /** @type {any} */ (fileOf(D, n, ruleKey(D))).text).branches.at(-1)?.text ?? '', read: rr?.branches.filter((/** @type {any} */ x) => x.sej).length ?? 0, total: rr?.branches.length ?? 0, unread: rr?.branches.filter((/** @type {any} */ x) => x.refused).length ?? 0, native: rr?.native.length ?? 0, nativeText: rr?.native[0]?.text ?? '', line: first?.line ?? '', range: first ? `${first.refused.from}–${first.refused.to}` : '', token: first?.refused.name ?? '', says: first ? put(N.codes[first.refused.code], { name: first.refused.name }) : '', accounted: !!rr && n.rule.native && !first,
      revision: ruleSource(D, n) ? short(sourceRevision(ruleSource(D, n))) : '', cases: ruleSource(D, n) ? casesOf(ruleSource(D, n)).length : 0, kept: n.rule.kept.at(-1)?.label ?? '', selected: rr?.branches.find((/** @type {any} */ x) => n.part === `variant:${x.id}`)?.text ?? '', selectedLine: rr?.branches.find((/** @type {any} */ x) => n.part === `variant:${x.id}`)?.line ?? '', ...(n.rule.reuse ? (() => { const x = reuseOf(D, n); return { reuse: entryRef(x.e), fits: x.fits, tried: x.total, missing: x.rows[0].missing.join(', ') }; })() : {}) } : null,
    compare: C ? { agree: C.rows.filter((/** @type {any} */ x) => x.agree).length, total: C.rows.length, holds: C.holds, now: verifiedNow(D, n), revision: short(C.revision), list: C.rows.map((/** @type {any} */ x) => `${x.label} ${x.sej}`).join(' · '), off: off?.label ?? '', native: off ? off.native ?? N.words.nothing : '', sej: off?.sej ?? '', pointer: off?.pointer ?? '' } : null,
    blocked: n.blocked ? { verified: n.blocked.verified ? short(n.blocked.verified) : N.words.nothing, current: short(n.blocked.current) } : null, approving: n.approving, publishes: R(D)?.authority.publishes ?? '', publishing: R(D) ? `${R(D).identity}@${R(D).version}` : '',
    receipt: n.receipt ? { version: n.receipt.version, revision: short(n.receipt.revision), at: n.receipt.at, cases: n.receipt.cases, key: `${R(D).identity}@${n.receipt.version}` } : null,
    mine: { runs: mine.length, outcomes: mine.map((/** @type {any} */ x) => x.outcome).join(' · '), revisions: new Set(mine.map((/** @type {any} */ x) => x.revision)).size, live: mine.filter((/** @type {any} */ x) => x.live).length, revision: mine[0] ? short(mine.at(-1).revision) : '' }, traced: n.traced, ...walkData(D, s),
  };
}
