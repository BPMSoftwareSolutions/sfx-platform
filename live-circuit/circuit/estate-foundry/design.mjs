import { lanesOf, areasOf, linesIn } from './js/sources.js';
// Offline qualification only. Compile the retained inputs with the platform's reader and SEJ engine.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { problems, unknown } from '../contract-check.js';
import { W } from '../workbench/js/data.js';
import { J } from '../sej/js/data.js';
import { circuitDocOfSej, fixtureRunOf } from '../sej/js/from-sej.js';
import { evaluate } from '../sej/js/sej.js';
import { canonical } from '../sej/js/declaration.js';
import { writeMethod, writeModules, kebab } from './js/writer.js';
import { methodOf, typeOf } from './js/java.js';
import * as TypeScript from './js/typescript.js';

export const DESIGN = fileURLToPath(new URL('./', import.meta.url));
const inputs = JSON.parse(gunzipSync(fs.readFileSync(new URL('../../../docs/foundry/design/inputs.json.gz', import.meta.url))));
const bytesOf = file => Buffer.from(inputs[file]);
const mine = file => JSON.parse(inputs[file] ?? fs.readFileSync(path.join(DESIGN, file), 'utf8'));
const dir = p => Object.keys(inputs).filter(k => k.startsWith(p + '/') && k.endsWith('.json')).map(k => k.slice(p.length+1)).sort();
export const sha = bytes => 'sha256:' + crypto.createHash('sha256').update(bytes).digest('hex');
const SEJ = 'sej-source', SPEC = 'feature-spec';
const contracts = new Map();
for (const base of ['.', '../sej']) {
  for (const file of mine(base+'/registry.json').contracts) {
    const name = path.basename(file, '.schema.json');
    const schema = mine(base+'/'+file);
    const errors = unknown(schema);
    if (errors.length) throw Error(file + ': ' + errors.join(', '));
    if (!contracts.has(name)) contracts.set(name, schema);
  }
}
export const checked = new Map();
function hold(id, doc, where) {
  const [name, ref] = id.split('#');
  const schema = contracts.get(name);
  if (!schema) throw Error('Missing contract ' + name);
  const errors = problems(ref ? { $defs: schema.$defs, $ref: '#'+ref } : schema, doc);
  if (errors.length) throw Error(where + ' ' + errors.slice(0,3).join('\n'));
  checked.set(name, (checked.get(name) ?? 0) + 1);
}
function cmDrawing() {
  return { ...W, kernels: structuredClone(inputs.kernels), models: {providers: []}, sej: J.sej,
    strip: W.surface.panels.strip, panels: W.surface.panels };
}

/**
 * The roles of the writings the subject names (data/subject.json writings), worked out from their revisions, never named: the method as
 * first read (the first rules, written whole), the composition before the rule is learned (the first rules, the last boundary), the
 * method whole once it is (the last rules, written whole) and the composition proposed for replacement (the last of both).
 * @param {{ id: string, rules: number, boundary: number }[]} list
 */
export function rolesOf(list) {
  const at = (/** @type {number} */ r, /** @type {number} */ b) => list.find((w) => w.rules === r && w.boundary === b)?.id ?? null;
  const r0 = Math.min(...list.map((w) => w.rules)), r1 = Math.max(...list.map((w) => w.rules)), b1 = Math.max(...list.map((w) => w.boundary));
  return { first: at(r0, 1), before: at(r0, b1), whole: at(r1, 1), final: at(r1, b1) };
}

/** A case's answer for a line: the base's, with the case's own over it. @param {any} C @param {any} k @param {string} line */
function answerAt(C, k, line) {
  const b = C.base.answers[line], c = k.answers?.[line];
  if (c === undefined) return b;
  return b && typeof b === 'object' && c && typeof c === 'object' ? { ...b, ...c } : c;
}

/** A writing's fixture for a case: each step's answer by the line of the call it makes, into every module it runs. @param {any} w @param {string} id @param {(line: string) => any} at */
function answersOf(w, id, at) {
  const src = w.sources[id], cr = w.credits[id];
  /** @type {Record<string, any>} */ const out = {};
  for (const st of src.steps) {
    const c = cr[`operation:${st.name}`] ?? {};
    if (st.provider) { const a = at(String(c.lines?.[0])); if (a !== undefined) out[st.name] = a; }
    else if (st.runs) {
      if (c.merge) { const inner = w.sources[st.runs]; out[st.name] = { answers: Object.fromEntries(inner.steps.filter((/** @type {any} */ x) => x.provider).map((/** @type {any} */ x) => [x.name, at(String(c.site))])) }; }
      else out[st.name] = { answers: answersOf(w, st.runs, at) };
    }
  }
  return out;
}

/**
 * What a run observably did, as the subject says to observe it (data/subject.json observe): where it ended, how many calls of one provider
 * it made, and the value each call of another wrote where it changed a row.
 * @param {any} run @param {any} O
 */
function observedOf(run, O) {
  let admissions = 0;
  /** @type {string[]} */ const rows = [];
  (function walk(/** @type {any} */ r) {
    for (const s of r.steps) {
      if (s.kind === 'scenario' && s.run) walk(s.run);
      if (s.kind !== 'call' || s.skipped) continue;
      if (s.provider === O.admissions.provider) admissions += 1;
      const call = s.calls?.[0];
      if (s.provider === O.rows.provider && call?.answer === O.rows.changed) rows.push(String(O.rows.value.split('.').reduce((/** @type {any} */ x, /** @type {string} */ k) => x?.[k], call.request) ?? ''));
    }
  })(run);
  return { ends: run.outcome, admissions, rows };
}

