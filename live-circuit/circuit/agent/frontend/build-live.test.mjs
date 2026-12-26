// Build from what the engineer writes (build-software.v1), and Edit on what was built (edit-circuit-in-language.v1), on any project:
//   - Every edit after the scaffold is derived by rule: the binder binds each provider by the port its capability declares, the editor
//     completes each open request field from the bound ports' contracts, the engineer writes each outcome's condition and one fixture per
//     outcome, and the run takes the engineer's own input. On the replay, beat by beat, what the rules derive from what the engineer typed is
//     what the design's stored edits produced (kept evidence, data/build/*.json): the same SEJ, the same files and the same digests.
//   - A live project's own data (project-experience.js, with the served experience contract and a Build scene start) builds from an empty
//     project to BUILT and runs, drawing at every step without throwing; and Edit opens on the circuit it built and applies a change.
//   - A Build project's state rebuilds from its kept files (manifest, feature, SEJ, bindings, fixtures): reopened, it stands where it was.
//   - A Build project is a build-project document (resolution-build-project.schema.json): it names its feature and each stage's edits by the
//     files the project keeps them in (surface.json paths), its stages' edits are what the engineer wrote, in the order written, and they make
//     its SEJ, each change accepted after read back from its SEJ file; read back from it and the files it keeps, it stands where it was; kept
//     beside Build's words (projectData), it builds the same
//     project; a provider named under several kernels is resolved by the first; each port's implementation and the database it reaches are
//     kept once the binder has bound them, the repaired one as written until the engineer repairs it.
// node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/build-live.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { canonical } from '../../sej/js/declaration.js';
import { applySejEdits } from '../../sej/js/from-sej.js';
import { projectAt } from '../../sej/js/expression.js';
import { initial, beatsOf, begin, act } from '../js/resolution-view.js';
import { ideScreen, ideDock } from '../js/ide.js';
import { worldOf, workOf, buildFiles, buildData, buildPress, buildType, buildResult, completionsOf, runOf, reopenBuild, buildProject, reopenProject, projectData, buildKernels, buildManifest, buildKeptFiles, buildFeaturePath, generationOf } from '../js/build.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { langStart, langPress, langType, langDocs } from '../js/language.js';
import { projectExperience, buildChanges } from '../js/project-experience.js';
import { W as A } from '../js/data.js';
import { specificationOf } from '../js/syntax.js';
import { bundle, keptBuild } from './resolution-design.mjs';

const D = bundle(), K = keptBuild();
const scene = /** @type {string} */ (Object.keys(D.scenes).find((id) => D.scenes[id].start?.build));

// ------------------------------------------------------------------ the design's stored edits, applied as the design applied them