/**
 * A run as the circuit lights it (circuit maintenance's routeOf reads { steps: [{ op, result }], outcome, kernel }), with each module's own run
 * kept by its step, and each call's request and answer where a tie reads them.
 * @param {any} w @param {string} id @param {any} run @returns {any}
 */
function litOf(w, id, run) {
  const src = w.sources[id], oc = src.outcomes.find((/** @type {any} */ x) => x.id === run.outcome);
  return {
    source: id, kernel: run.kernel, given: run.given, outcome: { id: run.outcome, classification: oc?.classification ?? 'unmatched' },
    steps: run.steps.map((/** @type {any} */ s) => {
      const call = s.calls?.[0], answer = call?.answer ?? (s.kind === 'scenario' ? s.run?.result : s.value);
      const result = s.skipped ? 'skip' : answer && typeof answer === 'object' && answer.ok === false ? 'fail' : 'ok';
      return { op: s.name, result, ...(call ? { request: call.request, answer: call.answer } : {}), ...(s.kind === 'value' ? { value: s.value } : {}), ...(s.run ? { inner: litOf(w, s.scenario, s.run), result: s.run.result } : {}) };
    }),
  };
}

/** The differences between what the original did and what a writing did. @param {any} a @param {any} b */
const differencesOf = (a, b) => ['ends', 'admissions', 'rows'].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map((k) => ({ member: k, original: a[k], circuit: b[k] }));

/** Each provider's contracts, from the requests the writing composes and what its credit says it answers. @param {any} w */
function providersOf(w) {
  /** @type {Map<string, any>} */ const out = new Map();
  for (const [id, src] of Object.entries(w.sources)) for (const st of /** @type {any} */ (src).steps) {
    if (!st.provider) continue;
    const c = w.credits[id][`operation:${st.name}`] ?? {};
    const fields = Object.keys(st.expression?.fields ?? {});
    const answer = c.answer ? c.answer : c.ok ? { type: 'object', required: ['ok'], properties: { ok: { type: 'boolean' }, failure: { type: 'string' } } } : c.answers === 'count' ? { type: 'integer', minimum: 0 } : c.answers === 'text' ? { type: 'string' } : { type: 'object' };
    if (!out.has(st.provider)) out.set(st.provider, { id: st.provider, request: { type: 'object', required: fields }, answer });
  }
  return out;
}