/** The group a stored edit writes: the step or outcome its pointer names, the outcome a fixture reaches, the provider a port binds. @param {any} e */
const groupOf = (e) => (e.change ? e.change.split('/')[2] : e.example ? e.example.expect?.outcome ?? e.example.label : e.provider?.id ?? '');
const changedField = (/** @type {any} */ e) => (e.change?.split('/')[4] === 'fields' ? e.change.split('/')[5] : null);
const unwritten = (/** @type {any} */ v) => !!v && v.op === 'literal' && v.value === null;
const editKey = (/** @type {any} */ st, /** @type {any} */ e) => `${st.id}:${e.change ?? groupOf(e)}`;
/** @param {any} src @param {any} e */
function fits(src, e) {
  if (!src) return false;
  if (e.provider) return src.steps.some((/** @type {any} */ x) => x.provider === e.provider.id);
  if (e.example) return src.outcomes.some((/** @type {any} */ o) => o.id === e.example.expect?.outcome);
  const [, part, id] = String(e.change).split('/');
  return part === 'steps' ? src.steps.some((/** @type {any} */ x) => x.name === id) : part === 'outcomes' ? src.outcomes.some((/** @type {any} */ o) => o.id === id) : true;
}
/** @param {any} R @param {any} st @param {any} e */
const wrote = (R, st, e) => R.done.includes(st.id) || R.done.includes(editKey(st, e));
/** The world the stored edits written so far make over the scaffold, in the data's order, each typed one with what was typed, and the edits themselves. @param {any} R @param {any} spec */
function stored(R, spec) {
  let x = spec ? applySejEdits({}, [{ source: spec.id, feature: spec }]) : {};
  const edits = /** @type {any[]} */ ([]), stages = /** @type {Record<string, any[]>} */ ({});
  for (const st of K.stages) {
    const es = st.edits.filter((/** @type {any} */ e) => wrote(R, st, e) && fits(x[e.source], e)).map((/** @type {any} */ e) => {
      const v = R.typed[`${st.id}:${groupOf(e)}`];
      return v === undefined ? e : e.change ? { ...e, to: v } : e.example ? { ...e, example: v } : e;
    });
    if (es.length) { x = applySejEdits(x, es); edits.push(...es); stages[st.id] = es; }
  }
  return { world: x, edits, stages };
}
/** The stored edits a completion would write for a group: open fields, or required fields a contract caught. @param {any} R @param {any} src @param {any} st @param {string} group @param {boolean} required */
function pendingStored(R, src, st, group, required) {
  const step = src?.steps.find((/** @type {any} */ x) => x.name === group);
  if (!step || st.how !== 'complete') return [];
  const fields = step.expression?.fields ?? {}, covered = new Set(completionsOf(src, group).map((c) => c.field));
  return st.edits.filter((/** @type {any} */ e) => groupOf(e) === group && !wrote(R, st, e) && covered.has(changedField(e)) && (required ? !(changedField(e) in fields) : unwritten(fields[changedField(e)])));
}
/** What a press writes of the stored edits, as the design's Build wrote them. @param {any} R @param {any} s the state before the press @param {any} a */
function track(R, s, a) {
  const t = a.click;
  if (typeof t !== 'string' || !t.startsWith('build:')) return R;
  const [, cmd, ...rest] = t.split(':'), spec = s.build.spec, src = () => spec && stored(R, spec).world[spec.id];
  const stage = (/** @type {string} */ id) => K.stages.find((/** @type {any} */ x) => x.id === id);
  if (cmd === 'stage') return stage(rest[0])?.how === 'press' && !R.done.includes(rest[0]) ? { ...R, done: [...R.done, rest[0]] } : R;
  if (cmd === 'edit') {
    const [id, ...g] = rest, group = g.join(':'), st = stage(id);
    return { ...R, writing: { st, group, fix: !!s.build.debug && pendingStored(R, src(), st, group, true).length > 0 } };
  }
  if (cmd === 'condition' || cmd === 'cancel') return { ...R, writing: null };
  // The fixture generator's press: the stage it writes is written whole once the engineer names each fixture and keeps them.
  if (cmd === 'generate') { const st = K.stages.find((/** @type {any} */ x) => x.how === 'generate'); return st && !R.done.includes(st.id) ? { ...R, writing: { generate: st } } : R; }
  if (cmd === 'keep' && R.writing?.generate) return { ...R, writing: null, done: [...R.done, R.writing.generate.id] };
  if (cmd === 'keep' && R.writing) {
    const { st, group, fix } = R.writing;
    if (st.how === 'complete') return { ...R, writing: null, done: [...R.done, ...pendingStored(R, src(), st, group, fix).map((/** @type {any} */ e) => editKey(st, e))] };
    const keys = st.edits.filter((/** @type {any} */ e) => groupOf(e) === group).map((/** @type {any} */ e) => editKey(st, e));
    return { ...R, writing: null, done: [...R.done, ...keys], typed: { ...R.typed, [`${st.id}:${group}`]: JSON.parse(s.build.writing.text) } };
  }
  return R;
}
/** A stage's edits as a build-project document names them: the file the project keeps them in, read, or held in place. @param {any} st @param {Record<string, string>} files */
const editsOf = (st, files) => (typeof st.edits === 'string' ? JSON.parse(files[st.edits]) : st.edits);
/**
 * The SEJ a build-project document's edits make: its feature, read from the file it names and compiled by the shared engine's compiler, as
 * its scaffold, then each stage's edits in order. Each change accepted after is the circuit's own, kept in its SEJ file. @param {any} doc
 * @param {Record<string, string>} files the files the project keeps, each its text by its path
 */
function madeBy(doc, files) {
  const f = doc.features[0];
  if (!f) return {};
  const spec = featureOfGherkin(files[f]).spec;
  let x = applySejEdits({}, [{ source: spec.id, feature: spec }]);
  for (const st of doc.stages) { const es = editsOf(st, files); if (es.length) x = applySejEdits(x, es); }
  return x;
}
/** Whether a feature's text compiles, by the shared engine's compiler, to the spec the project holds. @param {string} text @param {any} spec */
const featureOfGherkinHolds = (text, spec) => { try { return canonical(featureOfGherkin(text).spec) === canonical(spec); } catch { return false; } };
/** The SEJ a project's stages make, without the changes accepted after them. @param {any} D @param {any} b */
const staged = (D, b) => worldOf(D, { ...workOf(b), extra: [] });
/** Every file by its path and digest. @param {Record<string, any>} files */
const digests = (files) => Object.fromEntries(Object.values(files).map((f) => [f.path, f.digest]));

test('on the replay, every beat\'s rules derive what the design\'s stored edits produced: the same SEJ, files and digests', () => {
  assert.ok(scene, 'a scene builds a new project');
  assert.ok(!('stages' in D.build && D.build.stages.some((/** @type {any} */ st) => 'edits' in st)), 'Build is handed no stage\'s stored edits');
  let s = initial(D, scene), R = { done: /** @type {string[]} */ ([]), typed: /** @type {Record<string, any>} */ ({}), writing: /** @type {any} */ (null) };
  /** @type {string[]} */ const failed = [];
  let compared = 0, refused = 0;
  // What the page keeps of the project after each press (buildChanges), and the state it was last kept at: a refused feature keeps nothing.
  /** @type {any} */ let kept = null, last = s;
  for (const [k, b] of beatsOf(D.scenes[scene]).entries()) {
    s = begin(D, s, k);
    for (const a of b.do) { R = track(R, s, a); s = act(D, s, a); }
    if (!s.build?.created) continue;
    const ref = stored(R, s.build.spec), mine = worldOf(D, workOf(s.build));
    if (canonical(mine) !== canonical(ref.world)) failed.push(`${b.id}: the SEJ the rules derive is not the SEJ the stored edits make`);
    // The files of the stored world, as Build keeps any world: the edits handed to it as what was written.
    const as = (/** @type {any} */ x) => ({ ...s, build: { ...s.build, ...x } }), theirs = as({ done: [], typed: {}, extra: ref.edits });
    for (const [label, m, t] of /** @type {[string, any, any][]} */ ([['kept', s, theirs], ['unassembled', as({ assembled: false }), { ...theirs, build: { ...theirs.build, assembled: false } }]])) {
      if (canonical(digests(buildFiles(D, m))) !== canonical(digests(buildFiles(D, t)))) failed.push(`${b.id}: the ${label} files differ from the stored edits' (${JSON.stringify(digests(buildFiles(D, m)))} against ${JSON.stringify(digests(buildFiles(D, t)))})`);
    }
    // What the editor counts: each completion accepted and each condition or fixture written, as the stored edits counted them.
    const d = /** @type {any} */ (buildData(D, s)), src = ref.world[s.build.spec?.id];
    const count = (/** @type {string} */ how) => K.stages.filter((/** @type {any} */ st) => st.how === how).reduce((n, /** @type {any} */ st) => n + st.edits.filter((/** @type {any} */ e) => wrote(R, st, e) && fits(src, e)).length, 0);
    if (d.completed !== count('complete') || d.typedSej !== count('type')) failed.push(`${b.id}: ${d.completed} completions and ${d.typedSej} typed, not ${count('complete')} and ${count('type')}`);
    // The built software runs on the project's own input: the input and the answers its providers recorded there, as the design's run took them.
    if (d.run) {
      const want = runOf(D, src, { label: D.build.words.run, given: K.run.given, answers: K.run.answers });
      if (d.run.outcome !== want.outcome || canonical(s.build.executed?.given) !== canonical(K.run.given)) failed.push(`${b.id}: the software ran to ${d.run.outcome} on ${JSON.stringify(s.build.executed)}, not ${want.outcome} on the design's input`);
    }
    // The project as a document: each stage's edits are the stored edits of that stage (the design's notes on them aside, which apply
    // nothing), and read back it stands where it was.
    const doc = buildProject(D, s), files = buildKeptFiles(D, s), bag = (/** @type {any[]} */ es) => es.map(({ note, ...e }) => canonical(e)).sort();
    for (const st of doc.stages) if (canonical(bag(editsOf(st, files))) !== canonical(bag(ref.stages[st.id] ?? []))) failed.push(`${b.id}: the document's ${st.id} edits are not the stored edits of that stage`);
    // Over the feature as it last compiled, its edits make its SEJ: the one the page keeps, which is the one it holds while the feature compiles.
    const changes = buildChanges(D, s, kept), still = s.build.feature != null && !featureOfGherkinHolds(s.build.feature, s.build.spec);
    if (!still) last = s; else { refused++; if (Object.keys(changes.changed).length) failed.push(`${b.id}: a refused feature kept ${Object.keys(changes.changed).join(', ')}`); }
    kept = changes.kept;
    const keptDoc = JSON.parse(kept.files[D.surface.workspace.paths.project]);
    if (canonical(madeBy(keptDoc, kept.files)) !== canonical(staged(D, s.build))) failed.push(`${b.id}: the document's edits don't make its SEJ`);
    // Read back from what the page keeps, it stands where it was last kept.
    const back = { ...s, build: reopenProject(D, keptDoc, last.build.assembled, kept.files) };
    if (canonical(digests(buildFiles(D, back))) !== canonical(digests(buildFiles(D, last))) || canonical(buildProject(D, back)) !== canonical(buildProject(D, last)) || buildResult(D, back).status !== buildResult(D, last).status) failed.push(`${b.id}: read back from what the page keeps, the project is not where it was`);
    compared++;
  }
  assert.deepEqual(failed, []);
  assert.ok(compared >= beatsOf(D.scenes[scene]).length - 1, `${compared} beats compared`);
  assert.ok(refused > 0, 'the replay refuses a feature, and keeps the project as it last compiled meanwhile');
  assert.ok(s.build.assembled && buildResult(D, s).status === D.build.outcomes.built, 'the replay ends BUILT');
});