export function bundle() {
  checked.clear();
  const surface = mine('data/surface.json'), look = mine('data/look.json'), uses = mine('data/uses.json'), needs = mine('data/needs.json');
  const subject = mine('data/subject.json');
  // The explorer's document: its UX and UI, held to circuit maintenance's contract, which its one engine (js/explorer.js) draws from.
  const explorer = mine('data/explorer.json');
  hold('explorer', explorer, 'data/explorer.json');
  // Working in a repository: the workspace's document (circuit maintenance's workspace contract, drawn and played by its one engine,
  // js/workspace.js), the project it works on (the contract's project: every file kept by digest, every run as it was recorded) and the
  // explorer of its working copy, under the same explorer contract.
  const workspace = workspaceOf();
  hold('subject', subject, 'data/subject.json');
  const roles = rolesOf(subject.writings);
  const org = mine('data/org.json'), repo = mine(`data/repos/${subject.repo}.json`), accounting = mine('data/accounting.json');
  const rules = mine('data/rules.json'), model = mine('data/model.json'), cases = mine('data/cases.json'), boundary = mine('data/boundary.json'), fit = mine('data/fit.json');
  for (const [name, doc] of /** @type {[string, any][]} */ ([['surface', surface], ['look', look], ['uses', uses], ['needs', needs], ['org', org], ['repo', repo], ['accounting', accounting], ['rules', rules], ['model', model], ['cases', cases], ['boundary', boundary], ['fit', fit]])) hold(name, doc, `data/${name}`);
  /** @type {Record<string, any>} */ const scenes = {};
  for (const f of dir('data/scenes')) { const x = mine('data/scenes/' + f); hold('scene', x, 'data/scenes/' + f); scenes[x.id] = x; }

  // ---------------------------------------------------------------- the code, as copied

  const kept = repo.copied.find((/** @type {any} */ c) => c.path === subject.code.subject);
  const bytes = bytesOf(kept.kept);
  if (sha(bytes) !== kept.digest) throw new Error(`${kept.kept} is not the file taken (${kept.digest})`);
  const text = bytes.toString('utf8');
  const M = methodOf(text, subject.method), T = typeOf(text);
  const test = repo.copied.find((/** @type {any} */ c) => c.path === subject.code.tests);
  const testText = bytesOf(test.kept).toString('utf8');
  if (sha(testText) !== test.digest) throw new Error(`${test.kept} is not the file taken`);
  const code = {
    file: kept.path, digest: kept.digest, lines: text.split('\n'), method: { name: M.name, line: M.line, end: M.end, params: M.params },
    members: T.methods.map((m) => ({ name: m.name, line: m.line, end: m.end, public: m.public })),
    test: { file: test.path, digest: test.digest, lines: testText.split('\n') },
  };

  // ---------------------------------------------------------------- the writings

  const cm = cmDrawing();
  /** @type {Record<string, any>} */ const writings = {};
  // A boundary at revision n: the modules of the last revision at or before it that names modules, and every merge named up to it.
  const boundaryAt = (/** @type {number} */ n) => { const upTo = boundary.revisions.filter((/** @type {any} */ r) => r.n <= n); return { n, modules: upTo.filter((/** @type {any} */ r) => r.modules).at(-1)?.modules ?? [], merges: upTo.flatMap((/** @type {any} */ r) => r.merges ?? []), handsBack: boundary.handsBack }; };
  for (const W of subject.writings) {
    const o = { rules, revision: W.rules, model, types: repo.types };
    /** @type {any} */ let w;
    const B = boundaryAt(W.boundary);
    if (!B.modules.length) { const x = writeMethod(text, subject.method, o); w = { sources: { [x.source.id]: x.source }, credits: { [x.source.id]: x.credits }, root: x.source.id, whole: x }; }
    else {
      const x = writeModules(text, subject.method, { ...o, boundary: B });
      w = { sources: { [x.source.id]: x.source }, credits: { [x.source.id]: x.credits }, root: x.source.id, whole: x.whole };
      for (const [id, m] of Object.entries(x.modules)) { w.sources[id] = m.source; w.credits[id] = m.credits; }
      w.modules = Object.fromEntries(Object.entries(x.modules).map(([id, m]) => [id, { ...m.module, given: m.given, exports: m.exports }]));
    }
    // Every source carries its providers' contracts, held to circuit maintenance's SEJ source contract.
    const provs = providersOf(w);
    for (const [id, src] of Object.entries(w.sources)) {
      src.providers = [...new Set(src.steps.filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => s.provider))].map((p) => provs.get(p));
      hold(SEJ, src, `${W.id}/${id}`);
    }
    w.id = W.id; w.rules = W.rules; w.boundary = W.boundary;
    w.forms = w.whole.forms; w.holes = w.whole.holes; w.lines = w.whole.lines; w.wholeCredits = w.whole.credits; w.wholeSteps = w.whole.source.steps.map((/** @type {any} */ s) => s.name);
    delete w.whole;
    writings[W.id] = w;
  }

  // ---------------------------------------------------------------- the kernels: every provider on the Java kernel, by its profile

  const typeFile = (/** @type {string} */ field) => { const t = T.fields.find((f) => f.name === field)?.type; return t ? repo.types[t]?.file ?? null : null; };
  /** @type {Record<string, any>} */ const profiles = {};
  for (const w of Object.values(writings)) for (const [id, src] of Object.entries(w.sources)) for (const st of /** @type {any} */ (src).steps) {
    if (!st.provider || profiles[st.provider]) continue;
    const [head, method] = st.provider.split('.');
    const c = w.credits[id][`operation:${st.name}`] ?? {};
    // Where the provider stands on its kernel is the call rule's data (data/rules.json calls[].runs), filled from what the reading found.
    const runsOn = rules.calls.find((/** @type {any} */ r) => r.id === c.rule)?.runs ?? { module: '{collaborator}', export: '{method}' };
    const filled = (/** @type {string} */ t) => fill(t, { collaborator: typeFile(head) ?? head, subject: kept.path, method });
    profiles[st.provider] = { kernel: subject.kernel, runtime: surface.kernel.runtime, entry: { module: filled(runsOn.module), export: filled(runsOn.export) }, says: surface.kernel.says[c.rule] ?? surface.kernel.says.default };
  }
  cm.kernels = { ...cm.kernels, profiles: { ...cm.kernels.profiles, ...profiles } };

  // ---------------------------------------------------------------- each source as the engine draws it, with its feature spec

  const mm = model.methods[subject.method];
  const saysOf = (/** @type {string} */ id) => Object.values(mm.throws).concat(Object.values(mm.fails)).find((/** @type {any} */ x) => x.outcome === id)?.says ?? mm.returns.outcomes[id]?.says ?? boundary.revisions.flatMap((/** @type {any} */ r) => [...(r.modules ?? []), ...(r.merges ?? [])]).find((/** @type {any} */ m) => m.continues?.id === id)?.purpose ?? id;
  /** @type {Record<string, any>} */ const circuits = {};
  for (const w of Object.values(writings)) {
    circuits[w.id] = {};
    for (const [id, src] of Object.entries(w.sources)) {
      const mod = w.modules?.[id];
      const credit = (/** @type {string} */ step) => w.credits[id][`operation:${step}`] ?? {};
      const nameOf = (/** @type {string} */ step) => step === boundary.handsBack ? surface.inspect.handsBack : credit(step).module ? w.modules[credit(step).module].name : mm.names[String(credit(step).site ?? credit(step).lines?.[0])] ?? (w.modules?.[step]?.name) ?? step;
      const feature = {
        id, title: mod?.name ?? surface.inspect.title, status: 'proposed-for-review',
        story: { as: mm.story.as, want: mod ? mod.purpose : mm.story.want, soThat: mm.story.soThat },
        purpose: mod?.purpose ?? mm.purpose,
        input: { contract: `${id}-request.v1`, fields: src.given.map((/** @type {any} */ g) => ({ name: g.name, type: g.type })) },
        event: { id: `${id}-requested`, responsibility: mod?.purpose ?? mm.purpose },
        outcomes: src.outcomes.map((/** @type {any} */ x) => ({ id: x.id, classification: x.classification, says: saysOf(x.id) })),
        providers: src.steps.filter((/** @type {any} */ s) => s.provider || s.runs).map((/** @type {any} */ s) => ({ id: s.provider ?? s.runs, step: s.name, says: nameOf(s.name) })),
        scenarios: [], levels: [],
      };
      hold(SPEC, feature, `${w.id}/${id} feature`);
      const full = { ...src, feature };
      circuits[w.id][id] = { doc: circuitDocOfSej(full, { derives: cm.sej.derives, namespace: 'sidefx:foundry' }), feature, names: Object.fromEntries(src.steps.map((/** @type {any} */ s) => [s.name, nameOf(s.name)])) };
    }
  }

  // ---------------------------------------------------------------- the workspace's selection, transformed, and run beside the original
  workspace.data.transform = transformOf(cm, workspace.data.project, rules, surface);

  // ---------------------------------------------------------------- every case on every writing, beside the original

  /** @type {Record<string, any>} */ const runs = {}, parity = {};
  for (const w of Object.values(writings)) {
    runs[w.id] = {};
    const differ = [];
    for (const k of cases.cases) {
      const given = { ...cases.base.given, ...(k.given ?? {}) };
      const fx = { label: k.id, given, answers: answersOf(w, w.root, (line) => answerAt(cases, k, line)), expect: null };
      const run = fixtureRunOf(w.sources[w.root], fx, { world: w.sources, kernels: cm.kernels, kernel: subject.kernel });
      if (run.caught) throw new Error(`${w.id}: case ${k.id} was caught at ${run.caught.step} (${run.caught.side}): ${JSON.stringify(run.caught.errors).slice(0, 200)}`);
      const observed = observedOf(run, subject.observe), d = differencesOf(k.original, observed);
      runs[w.id][k.id] = { lit: litOf(w, w.root, run), observed, differences: d, given };
      if (d.length) differ.push(k.id);
    }
    const ends = new Set(Object.values(runs[w.id]).map((/** @type {any} */ r) => r.observed.ends));
    parity[w.id] = { cases: cases.cases.length, held: cases.cases.length - differ.length, differ, reached: w.sources[w.root].outcomes.filter((/** @type {any} */ x) => ends.has(x.id)).map((/** @type {any} */ x) => x.id), outcomes: w.sources[w.root].outcomes.map((/** @type {any} */ x) => x.id) };
  }

  // ---------------------------------------------------------------- the organization and the repository

  const lanes = lanesOf(org, rules), areas = areasOf(repo.files, accounting);
  const readsOf = language => lanes.find(lane => lane.language === language)?.reads;
  const ways = repo.sites.filter((/** @type {any} */ s) => s.member === subject.method).map((/** @type {any} */ s) => ({ ...s, id: kebab(path.basename(s.file, '.java')), area: areas.find((/** @type {any} */ a) => new RegExp(a.match).test(s.file)).id }));
  // Each way in is a circuit of its own: what it is given and the one call it makes, bound to the method by reference.
  /** @type {Record<string, any>} */ const entries = {};
  for (const wy of ways) {
    const root = writings[/** @type {string} */ (roles.first)].root, step = kebab(subject.method);
    const src = { id: wy.id, revision: 1, intent: fill(surface.repository.entry, { file: path.basename(wy.file), member: M.name }), given: writings[/** @type {string} */ (roles.first)].sources[root].given, steps: [{ name: step, runs: root, expression: { op: 'object', fields: Object.fromEntries(M.params.map((p) => [p.name, { op: 'path', path: p.name }])) } }], outcomes: [{ id: subject.entry.outcome, classification: 'success', when: { op: 'literal', value: true } }] };
    hold(SEJ, src, `entry ${wy.id}`);
    entries[wy.id] = { doc: circuitDocOfSej(src, { derives: cm.sej.derives, namespace: 'sidefx:foundry' }), source: src, names: { [step]: fill(surface.repository.handsTo, { member: M.name }) } };
  }
  const repository = {
    id: repo.id, commit: repo.commit, taken: repo.taken, by: repo.by, capability: repo.capability, files: repo.files.length,
    // The listing as git gave it, each path at its index (the explorer's tree), and the files whose content was read and kept by digest.
    paths: repo.files, kept: repo.copied,
    areas: areas.map((/** @type {any} */ a, /** @type {number} */ at) => ({ id: a.id, at, word: a.word, glyph: a.glyph, match: a.match, becomes: a.becomes, count: a.files.length, files: a.files })),
    ways, entries,
    operations: repo.operations, depends: subject.depends,
    // The operations the method itself calls on what it depends on: its providers named for one.
    calls: repo.operations.map((/** @type {any} */ o) => o.op).filter((/** @type {string} */ op) => writings[/** @type {string} */ (roles.first)].sources[writings[/** @type {string} */ (roles.first)].root].steps.some((/** @type {any} */ st) => String(st.provider).endsWith(`.${op}`))),
    language: org.repositories.find((/** @type {any} */ r) => r.name === repo.id)?.language ?? null,
  };

  // ---------------------------------------------------------------- the measures

  // What each measure counts is the subject's (data/subject.json measures); which writing it is counted on is the writings' roles.
  const SM = subject.measures, F = /** @type {string} */ (roles.final);
  const read1 = writings[/** @type {string} */ (roles.first)], read2 = writings[/** @type {string} */ (roles.whole)], merged = writings[F];
  const effects = read2.sources[read2.root].steps.filter((/** @type {any} */ s) => SM.effects.includes(s.provider));
  const idSteps = read2.sources[read2.root].steps.filter((/** @type {any} */ s) => SM.identity.includes(s.provider)).map((/** @type {any} */ s) => s.name);
  const authorized = effects.filter((/** @type {any} */ s) => idSteps.some((n) => JSON.stringify(s.when ?? null).includes(`"${n}.ok"`)));
  const testCases = cases.cases.filter((/** @type {any} */ k) => k.from.test);
  const byTests = new Set(testCases.map((/** @type {any} */ k) => k.original.ends));
  const decisions = Object.keys(mm.throws).length + read2.sources[read2.root].steps.filter((/** @type {any} */ s) => !s.provider && !s.runs).length;
  const sitesOf = (/** @type {any} */ w, /** @type {string} */ p) => Object.values(w.sources).flatMap((/** @type {any} */ s) => s.steps).filter((/** @type {any} */ s) => s.provider === p).length;
  const modelForms = (/** @type {any} */ w) => w.forms.model ?? 0;
  const measures = {
    repositories: org.repositories.length, named: org.repositories.filter((/** @type {any} */ r) => r.name).length,
    withProfile: org.repositories.filter((/** @type {any} */ r) => readsOf(r.language ?? null)).length,
    files: repo.files.length, placed: areas.reduce((n, a) => n + a.files.length, 0),
    outcomes: parity[F].outcomes.length, byTests: parity[F].outcomes.filter((/** @type {string} */ x) => byTests.has(x)).length,
    tests: new Set(testCases.map((/** @type {any} */ k) => k.from.test)).size, testCases: testCases.length, generated: cases.cases.length - testCases.length,
    decisions, effects: effects.length, authorized: authorized.length,
    identitySites: { before: sitesOf(read2, SM.duplicated), after: sitesOf(merged, SM.duplicated) },
    loadShared: T.methods.filter((m) => m.name !== SM.shared && JSON.stringify(methodOf(text, m.name).body).includes(`"name":"${SM.shared}"`)).map((m) => m.name),
    operations: repo.operations.length,
    modelForms: { before: modelForms(read1), after: modelForms(read2) }, holes: read1.holes.length + read2.holes.length,
    ready: { held: parity[F].held, cases: parity[F].cases },
    forms: Object.fromEntries(Object.entries(read1.forms).filter(([k]) => k !== 'plain' && k !== 'model')),
    plain: read1.forms.plain ?? 0,
    structure: Object.fromEntries(Object.values(writings).map((w) => [w.id, {
      circuits: Object.keys(w.sources).length,
      most: Math.max(...Object.values(w.sources).map((/** @type {any} */ s) => s.steps.length)),
      // The most ways one piece ends: the method itself where it is whole, else the module with the most (the composition ends where they do).
      outcomes: Math.max(...Object.entries(w.sources).filter(([k]) => w.boundary === 1 || k !== w.root).map(([, s]) => /** @type {any} */ (s).outcomes.length)),
      sites: sitesOf(w, SM.duplicated),
    }])),
  };

  // ---------------------------------------------------------------- the replacement, written by the profile's templates

  const R = rules.replace, ml = code.lines[M.line - 1], head = ml.slice(0, ml.lastIndexOf('{')).trimEnd();
  const notes = /** @type {string[]} */ ([]);
  for (let i = M.line - 2; i >= 0 && code.lines[i].trim().startsWith('@'); i--) notes.unshift(code.lines[i]);
  const ret = T.methods.find((m) => m.name === M.name)?.returns ?? 'Object';
  const final = writings[F];
  const pin = { revision: final.rules, boundary: final.boundary, digest: sha(canonical(final.sources)) };
  const replacement = {
    file: kept.path, lines: [M.line - notes.length, M.end],
    before: code.lines.slice(M.line - 1 - notes.length, M.end).join('\n'),
    after: [...notes, R.member.replace('{head}', head).replace('{capability}', final.root).replace('{params}', M.params.map((p) => R.param.replaceAll('{name}', p.name)).join(R.separator)).replace('{returns}', ret)].join('\n'),
    import: R.import, pins: { path: R.pins, doc: { [final.root]: pin, modules: Object.fromEntries(Object.keys(final.sources).filter((k) => k !== final.root).map((k) => [k, sha(canonical(final.sources[k]))])) } },
    tests: [...new Set(cases.cases.filter((/** @type {any} */ k) => k.from.test).map((/** @type {any} */ k) => k.from.test))],
  };

  // What each measure counts, item by item: its popup shows these, never only words about them.
  const effectSteps = (/** @type {any} */ w) => w.sources[w.root].steps.filter((/** @type {any} */ s) => SM.effects.includes(s.provider));
  measures.evidence = {
    source: areas.map((/** @type {any} */ a) => `${a.id} ${a.files.length}`),
    behavior: parity[F].outcomes.map((/** @type {string} */ o) => `${o} ← ${cases.cases.filter((/** @type {any} */ k) => k.original.ends === o).map((/** @type {any} */ k) => k.id).join(', ')}`),
    decisions: [...Object.entries(mm.throws).map(([l, x]) => `line ${l} → ${/** @type {any} */ (x).outcome}`), ...read2.sources[read2.root].steps.filter((/** @type {any} */ s) => !s.provider && !s.runs).map((/** @type {any} */ s) => `${s.name} (value)`)],
    authority: effectSteps(read2).map((/** @type {any} */ s) => `${s.name} ${s.provider} ← when ${idSteps.filter((n) => JSON.stringify(s.when ?? null).includes(`"${n}.ok"`)).join(', ')}`),
    duplication: [...read2.sources[read2.root].steps.filter((/** @type {any} */ s) => s.provider === SM.duplicated).map((/** @type {any} */ s) => `${s.name} line ${read2.credits[read2.root][`operation:${s.name}`].lines[0]}`), `${SM.shared}() ← ${measures.loadShared.join(', ')}`],
    dependency: repo.operations.map((/** @type {any} */ o) => `${o.op} ← ${o.files.length} file${o.files.length === 1 ? '' : 's'}`),
    semantics: Object.entries(read1.credits[read1.root]).flatMap(([k, c]) => [c, ...(c.catches ?? [])].filter((x) => x?.by === 'model' && x.what === 'read').map((x) => `${k} ← line ${x.line}`)),
    retirement: [`${F} holds ${parity[F].held} of ${parity[F].cases}`, `pinned ${pin.digest.slice(0, 19)}…`],
  };

  // Code in colour, the app's language profiles (rule 6): the live page's own, TypeScript among them, adopted from the design's draft.
  const languages = mine('../agent/data/languages.json').languages;
  const shell = mine('../shell/data/navigation.json');

  // The facts a scene's words may name, each worked out above.
  const facts = {
    org: org.id, repositories: measures.repositories, named: measures.named, unnamed: measures.repositories - measures.named, repo: repo.id, commit: repo.commit,
    files: n(measures.files), ways: ways.length, operations: measures.operations, cases: cases.cases.length, testCases: measures.testCases, tests: measures.tests, generated: measures.generated,
    differ: parity[/** @type {string} */ (roles.before)].differ.length, held1: parity[/** @type {string} */ (roles.before)].held, held: parity[F].held, outcomes: measures.outcomes, byTests: measures.byTests, modules: boundaryAt(Math.max(...subject.writings.map((/** @type {any} */ w) => w.boundary))).modules.length,
    rules: Object.values(read1.forms).reduce((a, v) => a + Number(v), 0) - (read1.forms.plain ?? 0) - (read1.forms.model ?? 0), plain: read1.forms.plain ?? 0, model: read1.forms.model ?? 0,
    decisions: measures.decisions, effects: measures.effects, authorized: measures.authorized, sitesBefore: measures.identitySites.before, sitesAfter: measures.identitySites.after,
    firstDiffer: parity[/** @type {string} */ (roles.before)].differ[0] ?? '', learned: rules.revisions.find((/** @type {any} */ r) => r.learned)?.learned ?? '', steps: read1.sources[read1.root].steps.length,
  };

  // The words name the subject only through these: each {name} a word holds is filled here from the subject's data, so another subject
  // is its data, never a change to the words. Other {placeholders} are the screens' to fill as they draw.
  const names = { method: M.name, repo: repo.id, depends: subject.depends.repository, org: org.id, type: T.name, testFile: path.basename(subject.code.tests, path.extname(subject.code.tests)), duplicated: subject.measures.duplicated, shared: subject.measures.shared, shared_by: measures.loadShared.join(', '), learned: facts.learned, operationCount: repo.operations.length, sitesBefore: measures.identitySites.before, modules: facts.modules };
  const named = (/** @type {any} */ x) => typeof x === 'string' ? x.replace(/\{(\w+)\}/g, (m, k) => (k in names ? String(/** @type {any} */ (names)[k]) : m)) : Array.isArray(x) ? x.map(named) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, named(v)])) : x;
  // The text of each file the page holds, as the live page holds what it reads (the explorer's content): here the files the design kept.
  const files = [{ path: code.file, digest: code.digest, kept: kept.kept, lines: linesIn(code.lines.join('\n')) }, { path: code.test.file, digest: code.test.digest, kept: test.kept, lines: linesIn(code.test.lines.join('\n')) }];
  return { subject, roles, facts: { ...facts, ...workspace.facts }, surface: named(surface), look, uses: uses.uses, needs: needs.needs, workspace: workspace.data, org: { id: org.id, taken: org.taken, by: org.by, provider: org.provider, capability: org.capability, lanes }, repository, explorer, files, code, rules, model: mm, cases, boundary, writings, circuits, runs, parity, measures, replacement, scenes, shell, cm, languages };
}