// ------------------------------------------------------------------ a live project

/** The scene whose feature takes a request of the given contract. @param {any} X @param {string} contract */
const sceneTaking = (X, contract) => X.features.find((/** @type {any} */ f) => f.feature.input.contract === contract)?.scene;
/** A live project's own data, as the page puts it together: what it serves, the experience contract and a Build scene start. */
function liveData() {
  const X = /** @type {any} */ (projectExperience({ id: 'p-live', name: 'Live', glyph: A.resolutionGlyphs.build, entry: null, code: {}, from: null }));
  const experience = X.experience ?? A.resolutionExperience, id = sceneTaking(experience, X.build.contracts.request);
  const scenes = Object.values(X.scenes).some((/** @type {any} */ sc) => sc.start?.build) ? X.scenes : { ...X.scenes, [id]: { id, start: { build: true, dock: true }, chapters: [] } };
  // The ports the catalogue declares for the capabilities the feature below calls, as it would serve them to the binder.
  return { X: { ...X, experience, scenes, ports: X.ports ?? PORTS }, id };
}
/** What an engineer types: a feature of their own, never the design's. */
const FEATURE = `@capability:greet-person
Feature: Greet a person by name
  As an engineer
  I want a greeting for a person I name
  So that they feel welcome.

  Background:
    Given the input greet-request.v1
      | field | type   | what it is         | schema                          |
      | name  | string | The person's name. | {"type":"string","minLength":1} |
    When Greet the person by name.
    Then it ends at one of its outcomes in greet-result.v1
      | outcome | classification | what it means          | decided by |
      | GREETED | success        | The person is greeted. |            |
      | UNKNOWN | failure        | Nobody has that name.  |            |
    And it calls its providers
      | step  | provider       | kind       | takes  | spec           | what it is asked for       |
      | find  | find-person    | capability | name   | find-person    | Find the person by name.   |
      | greet | write-greeting | model      | person | write-greeting | Write a greeting for them. |

  @scenario:greet @providers:find-person,write-greeting
  Scenario: Greet a person by name
    Given a person has that name
    When the engineer asks for a greeting
    Then it answers GREETED
`;
const digest = { type: 'string', pattern: '^sha256:[0-9a-f]{64}$' };
const PORTS = [
  { id: 'find-person', request: { type: 'object', additionalProperties: false, required: ['name'], properties: { name: { type: 'string', minLength: 1 } } },
    answer: { type: 'object', additionalProperties: false, required: ['person', 'found'], properties: { person: { type: 'object', additionalProperties: false, required: ['digest'], properties: { digest } }, found: { type: 'integer', minimum: 0 } } } },
  { id: 'write-greeting', request: { type: 'object', additionalProperties: false, required: ['contractId', 'person'], properties: { contractId: { const: 'greeting-request.v1' }, person: digest } },
    answer: { type: 'object', additionalProperties: false, required: ['greeting'], properties: { greeting: { type: 'string' } } } },
];
const someone = `sha256:${'a'.repeat(64)}`;
/**
 * Test data: what the greeter's providers answered on its own input, as a recorded run gives them. The page records no project's own run yet
 * (undone work: the generate-fixtures capability's real run), so the fixture generator is handed these, as the design's example is handed its.
 */
const RECORDED = { given: { name: 'Ada' }, answers: { find: { person: { digest: someone }, found: 1 }, greet: { greeting: 'Hello, Ada.' } } };
/** The name the engineer gives the fixture the generator keeps for each outcome. */
const NAMES = /** @type {Record<string, string>} */ ({ GREETED: 'Ada', UNKNOWN: 'Nobody' });
const found = (/** @type {string} */ op) => ({ op, left: { op: 'path', path: 'find.found' }, right: { op: 'literal', value: 0 } });
const CONDITIONS = /** @type {Record<string, any>} */ ({ GREETED: found('greater-than'), UNKNOWN: found('equals') });

/** The screen at a state, drawn as the page draws it: it never throws. @param {any} X @param {any} s @param {string} at */
function drawn(X, s, at) {
  let html = '';
  assert.doesNotThrow(() => { html = ideScreen({ resolution: X }, { resolution: s }) + (s.dock ? ideDock({ resolution: X }, { resolution: s }) : ''); }, `${at}: drawing throws`);
  assert.ok(html.length > 0, `${at}: nothing drawn`);
  return html;
}
/** A press of Build's, the screen drawn after it. @param {any} X @param {any} s @param {string} id */
const press = (X, s, id) => { const y = buildPress(X, s, id); drawn(X, y, id); return y; };
/** The offer of a kind the circuit makes for a group, as the screen presses it. @param {any} html @param {string} kind @param {string} group */
const offered = (html, kind, group) => [...html.matchAll(/data-t="build:edit:([a-z-]+):([^"]+)"/g)].find((m) => m[2] === group && (kind === '' || m[1] === kind))?.[1] ?? null;

/** A live project built from empty to BUILT and run, as a person builds it, each step drawn. */
function built() {
  const L = liveData(), id = L.id, X = { ...L.X, build: { ...L.X.build, run: RECORDED } }, W = X.build.words;
  let s = initial(X, id);
  drawn(X, s, 'start');
  assert.ok(s.build && !s.build.created, 'Build opens on a new project');
  s = buildType(X, s, 'input:build-name', 'greeter');
  s = press(X, s, `interface:${X.build.interfaces[0].id}`);
  s = press(X, s, 'create');
  assert.ok(s.build.created && Object.keys(buildFiles(X, s)).length === 1, 'an empty project holds only its manifest');
  s = press(X, s, 'feature');
  s = buildType(X, s, 'input:build-feature', FEATURE);
  drawn(X, s, 'feature typed');
  assert.ok(s.build.spec && !buildData(X, s)?.refused, 'the feature compiles');
  assert.equal(s.ide.file, `${X.surface.workspace.paths.features}/${s.build.spec.id}${X.languages[specificationOf(X.languages)].extensions[0]}`, 'the feature file is named by the capability it declares');
  const stages = X.build.stages, bind = stages.find((/** @type {any} */ st) => st.how === 'press');
  s = press(X, s, `stage:${bind.id}`);
  let d = /** @type {any} */ (buildData(X, s));
  assert.equal(d.ports, PORTS.length, 'the binder binds each provider by the port its capability declares');
  // Complete each open field from the bound ports' contracts.
  const circuit = () => /** @type {any} */ (Object.values(worldOf(X, workOf(s.build)))[0]);
  let html = drawn(X, s, 'bound');
  for (const st of circuit().steps) {
    const k = offered(html, '', st.name);
    if (!k) continue;
    s = press(X, s, `edit:${k}:${st.name}`); s = press(X, s, 'keep'); html = drawn(X, s, `completed ${st.name}`);
  }
  assert.deepEqual(circuit().steps.find((/** @type {any} */ x) => x.name === 'greet').expression.fields.person, { op: 'path', path: 'find.person.digest' }, 'the request is completed from the earlier answer, by digest');
  // Write each outcome's condition, then cover.
  for (const o of circuit().outcomes) {
    const k = offered(html, '', o.id);
    assert.ok(k, `${o.id}'s condition is offered`);
    s = press(X, s, `edit:${k}:${o.id}`); s = buildType(X, s, 'input:build-sej', JSON.stringify(CONDITIONS[o.id])); s = press(X, s, 'keep'); html = drawn(X, s, `condition ${o.id}`);
  }
  s = press(X, s, 'cover');
  d = buildData(X, s);
  assert.ok(d.coverage?.covered, `every input reaches an outcome: ${JSON.stringify(d.coverage)}`);
  // The fixture generator tries each condition's boundaries on the recorded answers and keeps a fixture for each path, mocking only provider
  // answers; the engineer names each.
  html = drawn(X, s, 'covered');
  assert.ok(html.includes('data-t="build:generate"'), 'the fixture generator is offered once every condition is written');
  s = press(X, s, 'generate');
  const gen = generationOf(X, circuit());
  assert.deepEqual(gen.fixtures.map((/** @type {any} */ f) => f.expect.outcome).sort(), circuit().outcomes.map((/** @type {any} */ o) => o.id).sort(), 'a fixture for every path to an outcome');
  gen.fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => { s = buildType(X, s, `input:build-fixture:${i}`, NAMES[f.expect.outcome]); });
  s = press(X, s, 'keep'); html = drawn(X, s, 'fixtures named');
  assert.deepEqual(circuit().examples.map((/** @type {any} */ f) => f.label).sort(), Object.values(NAMES).sort(), 'each fixture kept by the name the engineer gave it');
  s = press(X, s, 'run-fixtures');
  d = buildData(X, s);
  assert.ok(d.total === 2 && d.held === 0 && d.caught === 2, `the greeting's port catches each request without its contract id: ${JSON.stringify(d.results)}`);
  s = press(X, s, 'debug:Ada');
  d = buildData(X, s);
  assert.ok(d.debug?.step === 'greet' && d.debug.side === 'request', 'debugging pauses where the contract caught it');
  const fix = [...drawn(X, s, 'paused').matchAll(/data-t="build:edit:([a-z-]+):greet"/g)][0]?.[1];
  assert.ok(fix, 'the editor offers the repair');
  s = press(X, s, `edit:${fix}:greet`); s = press(X, s, 'keep');
  d = buildData(X, s);
  assert.ok(d.held === 2, `every fixture runs again to its outcome: ${JSON.stringify(d.results)}`);
  s = press(X, s, 'assemble');
  assert.equal(buildResult(X, s).status, X.build.outcomes.built, 'the project is BUILT');
  s = press(X, s, 'run');
  d = buildData(X, s);
  assert.equal(d.run, null, 'opening Run must not pass a recorded answer off as live');
  assert.ok(s.build.preview?.page.request && !s.build.preview.problem && !s.build.preview.pending);
  assert.deepEqual(s.build.preview.calls, []);
  assert.ok(!s.build.preview.text.includes(RECORDED.answers.greet.greeting));
  const replay = runOf(X, circuit(), { label: 'Recorded greeting', ...RECORDED });
  assert.ok(replay.holds && replay.outcome === 'GREETED', 'the assembled circuit still replays the recorded greeting');
  assert.ok(!Object.values(buildFiles(X, s)).some((f) => /transformation|tiny-svg/.test(f.text)), 'nothing of the design\'s example is in the project');
  void W;
  return { X, s };
}