const n = (/** @type {number} */ v) => v.toLocaleString('en-US');

/**
 * The selection the workspace transforms (data/transforms, contract transform): each function written as SEJ by the writer, by the
 * language's reader and reading profiles at the rules' revision, the model's share its own document; each provider under the kernel its
 * profile names (the frontend kernel, Node · page, standing among circuit maintenance's kernels); each source drawn as a circuit with its
 * feature spec; and every case run through the kernel, each provider answering what the page held, observed as the original's launch was
 * (what it returns, each attribute written in order, the element after) and compared with it.
 * @param {any} cm @param {any} P the project @param {any} rules @param {any} surface
 */
function transformOf(cm, P, rules, surface) {
  const [file] = dir('data/transforms');
  const T = mine(`data/transforms/${file}`);
  hold('transform', T, `data/transforms/${file}`);
  const model = mine(T.model);
  hold('model', model, T.model);
  const text = P.repository.kept.find((/** @type {any} */ k) => k.path === T.file).text;
  // The frontend kernel stands among the kernels, as the frontend kernel's own list has it.
  const fk = J.kernels;
  cm.kernels = { ...cm.kernels, kernels: [...cm.kernels.kernels, ...fk.kernels.filter((/** @type {any} */ k) => !cm.kernels.kernels.some((/** @type {any} */ x) => x.id === k.id))] };
  /** @type {Record<string, any>} */ const sources = {}, credits = {}, writ = {};
  for (const fn of T.select) {
    const x = writeMethod(text, fn, { rules, revision: T.revision, model, reader: TypeScript, profiles: T.profiles, id: kebab(fn) });
    sources[x.source.id] = x.source; credits[x.source.id] = x.credits; writ[x.source.id] = { fn, forms: x.forms, holes: x.holes, lines: x.lines, span: x.span };
  }
  // Each binding that sends a step elsewhere: the step calls a capability on that kernel with what its expression reads, and the
  // capability's own source is that expression, run there.
  const first = T.bindings[0].id;
  /** @type {Record<string, any>} */ const bound = {};
  for (const b of T.bindings.filter((/** @type {any} */ x) => x.step)) for (const [id, src] of Object.entries({ ...sources })) {
    const st = src.steps.find((/** @type {any} */ x) => x.name === b.step);
    if (!st) continue;
    const reads = [...new Set(JSON.stringify(st.expression).match(/"path":"[^"]+"/g)?.map((x) => x.slice(8, -1).split('.')[0]) ?? [])];
    const key = `${id}-on-${b.id}`;
    sources[key] = { ...src, id: key, steps: src.steps.map((/** @type {any} */ x) => (x === st ? { name: st.name, provider: b.provider, expression: { op: 'object', fields: Object.fromEntries(reads.map((r) => [r, { op: 'path', path: r }])) }, ...(st.when ? { when: st.when } : {}) } : x)) };
    credits[key] = { ...credits[id], [`operation:${st.name}`]: { ...credits[id][`operation:${st.name}`], bound: b.id, answer: { type: 'string' } } };
    writ[key] = { ...writ[id], binding: b.id };
    bound[b.provider] = { binding: b, source: { id: b.provider, revision: T.revision, intent: st.name, given: reads.map((r) => ({ name: r, type: 'object', schema: {} })), steps: [{ name: st.name, expression: st.expression }], outcomes: [{ id: 'ANSWERED', classification: 'success', when: { op: 'literal', value: true } }] } };
  }
  const w = { sources, credits }, provs = providersOf(w);
  /** @type {Record<string, any>} */ const profiles = {};
  for (const [id, src] of Object.entries(sources)) {
    src.providers = [...new Set(src.steps.filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => s.provider))].map((p) => provs.get(p));
    hold(SEJ, src, `transform ${id}`);
    for (const st of src.steps.filter((/** @type {any} */ s) => s.provider)) {
      const c = credits[id][`operation:${st.name}`], B = bound[st.provider]?.binding;
      if (B) { profiles[st.provider] = { kernel: B.kernel, runtime: cm.kernels.kernels.find((/** @type {any} */ k) => k.id === B.kernel)?.runtime ?? B.kernel, entry: B.runs, says: `${B.via}: ${st.name}` }; continue; }
      const r = rules.calls.find((/** @type {any} */ x) => x.id === c.rule), kernel = r.kernel ?? T.kernels[r.profile] ?? T.kernel;
      profiles[st.provider] = { kernel, runtime: cm.kernels.kernels.find((/** @type {any} */ k) => k.id === kernel)?.runtime ?? kernel, entry: { module: r.runs.module, export: fill(r.runs.export, { method: st.provider.split('.').pop() }) }, says: r.says };
    }
  }
  cm.kernels = { ...cm.kernels, profiles: { ...cm.kernels.profiles, ...profiles } };
  // Each source as the engine draws it: every step named as the model names its line (a value kept on a call's line, by line:name).
  /** @type {Record<string, any>} */ const circuits = {};
  for (const [id, src] of Object.entries(sources)) {
    const mm = model.methods[writ[id].fn];
    const nameOf = (/** @type {string} */ step) => { const c = credits[id][`operation:${step}`] ?? {}; return (c.value ? mm.names[`${c.lines?.[0]}:${c.value}`] : null) ?? mm.names[String(c.lines?.[0])] ?? step; };
    const feature = {
      id, title: mm.purpose, status: 'proposed-for-review', story: mm.story, purpose: mm.purpose,
      input: { contract: `${id}-request.v1`, fields: src.given.map((/** @type {any} */ g) => ({ name: g.name, type: g.type })) },
      event: { id: `${id}-requested`, responsibility: mm.purpose },
      outcomes: src.outcomes.map((/** @type {any} */ x) => ({ id: x.id, classification: x.classification, says: mm.returns.outcomes[x.id]?.says ?? x.id })),
      providers: src.steps.filter((/** @type {any} */ s) => s.provider).map((/** @type {any} */ s) => ({ id: s.provider, step: s.name, says: nameOf(s.name) })),
      scenarios: [], levels: [],
    };
    hold(SPEC, feature, `transform ${id} feature`);
    circuits[id] = { doc: circuitDocOfSej({ ...src, feature }, { derives: cm.sej.derives, namespace: 'sidefx:foundry' }), feature, names: Object.fromEntries(src.steps.map((/** @type {any} */ s) => [s.name, nameOf(s.name)])), source: src };
  }
  // Every case through the kernel, each provider answering what the page held when the original ran, beside what the original did.
  const C = P.consumer, O = T.observe;
  /** @type {Record<string, any>} */ const runs = {};
  for (const k of T.cases) {
    const binding = k.binding ?? first, id = binding === first ? kebab(k.function) : `${kebab(k.function)}-on-${binding}`, src = sources[id], L = P.launches.find((/** @type {any} */ l) => l.id === k.launch);
    if (!L) throw new Error(`case ${k.id}: no launch ${k.launch}`);
    /** @type {Record<string, any>} */ const answers = {};
    for (const st of src.steps.filter((/** @type {any} */ s) => s.provider)) { const line = String(credits[id][`operation:${st.name}`].lines[0]); if (line in k.answers) answers[st.name] = k.answers[line]; }
    const run = fixtureRunOf(src, { label: k.id, given: L.args, answers, expect: null }, { world: sources, kernels: cm.kernels, kernel: T.kernel });
    // A call no fixture answers leaves the run unverified: never a pass, and only a fixture planted to drop the answer may.
    if (run.caught) {
      if (!k.planted) throw new Error(`transform case ${k.id} was caught at ${run.caught.step} (${run.caught.side}): ${JSON.stringify(run.caught.errors).slice(0, 200)}`);
      runs[k.id] = { function: k.function, source: id, binding, launch: k.launch, given: L.args, planted: !!k.planted, says: k.says ?? null, lit: litOf(w, id, run), unverified: { step: run.caught.step, side: run.caught.side }, observed: null, original: { result: L.observed.result, changes: L.observed.changes, attributes: L.observed.attributes }, differences: [] };
      continue;
    }
    // A bound capability's answer is what its own expression computes for the request it was sent, unless the fixture plants it otherwise.
    for (const st of run.steps.filter((/** @type {any} */ x) => x.kind === 'call' && !x.skipped && bound[x.provider])) {
      const want = evaluate(bound[st.provider].source.steps[0].expression, { input: st.calls[0].request, ...st.calls[0].request }), got = st.calls[0].answer;
      if (!k.planted && JSON.stringify(want) !== JSON.stringify(got)) throw new Error(`transform case ${k.id}: ${st.provider} answered ${JSON.stringify(got)}, and its expression gives ${JSON.stringify(want)}`);
    }
    const writes = run.steps.filter((/** @type {any} */ s) => s.kind === 'call' && !s.skipped && s.provider === O.writes).map((/** @type {any} */ s) => s.calls[0].request);
    const attrs = new Map(C.page.element.attributes);
    for (const x of writes) attrs.set(x[O.name], String(x[O.value]));
    const observed = { result: O.result[run.outcome], changes: writes.map((/** @type {any} */ x) => x[O.name]), attributes: [...attrs] };
    const original = { result: L.observed.result, changes: L.observed.changes, attributes: L.observed.attributes };
    const differences = /** @type {const} */ (['result', 'changes', 'attributes']).filter((m) => JSON.stringify(observed[m]) !== JSON.stringify(original[m])).map((m) => ({ member: m, original: original[m], circuit: observed[m] }));
    const calls = run.steps.filter((/** @type {any} */ x) => x.kind === 'call' && !x.skipped && bound[x.provider]).map((/** @type {any} */ x) => ({ provider: x.provider, request: x.calls[0].request, answer: x.calls[0].answer }));
    runs[k.id] = { function: k.function, source: id, binding, launch: k.launch, given: L.args, planted: !!k.planted, says: k.says ?? null, lit: litOf(w, id, run), observed, original, differences, calls };
  }
  return { doc: T, model, sources, credits, writ, circuits, runs, fixtures: T.cases.map((/** @type {any} */ k) => k.id), bound: Object.fromEntries(Object.entries(bound).map(([k, v]) => [k, v.source])), lines: text.split('\n') };
}

/**
 * The workspace, held whole: its document to circuit maintenance's workspace contract, its project to the contract's project with every
 * kept file read and its digest checked (each a text the editor opens and its lines the explorer's record shows), what each build emitted
 * that is kept, read the same way, and the working copy's explorer to the explorer contract. The facts a scene's words may name are worked
 * out here, from the project, never typed.
 */
function workspaceOf() {
  const WS = 'workspace';
  const doc = mine('data/workspace.json'), explorer = mine('data/explorer-work.json');
  hold(WS, doc, 'data/workspace.json');
  hold('explorer', explorer, 'data/explorer-work.json');
  const [projectFile] = dir('data/projects');
  const project = mine(`data/projects/${projectFile}`);
  hold(`${WS}#/$defs/project`, project, `data/projects/${projectFile}`);
  const text = (/** @type {string} */ kept, /** @type {string} */ digest) => { const b = bytesOf(kept); if (sha(b) !== digest) throw new Error(`${kept} is not the file taken (${digest})`); return b.toString('utf8'); };
  for (const k of project.repository.kept) { k.text = text(k.kept, k.digest); k.lines = k.text.split('\n'); }
  /** @type {Record<string, string>} */ const emitted = {};
  for (const r of project.runs) for (const e of r.emitted) if (e.kept) emitted[e.kept] = text(e.kept, e.digest);
  // A run recorded on an edited source names each file as it was saved, kept by digest: the engine plays it when the working copy holds that text.
  for (const r of project.runs) for (const o of r.on ?? []) o.text = text(o.kept, o.digest);
  const build = project.runs.filter((/** @type {any} */ r) => project.tasks.find((/** @type {any} */ t) => t.id === r.task)?.kind === doc.tasks.artifact.task);
  const failed = build.find((/** @type {any} */ r) => r.exit !== doc.tasks.artifact.exit), held = build.find((/** @type {any} */ r) => r.exit === doc.tasks.artifact.exit);
  const tests = project.runs.find((/** @type {any} */ r) => r.tests)?.tests ?? [];
  const env = project.environment[0];
  const facts = {
    wsRepo: project.repository.id, wsFiles: project.repository.files.length, wsCommit: project.repository.commit.slice(0, doc.look.commit), wsRef: project.repository.ref,
    wsFailedExit: failed?.exit ?? '', wsError: failed?.diagnostics[0]?.code ?? '', wsEmitted: failed?.emitted.length ?? 0, wsTests: tests.length, wsPassed: tests.filter((/** @type {any} */ t) => t.passed).length,
    wsHeldExit: held?.exit ?? '', wsNamed: env?.named.as ?? '', wsNamedFile: env?.named.file ?? '', wsNamedLine: env?.named.line ?? '', wsEnvPath: env?.path ?? '',
  };
  return { data: { doc, explorer, project, emitted }, facts };
}
/** @param {string} s @param {Record<string, any>} v */
function fill(s, v) { return String(s).replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? '')); }