test('a live project builds from empty to BUILT and runs, drawn at every step', () => { built(); });

test('Edit opens on the live circuit Build built and applies a change only once every fixture holds and both evaluations agree', () => {
  const { X, s: b } = built();
  let s = { ...b, lang: langStart() };
  const id = Object.keys(X.language.profiles)[0], src = /** @type {any} */ (Object.values(worldOf(X, workOf(s.build)))[0]), at = '/outcomes/GREETED/when';
  s = langPress(X, s, `open:${id}`); drawn(X, s, 'open');
  s = langPress(X, s, `at:${at}`);
  s = langPress(X, s, 'edit'); drawn(X, s, 'edit');
  assert.ok(s.lang.draft?.pointer === at, 'a draft of the condition opens');
  const changed = { op: 'if', when: { op: 'equals', left: { op: 'path', path: 'find.found' }, right: { op: 'literal', value: 0 } }, then: { op: 'literal', value: false }, else: { op: 'literal', value: true } };
  const text = projectAt({ ...src, outcomes: src.outcomes.map((/** @type {any} */ o) => (o.id === 'GREETED' ? { ...o, when: changed } : o)) }, X.language.profiles[id], at);
  s = langType(X, s, text); drawn(X, s, 'typed');
  s = langPress(X, s, 'run'); s = langPress(X, s, 'compare'); s = langPress(X, s, 'accept');
  drawn(X, s, 'accepted');
  const r = s.lang.result;
  assert.ok(r?.status === X.language.outcomes.applied && r.revision !== r.was, `the edit is applied on a new revision: ${JSON.stringify(r && { status: r.status, refused: r.refused })}`);
  assert.equal(canonical(/** @type {any} */ (Object.values(worldOf(X, workOf(s.build)))[0]).outcomes.find((/** @type {any} */ o) => o.id === 'GREETED').when), canonical(changed), 'the circuit holds the change');
  for (const x of Object.values(langDocs(X, s) ?? {})) if (x?.contractId) assert.ok(x.contractId, 'each document names its contract');
});

// ------------------------------------------------------------------ reopened from its kept files

/** A project's kept files, each its text by its path. @param {any} X @param {any} s */
const keptFiles = (X, s) => Object.fromEntries(Object.values(buildFiles(X, s)).map((f) => [f.path, f.text]));
/** A state reopened from its kept files stands where it was: the same files by digest, the same SEJ, the same outcome. @param {any} X @param {any} s @param {string} at */
function reopens(X, s, at) {
  const b = reopenBuild(X, keptFiles(X, s), s.build.project), y = { ...s, build: b };
  assert.deepEqual(digests(buildFiles(X, y)), digests(buildFiles(X, s)), `${at}: the reopened project keeps other files`);
  assert.equal(canonical(worldOf(X, workOf(b))), canonical(worldOf(X, workOf(s.build))), `${at}: the reopened SEJ differs`);
  assert.equal(buildResult(X, y).status, buildResult(X, s).status, `${at}: the reopened project ends elsewhere`);
  assert.ok(b.created && b.name === s.build.name && b.iface === s.build.iface, `${at}: the reopened project lost its name or interface`);
  // Its build-project document reads back the same way, with the files it names.
  const doc = buildProject(X, s), z = { ...s, build: reopenProject(X, doc, s.build.assembled, buildKeptFiles(X, s)) };
  assert.equal(canonical(worldOf(X, workOf(z.build))), canonical(worldOf(X, workOf(s.build))), `${at}: read back from its document, another SEJ`);
  assert.deepEqual(digests(buildFiles(X, z)), digests(buildFiles(X, s)), `${at}: read back from its document, other files`);
  assert.equal(canonical(buildProject(X, z)), canonical(doc), `${at}: read back from its document, another document`);
}

test('a Build project reopens from its kept files where it was: on the way, built, edited, and the replay\'s', () => {
  const { X } = liveData();
  // On the way: the feature written and its providers bound, nothing completed yet.
  let s = initial(X, liveData().id);
  s = buildType(X, s, 'input:build-name', 'greeter');
  s = buildPress(X, buildPress(X, s, `interface:${X.build.interfaces[0].id}`), 'create');
  reopens(X, s, 'created');
  s = buildType(X, buildPress(X, s, 'feature'), 'input:build-feature', FEATURE);
  s = buildPress(X, s, `stage:${X.build.stages.find((/** @type {any} */ st) => st.how === 'press').id}`);
  reopens(X, s, 'bound');
  const b = built();
  reopens(b.X, b.s, 'built');
  // The replay's project, built and then edited in a language.
  const edited = Object.keys(D.scenes).find((id) => D.scenes[id].ends?.edited);
  let e = initial(D, /** @type {string} */ (edited));
  reopens(D, e, 'the replay built');
  for (const [k, x] of beatsOf(D.scenes[/** @type {string} */ (edited)]).entries()) { e = begin(D, e, k); for (const a of x.do) e = act(D, e, a); }
  assert.ok((e.build.extra ?? []).length > 0, 'the replay applied an edit');
  reopens(D, e, 'the replay edited');
});

// ------------------------------------------------------------------ a build-project document

test('a live Build project is a build-project document: its edits make its SEJ, it reads back where it was, and kept beside Build it builds the same', () => {
  const { X, s } = built(), doc = buildProject(X, s), kept = buildKeptFiles(X, s), P = X.surface.workspace.paths;
  assert.equal(doc.name, s.build.name);
  assert.equal(doc.interface, s.build.iface);
  assert.equal(doc.about, s.build.spec.title, 'what it is about is its feature\'s own line');
  assert.deepEqual(doc.features, [buildFeaturePath(X, s.build)], 'its canonical feature, by the path the project keeps it at');
  assert.equal(kept[doc.features[0]], s.build.feature, 'kept as the engineer wrote it');
  assert.equal(kept[P.project], `${JSON.stringify(doc, null, 2)}\n`, 'the document is kept where the served paths name it');
  assert.deepEqual(doc.stages.map((/** @type {any} */ st) => st.id), X.build.stages.map((/** @type {any} */ st) => st.id), 'every stage of Build\'s, in order');
  assert.ok(doc.stages.every((/** @type {any} */ st) => typeof st.edits === 'string' && st.edits.startsWith(`${P.edits}/`) && Array.isArray(editsOf(st, kept))), 'each stage names the file its edits are kept in');
  assert.ok(editsOf(doc.stages.find((/** @type {any} */ st) => st.how === 'press'), kept).length === PORTS.length, 'the binder\'s edits bind each port');
  assert.equal(canonical(madeBy(doc, kept)), canonical(worldOf(X, workOf(s.build))), 'its edits make its SEJ');
  assert.ok(!/transformation|tiny-svg/.test(JSON.stringify(doc)), 'nothing of the design\'s example is in it');
  // Read back from the document and the files it names, with the manifest the assembler kept: where it was.
  const back = { ...s, build: reopenProject(X, doc, buildManifest(X, s), kept) };
  assert.deepEqual(digests(buildFiles(X, back)), digests(buildFiles(X, s)), 'read back, it keeps the same files');
  assert.equal(buildResult(X, back).status, X.build.outcomes.built, 'read back, it is still BUILT');
  assert.equal(canonical(buildProject(X, back)), canonical(doc), 'read back, it is the same document');
  // Kept beside Build's words (D.projects) and named by the project, it builds the same project.
  // Assembled under the id identity issued it, as every document names it.
  const id = 'p-live', Y = { ...X, projects: { [id]: { ...doc, project: id } } }, named = buildPress(Y, { ...s, build: { ...s.build, project: id, assembled: false } }, 'assemble');
  const others = (/** @type {any} */ f) => Object.fromEntries(Object.entries(digests(f)).filter(([p]) => p !== P.manifest));
  assert.equal(projectData(Y, id).build.name, doc.name, 'the project\'s own members over Build\'s');
  assert.equal(projectData(Y, id), projectData(Y, id), 'read once per project, so every cache keyed by it holds');
  assert.equal(projectData(Y, null), Y, 'no project named, and the data is as it was');
  assert.deepEqual(others(buildFiles(Y, named)), others(buildFiles(X, s)), 'kept beside Build, the same files');
  assert.deepEqual([buildManifest(Y, named).project, buildResult(Y, named).project], [id, id], 'and its manifest and result name it by its id');
  assert.equal(canonical(worldOf(Y, workOf(named.build))), canonical(worldOf(X, workOf(s.build))), 'kept beside Build, the same SEJ');
  assert.equal(buildResult(Y, named).status, X.build.outcomes.built);
});

test('a provider named under several kernels is resolved by the first and drawn under each; implementations and the database are kept once bound', () => {
  const { X, s } = built(), ks = X.cm.kernels.kernels.map((/** @type {any} */ k) => k.id);
  assert.ok(ks.length >= 2, 'the engine serves more than one kernel');
  const P = X.surface.workspace.paths, paths = { ...P, providers: P.providers ?? 'providers', database: P.database ?? 'database' };
  const id = 'p-kernels', impl = (/** @type {string} */ k) => ({ port: 'find-person', kernel: k, path: `data/projects/${id}/providers/find-${k}.txt`, language: Object.keys(X.languages)[0], text: `find ${k} fixed\n` });
  const Y = { ...X, surface: { ...X.surface, workspace: { ...X.surface.workspace, paths } },
    projects: { [id]: { project: id, kernel: ks[0], profiles: { 'find-person': [ks[1], ks[0]] }, implementations: ks.slice(0, 2).map(impl),
      database: { path: `data/projects/${id}/people.sql`, language: Object.keys(X.languages)[0], text: 'create table people (name text);\n', engine: 'sqlite' },
      repair: { file: `data/projects/${id}/providers/find-${ks[0]}.txt`, edits: [{ before: 'broken', after: 'fixed' }] } } } };
  const D2 = projectData(Y, id), K = buildKernels(D2);
  assert.equal(K.kernel, ks[0], 'the run takes the project\'s kernel');
  assert.deepEqual(K.kernels.profiles['find-person'], { kernel: ks[1], kernels: [ks[1], ks[0]] }, 'the first named resolves it, drawn under each');
  const named = { ...s, build: { ...s.build, project: id, assembled: false } }, m = buildManifest(Y, named);
  assert.equal(m.project, id, 'named by the id identity issued, never its name');
  const f = buildFiles(Y, named), kept = Object.values(f).filter((x) => x.kind === 'provider').map((x) => x.text).sort();
  assert.deepEqual(kept, [`find ${ks[0]} broken\n`, `find ${ks[1]} fixed\n`].sort(), 'each implementation, the repaired one as written until it is repaired');
  assert.ok(Object.values(f).some((x) => x.kind === 'database'), 'the database it reaches');
  assert.ok(Object.values(buildFiles(Y, { ...named, build: { ...named.build, repaired: true } })).filter((x) => x.kind === 'provider').every((x) => /fixed/.test(x.text)), 'repaired, as the engineer repaired it');
  const unbound = { ...named, build: { ...named.build, done: named.build.done.filter((/** @type {string} */ k) => !X.build.stages.some((/** @type {any} */ st) => st.how === 'press' && st.id === k)) } };
  assert.ok(!Object.values(buildFiles(Y, unbound)).some((x) => x.kind === 'provider' || x.kind === 'database'), 'nothing of the ports is kept before the binder binds them');
  assert.deepEqual(buildProject(Y, named).profiles['find-person'], [ks[1], ks[0]], 'the document names the kernels each provider stands under');
});
