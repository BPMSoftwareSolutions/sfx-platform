// Project code's live Build and Edit through the page's own functions (project-experience.js, build.js, resolution-view.js, served.js and the
// workspace adapter), never the design's replay. What each test reaches is named beside it: rule (a pure rule on its own), test data (the
// page's functions on data the test supplies: an engineer's typing, the ids a catalogue lists, the ports it declares) or page (the presses
// the page itself takes, through its served gate). None is served or walked: that is the staging walk, in both apps.
//   - A project's files are read the same way at every place the page reads them: a Build manifest is never the Frontend kernel's
//     declaration, nor stripped from the code (projectFilesOf, redeclared).
//   - A new SEJ project, as the page makes it (the manifest makeProject writes), opens in Build named and reached as the engineer chose;
//     opening it keeps nothing, and Create keeps every file Build keeps (buildChanges), the build-project document among them.
//   - Built through its presses, each press that runs a provider goes through the served gate: served by the page itself it runs; served by
//     the catalogue, it sends what its row takes, held to its flow contract, or waits naming why; it ends BUILT by the page's own rule. Every
//     run the page made is held as scenario-run.v1 and every circuit's coverage as circuit-coverage.v1, each held to its flow contract.
//   - Saved and reopened from what the page keeps (buildOpened), the feature and its SEJ stand where they were.
//   - A refused Edit applies nothing, and its request names what is unwritten.
//   - The build-project document, at a live start, after Build and after reopen, against the pinned contract.
//   - Save layout sends the workspace-arrangement.v1 its keeper's row takes; the workspace adapter forwards its route.
// node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/build-page.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { W as A, contracts } from '../js/data.js';
import { problems, inlined } from '../../contract-check.js';
import { canonical } from '../../sej/js/declaration.js';
import { canonicalBuild, buildPress, compileOf, buildEditorFiles } from '../js/build.js';
import { editorShortcuts } from '../js/resolution-view.js';
import { projectExperience, projectFilesOf, redeclared, buildOpened, buildChanges, portsOf, keptPortsOf, portsWith, docsAt, servedTo, buildProjectOf } from '../js/project-experience.js';
import { initial, apply, namedBuild, typeIn, needOfPress, targets } from '../js/resolution-view.js';
import { buildType, buildFiles, buildKeptFiles, buildProject, buildResult, buildData, worldOf, workOf, buildFeaturePath, generationOf } from '../js/build.js';
import { langStart, langDocs } from '../js/language.js';
import { requestOf, producedOf, catalogued } from '../js/served.js';
import { ideChoose, ideScreen, foldEdits, readProjectCode, projectSaveProblem, projectChangeProblem } from '../js/ide.js';
import { DECLARED } from '../js/project.js';
import { declaredWorkspaceResponse } from '../../../../clients/api/workspace.mjs';

const B = A.resolutionBuild, P = A.resolutionSurface.workspace.paths, XP = A.resolutionExperience;
const kinds = new Map(XP.consumers.map((/** @type {any} */ c) => [c.id, c.kind]));
/** Every id a catalogue could list: each capability and agent, and each id a need names that no consumer contract kinds. */
const listable = new Set([...XP.consumers.filter((/** @type {any} */ c) => c.kind === 'capability' || c.kind === 'agent').map((/** @type {any} */ c) => c.id),
  ...A.resolutionNeeds.needs.flatMap((/** @type {any} */ n) => n.by).filter((/** @type {string} */ id) => !kinds.has(id))]);
const flow = (/** @type {string} */ id) => { const c = contracts.get(`frontend/contracts/flow/${id}.schema.json`); return c ? inlined(c, contracts.values()) : null; };
const RUN = 'scenario-run.v1', REACH = B.interfaces[0].id, ID = 'p-greeter', NAME = 'Greet a Person';
/** The manifest the page writes for a new SEJ project (page.js makeProject): the project by the id identity issued it, how its user reaches it. */
const madeManifest = `${JSON.stringify({ project: ID, interface: REACH, files: [] }, null, 2)}\n`;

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
/** The ports a catalogue would declare for the feature's providers (test data: the page reads them from the active catalogue on the binder's press). */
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

/** A live project as the page opens it (frontendRead): its files read, its experience put together, served what the catalogue lists. @param {Record<string, string>} files @param {Set<string> | null} active */
function opened(files, active) {
  const { build, code } = projectFilesOf(files);
  const X = /** @type {any} */ (servedTo(projectExperience({ id: ID, name: NAME, glyph: A.resolutionGlyphs.build, entry: null, code, from: null, build }), active));
  X.ports = PORTS;
  X.build = { ...X.build, run: RECORDED };
  const s = buildOpened(X, initial(X, X.start), code, (y) => namedBuild(X, y, NAME, REACH));
  return { X, s };
}

/**
 * A press as needPress takes it, without the network: the page's rule through its served gate (resolution-view apply), and, for a served
 * need its catalogue consumers serve, what each is sent (served.js requestOf over project-experience.js docsAt) or why it waits. Where every
 * consumer is sent a request held to its contract, the page's rule stands as the outcome a matching answer would confirm; where one can't
 * be sent, the press waits, as the page does. @param {any} X @param {any} s @param {string} t @param {any[]} log
 */
function press(X, s, t, log) {
  const need = needOfPress(X, s, t), x = apply(X, s, t);
  if (!need) return x;
  const N = X.needs.find((/** @type {any} */ n) => n.id === need), served = X.served.includes(need);
  const by = served ? catalogued(X.experience, N, new Set(X.active ?? [])) : [];
  const sent = by.map((id) => ({ id, ...requestOf(X.experience, s.scene, id, docsAt(X, s, x, t)) }));
  log.push({ t, need, served, sent, predicted: by.map((id) => producedOf(X.experience, id, docsAt(X, s, x, t, true))) });
  return served && sent.every((r) => 'request' in r) ? x : s;
}
/** The offer of a kind the circuit makes for a group, as the screen presses it. @param {any} X @param {any} s @param {string} group */
const offered = (X, s, group) => [...ideScreen({ resolution: X }, { resolution: s }).matchAll(/data-t="build:edit:([a-z-]+):([^"]+)"/g)].find((m) => m[2] === group)?.[1] ?? null;

/** A live project built through its presses, from the manifest the page writes to BUILT, every catalogue consumer listed. */
function built(active = listable) {
  let { X, s } = opened({ [P.manifest]: madeManifest }, active);
  const log = /** @type {any[]} */ ([]), circuit = () => /** @type {any} */ (Object.values(worldOf(X, workOf(s.build)))[0]);
  s = press(X, s, 'build:create', log);
  s = apply(X, s, 'build:feature');
  s = buildType(X, s, 'input:build-feature', FEATURE);
  s = press(X, s, `build:stage:${B.stages.find((/** @type {any} */ st) => st.how === 'press').id}`, log);
  for (const st of circuit().steps) { const k = offered(X, s, st.name); if (k) { s = apply(X, s, `build:edit:${k}:${st.name}`); s = apply(X, s, 'build:keep'); } }
  for (const o of circuit().outcomes) { s = apply(X, s, `build:edit:${offered(X, s, o.id)}:${o.id}`); s = buildType(X, s, 'input:build-sej', JSON.stringify(CONDITIONS[o.id])); s = apply(X, s, 'build:keep'); }
  s = press(X, s, 'build:cover', log);
  // The fixture generator keeps a fixture for each path on the recorded answers, taken by the page's rule (its consumer's
  // request is the owner's to declare); the engineer names each.
  s = apply(X, s, 'build:generate');
  generationOf(X, circuit()).fixtures.forEach((/** @type {any} */ f, /** @type {number} */ i) => { s = buildType(X, s, `input:build-fixture:${i}`, NAMES[f.expect.outcome]); });
  s = apply(X, s, 'build:keep');
  s = press(X, s, 'build:run-fixtures', log);
  s = press(X, s, 'build:debug:Ada', log);
  const fix = offered(X, s, 'greet');
  s = apply(X, s, `build:edit:${fix}:greet`); s = apply(X, s, 'build:keep');
  s = press(X, s, 'build:run-fixtures', log);
  s = press(X, s, 'build:assemble', log);
  return { X, s, log };
}

test('rule: a project\'s files are read the same way wherever the page reads them, and a Build manifest is never a declaration', () => {
  const build = projectFilesOf({ [P.manifest]: madeManifest, 'notes.txt': 'x' });
  assert.deepEqual(build.build, { interface: REACH });
  assert.ok(!(P.manifest in build.declared), 'never read as the Frontend kernel\'s declaration');
  assert.equal(build.code[P.manifest], madeManifest, 'kept in the code it opens in Build with');
  const fk = { [DECLARED]: JSON.stringify({ page: true, entry: 'src/main.js' }), 'src/main.js': '' }, read = projectFilesOf(fk);
  assert.equal(read.build, null);
  assert.equal(read.declared, fk);
  assert.ok(!(DECLARED in read.code), 'the declaration is stripped from the code');
  assert.ok(redeclared(fk, { ...fk, [DECLARED]: JSON.stringify({ page: true, entry: 'src/other.js' }) }), 'a declaration changed is worked out again');
  assert.ok(!redeclared({ [P.manifest]: madeManifest }, { [P.manifest]: madeManifest.replace(REACH, B.interfaces[1].id) }), 'a Build manifest changed is not');
  assert.ok(!redeclared(null, fk), 'nothing before, nothing redeclared');
});

test('test data: a new SEJ project, as the page makes it, opens in Build named and reached as chosen; opening keeps nothing, Create keeps every file', () => {
  const { X, s } = opened({ [P.manifest]: madeManifest }, null);
  assert.equal(X.start, s.scene);
  assert.deepEqual([s.build.project, s.build.name, s.build.iface, s.build.created], [ID, NAME, REACH, false]);
  assert.deepEqual(buildChanges(X, s, null).changed, {}, 'opening keeps nothing');
  const listed = opened({ [P.manifest]: madeManifest }, listable), x = apply(listed.X, listed.s, 'build:create');
  assert.ok(x.build.created);
  const { changed, kept } = buildChanges(listed.X, x, buildChanges(listed.X, listed.s, null).kept);
  assert.deepEqual(buildProjectOf(kept.files[P.manifest]), { interface: REACH }, 'Build\'s own manifest, so a reload opens it in Build again');
  assert.ok(!(P.manifest in changed), 'the manifest it was made with already names it by its id, so Create rewrites nothing in it');
  const again = opened(/** @type {any} */ (kept.files), listable).s.build;
  assert.deepEqual([again.project, again.name, again.iface, again.created], [ID, NAME, REACH, true], 'reloaded, it opens created');
  assert.ok(P.project in changed, 'the build-project document is kept');
  for (const st of B.stages) assert.ok(Object.keys(changed).some((p) => p.startsWith(`${P.edits}/${st.id}.`)), `${st.id}'s edits are kept`);
});

test('page, with test data: Start a new SEJ project names only the project editor, so Create waits on nothing and sends nothing, whatever the catalogue lists', () => {
  const feature = readFileSync(new URL('data/resolution/features/build-software.v1.feature', import.meta.url), 'utf8');
  assert.match(feature, /@scenario:new-project @providers:sej-editor\r?\n/, 'the scenario names the project editor alone');
  for (const active of [null, new Set(), listable]) {
    const { X, s } = opened({ [P.manifest]: madeManifest }, active), log = /** @type {any[]} */ ([]);
    const x = press(X, s, 'build:create', log);
    assert.deepEqual(log, [], 'no provider is asked');
    assert.ok(x.build.created, 'the project opens');
    assert.deepEqual(Object.keys(buildFiles(X, x)), [P.manifest], 'with only its manifest');
  }
});

test('page, with test data: a project is named as its engineer names it and known by the id identity issued: any name creates it, none doesn\'t, and every document names the id', () => {
  const { X, s } = opened({ [P.manifest]: madeManifest }, listable);
  for (const name of [NAME, 'Größe & Maß', '  spaced  ']) assert.ok(apply(X, buildType(X, s, 'input:build-name', name), 'build:create').build.created, name);
  for (const name of ['', '   ']) {
    const x = apply(X, buildType(X, s, 'input:build-name', name), 'build:create');
    assert.ok(!x.build.created && x.build.invalid, 'a project with no name waits for one');
    assert.match(ideScreen({ resolution: X }, { resolution: x }), new RegExp(B.words.invalid), 'and the form says so');
  }
  // The feature's file, named after the project until the feature compiles, keeps a path the project's code contract takes.
  const path = new RegExp(/** @type {any} */ (contracts.get('contracts/project-code.schema.json')).properties.changes.items.properties.file.pattern);
  for (const name of [NAME, 'Größe & Maß', '日本']) {
    const x = apply(X, apply(X, buildType(X, s, 'input:build-name', name), 'build:create'), 'build:feature');
    for (const p of Object.keys(buildKeptFiles(X, x))) assert.match(p, path, name);
  }
  const done = built(), docs = [buildResult(done.X, done.s), JSON.parse(buildFiles(done.X, done.s)[P.manifest].text), ...docsAt(done.X, done.s)];
  const named = docs.filter((d) => d && 'project' in d);
  assert.ok(named.length > 3);
  for (const d of named) assert.equal(d.project, ID, d.contractId ?? 'the manifest');
  // Reopened from its manifest with no build-project document, it keeps its own name, never its id.
  const { [P.project]: _, ...kept } = buildKeptFiles(done.X, done.s), back = opened(/** @type {any} */ (kept), listable);
  assert.deepEqual([back.s.build.project, back.s.build.name], [ID, NAME]);
});

test('page, with test data: built through its presses, every provider press goes through the served gate, and it ends BUILT', () => {
  const { X, s, log } = built();
  assert.equal(buildResult(X, s).status, B.outcomes.built, 'BUILT by the page\'s own rule');
  assert.equal(buildData(X, s).ports, PORTS.length, 'the binder bound each port');
  for (const r of log) {
    assert.ok(r.served, `${r.t}: ${r.need} is served with every consumer listed and the page running its runs`);
    for (const q of r.sent) if ('request' in q) assert.deepEqual(problems(flow(q.contract), q.request), [], `${r.t}: ${q.id} is sent its request held to ${q.contract}`);
  }
  // What the page runs itself sends nothing: Run fixtures and Debug are the platform's runtime, run on the page.
  for (const t of ['build:run-fixtures', 'build:debug:Ada']) assert.deepEqual(log.find((x) => x.t === t)?.sent, [], `${t} runs on the page`);
  // The binder and the coverage verifier are each sent the circuit's SEJ; the assembler its composed request, every member held.
  const sent = (/** @type {string} */ t) => log.filter((x) => x.t === t).at(-1)?.sent[0];
  assert.ok('request' in sent(`build:stage:${B.stages.find((/** @type {any} */ st) => st.how === 'press').id}`), 'the binder is sent its request');
  assert.ok('request' in sent('build:cover'), 'the coverage verifier is sent its request');
  const asm = sent('build:assemble');
  assert.ok('request' in asm, `the assembler is sent its request: ${JSON.stringify(asm.code ? asm : null)}`);
  assert.deepEqual(asm.request.candidate, s.build.assembled, 'the checked files and entry are the ones assembled');
  assert.equal(asm.request.circuits[0].examples.length, asm.request.runs.length);
  assert.equal(asm.request.circuits[0].providers.length, PORTS.length);
  assert.ok(asm.request.runs.length === Object.keys(NAMES).length && asm.request.coverage.length === 1, 'with every run the page made and its circuit\'s coverage');
});

test('test data: every run the page made is held as scenario-run.v1, and every circuit\'s coverage as circuit-coverage.v1, each held to its flow contract', () => {
  const { X, s } = built(), docs = docsAt(X, s);
  const runs = docs.filter((d) => d.contractId === RUN), covers = docs.filter((d) => d.contractId === B.contracts.coverage);
  assert.equal(runs.length, Object.keys(NAMES).length, 'one for each fixture the page ran on the circuit as it stands');
  for (const r of runs) {
    assert.deepEqual(problems(flow(RUN), r), [], `${r.run} holds to its flow contract`);
    assert.equal(r.visits[0].kernel, X.build.kernel, 'run on the frontend kernel');
    assert.ok(r.visits[0].calls.length && r.visits[0].calls.every((/** @type {any} */ c) => c.provenance === 'controlled'), 'every answer a fixture\'s');
  }
  assert.deepEqual(runs.map((r) => [r.outcome, r.expected]).sort(), Object.keys(NAMES).map((o) => [o, o]).sort(), 'each reached the outcome its fixture expects');
  assert.equal(covers.length, 1);
  assert.deepEqual(problems(flow(B.contracts.coverage), covers[0]), []);
  // Before any fixture runs, nothing is held as a run: nothing is synthetic.
  const { X: Y, s: y } = opened({ [P.manifest]: madeManifest }, listable);
  assert.deepEqual(docsAt(Y, apply(Y, y, 'build:create')).filter((d) => d.contractId === RUN), []);
});

test('canonical-feature refuses an absent, incomplete or substituted feature even with a last good assembly', () => {
  const { X, s } = built();
  assert.ok(canonicalBuild(X, s.build));
  const incomplete = FEATURE.replace('Then it answers GREETED', '');
  assert.ok(compileOf(X, incomplete).refused);
  for (const feature of [null, incomplete, FEATURE.replace('Greet a person by name','Changed')]) {
    const draft = { ...s, build: { ...s.build, feature } };
    assert.equal(canonicalBuild(X, draft.build), false);
    assert.equal(buildPress(X, draft, 'assemble').build.assembled, s.build.assembled);
    assert.notEqual(buildResult(X, draft).status, B.outcomes.built);
  }
});

// Retained staging write 88547bcd-fe71-3b5e-4215-60ac8a9bc7fe. Reproduce the shape
// and exact line length without shipping the engineer's project or its requests.
const fixturePath = 'fixtures/transform-derive-project-events.json';
const pair = JSON.stringify([{ label: 'first', given: { source: '' } }, { label: 'second' }]);
const fixtureLine = pair.replace('""', '"' + 'x'.repeat(201872 - pair.length) + '"');
const projectBody = (/** @type {any[]} */ changes) => ({ contractId: 'agent-project-code.v1', projectId: ID, conversationId: 'one', changes });
test('reopen-saved-files · the project and conversation both admit each complete saved line', () => {
  const schema = contracts.get('contracts/project-code.schema.json');
  const change = /** @type {any} */ (contracts.get('contracts/conversation.schema.json')).$defs.line.properties.change;
  const write = { file: fixturePath, write: [fixtureLine] };
  const replace = { file: fixturePath, find: [fixtureLine], put: [fixtureLine + ' '] };
  assert.equal(fixtureLine.length, 201872);
  assert.deepEqual(problems(schema, projectBody([write, replace])), []);
  for (const edit of [write, replace]) assert.deepEqual(problems(change, edit), []);
  assert.equal(foldEdits({}, [write, replace])[fixturePath], fixtureLine + ' \n');
  assert.equal(projectChangeProblem(write, 0), '');
  assert.equal(projectSaveProblem(ID, 'one', projectBody([write]), [write]), '');
  assert.match(projectSaveProblem(ID, 'one', projectBody([write, replace]), [write]), /differs/);
  assert.match(projectSaveProblem(ID, 'other', projectBody([write]), [write]), /could not be confirmed/);
  const drop = { file: fixturePath, drop: true };
  assert.equal(projectSaveProblem(ID, 'one', projectBody([drop]), [drop]), '');
  assert.match(projectSaveProblem(ID, 'one', projectBody([]), [drop]), /differs/);
  assert.match(projectChangeProblem({ file: 'x'.repeat(201), write: ['ok'] }, 0), /path/);
});

test('reopen-saved-files · inspect the companion fixtures without rewriting or executing them', () => {
  const base = built(), original = buildKeptFiles(base.X, base.s);
  const files = foldEdits(original, [{ file: fixturePath, write: [fixtureLine] }]);
  const { X, s } = opened(files, listable);
  const expanded = s.ide.expanded.includes(P.fixtures) ? s : apply(X, s, 'ide:folder:' + P.fixtures);
  assert.ok(ideScreen({ resolution: X }, { resolution: expanded }).includes('data-t="ide:open:' + fixturePath + '"'));
  assert.ok(targets(X, expanded).has('ide:open:' + fixturePath));
  const selected = apply(X, expanded, 'ide:open:' + fixturePath);
  assert.equal(selected.ide.file, fixturePath);
  const file = buildEditorFiles(X, selected)[fixturePath];
  assert.equal(file.text, fixtureLine + '\n');
  assert.deepEqual(file.value.map((/** @type {any} */ x) => x.label), ['first', 'second']);
  assert.equal(selected.build.ran, null);
  assert.equal(buildKeptFiles(X, selected)[fixturePath], undefined);
  assert.deepEqual(buildChanges(X, selected, buildChanges(X, s, null).kept).changed, {});
  const html = ideScreen({ resolution: X }, { resolution: selected });
  assert.ok(html.includes('Project editor · ' + fixturePath));
  assert.ok(!html.includes('build:revise-fixture:first'));
});

test('isolate-file · neither a base copy nor an earlier partial edit stands in for a broken file', () => {
  const body = projectBody([
    { file: 'a', write: ['kept'] }, { file: 'bad', write: ['partial'] },
    { file: 'bad', put: ['invalid'] }, { file: 'bad', find: ['partial'], put: ['later'] },
    { file: 'b', write: ['also kept'] }, { file: 'a', find: ['kept'], put: ['updated'] },
    { file: 'gone', drop: true }, null, { file: 'invalid path', write: ['no'] }
  ]);
  const base = { bad: 'base', gone: 'old' };
  const read = readProjectCode(ID, body, base);
  assert.ok(read);
  assert.deepEqual(read.files, { a: 'updated\n', b: 'also kept\n' });
  assert.deepEqual(read.edits.map(e => e.file), ['a','b','a','gone']);
  assert.equal(read.issues.size, 3);
  assert.deepEqual(base, { bad: 'base', gone: 'old' });
  for (const bad of [null, { ...body, extra: 1 }, { ...body, projectId: 'wrong' },
    { ...body, changes: {} }, { ...body, contractId: 'wrong' }]) assert.equal(readProjectCode(ID, bad, base), null);
  const html = ideChoose({ ide: A.frontendIde, places: { projects: [{ projectId: ID, name: NAME }], openError: 'Read failed' } }, { form: {} });
  assert.match(html, /Read failed/);
  assert.ok(html.includes('data-t="project:' + ID + '"'));
});

test('isolate-file · malformed Build JSON neither prevents opening nor gets silently regenerated', () => {
  const base = built(), original = buildKeptFiles(base.X, base.s);
  for (const path of [P.project, ...Object.keys(original).filter(p => p.startsWith(P.circuits + '/') || p.startsWith(P.fixtures + '/'))]) {
    const { X, s } = opened({ ...original, [path]: '{invalid-secret' }, listable);
    assert.ok(X.fileIssues.get(path).includes(path + ' requires valid JSON'));
    const editor = buildEditorFiles(X, s);
    assert.equal(editor[path], undefined);
    assert.ok(editor[buildFeaturePath(X, s.build)]);
    const kept = buildChanges(X, s, null).kept;
    assert.ok(!kept.paths.includes(path));
    assert.deepEqual(buildChanges(X, s, kept).changed, {});
    const html = ideScreen({ resolution: X }, { resolution: s });
    assert.ok(html.includes('requires valid JSON'));
    assert.ok(!html.includes('invalid-secret'));
  }
});

test('explain-file-error · a visible, actionable message identifies the path without quoting content', () => {
  const read = readProjectCode(ID, projectBody([
    { file: 'fixtures/provider.json', write: [4] },
    { file: 'broken', find: ['private text'], put: ['private replacement'] },
    { file: 'repeat', find: ['private text'], put: ['other'] },
    { file: 'bad<script>', write: ['private'] },
    { file: 'ok', write: ['visible'] }
  ]), { repeat: 'private text private text' });
  assert.ok(read);
  assert.deepEqual(read.files, { ok: 'visible\n' });
  const { X, s } = built();
  X.fileIssues = read.issues;
  const html = ideScreen({ resolution: X }, { resolution: s });
  assert.match(html, /role="alert".*fixtures\/provider.json needs a nonempty list of text lines for write/);
  assert.match(html, /broken requires one matching passage. Correct the search text/);
  assert.match(html, /repeat requires one matching passage/);
  assert.doesNotMatch(html, /private text|private replacement|bad<script>/);
  assert.ok(html.includes('bad&lt;script&gt;'));
});

test('gherkin-source lands at the corresponding declaration without admitting a run', () => {
  const { X, s } = built(), path = buildFeaturePath(X, s.build);
  const opened = apply(X, s, 'ide:open:' + path);
  for (const [line, part] of [['| name  |','field:name'],['When Greet','event'],['| find  |','operation:find'],['| GREETED |','variant:GREETED'],['Then it answers','variant:GREETED']]) {
    const offset = opened.build.feature.indexOf(line);
    assert.ok(offset >= 0);
    const menu = editorShortcuts(X, opened, path, offset);
    assert.equal(menu.commands[0].key, 'F12');
    const next = apply(X, opened, menu.commands[0].action);
    assert.equal(next.ide.source?.part, part, line);
    assert.ok(next.ide.file.endsWith('.sej.json'));
    assert.deepEqual(next.runs, opened.runs);
  }
});

test('test data: saved as the page keeps it and reopened, the feature and its SEJ stand where they were', () => {
  const { X, s } = built();
  const files = { [P.manifest]: madeManifest, ...buildKeptFiles(X, s) };
  const back = opened(files, listable);
  assert.equal(back.s.build.feature, s.build.feature, 'the feature as the engineer wrote it');
  assert.equal(canonical(worldOf(back.X, workOf(back.s.build))), canonical(worldOf(X, workOf(s.build))), 'its SEJ');
  const digests = (/** @type {any} */ Y, /** @type {any} */ y) => Object.fromEntries(Object.values(buildFiles(Y, y)).map((f) => [f.path, f.digest]));
  assert.deepEqual(digests(back.X, back.s), digests(X, s), 'every file by digest');
  assert.equal(buildResult(back.X, back.s).status, B.outcomes.built, 'still BUILT');
  const feature = buildFeaturePath(back.X, back.s.build);
  assert.ok(back.s.ide.tabs.includes(feature), 'its feature open in the editor');
  assert.equal(buildFiles(back.X, back.s)[back.s.ide.file].kind, 'circuit', 'its SEJ beside the drawing');
  assert.equal(apply(back.X, back.s, 'ide:open:' + feature).ide.file, feature, 'its feature one tab away');
  assert.ok(back.s.lang, 'Edit open on the circuit it holds');
  assert.deepEqual(buildChanges(back.X, back.s, null).changed, {}, 'reopening keeps nothing');
  assert.deepEqual(keptPortsOf(back.X, files).map((p) => p.id).sort(), PORTS.map((p) => p.id).sort(), 'the ports it bound, bound again from what it keeps');
  // A refused feature keeps nothing until it compiles again, so a reload never reopens a project whose SEJ it can't rebuild.
  const refused = buildType(X, apply(X, s, 'build:feature'), 'input:build-feature', `${FEATURE}\n  | open`);
  const kept = buildChanges(X, s, null).kept;
  assert.deepEqual(buildChanges(X, refused, kept).changed, {}, 'refused, nothing kept');
});

test('page, with test data: Generate, its row listed, sends what its row takes', { todo: 'the owner\'s: generate-fixtures is handed sej-source, working-project.v1 and scenario-run.v1 and has no request contract of its own, so requestOf answers REQUEST_UNCOMPOSED and Generate waits on the live page' }, () => {
  let { X, s } = opened({ [P.manifest]: madeManifest }, listable);
  const log = /** @type {any[]} */ ([]), circuit = () => /** @type {any} */ (Object.values(worldOf(X, workOf(s.build)))[0]);
  s = apply(X, s, 'build:create'); s = apply(X, s, 'build:feature'); s = buildType(X, s, 'input:build-feature', FEATURE);
  s = apply(X, s, `build:stage:${B.stages.find((/** @type {any} */ st) => st.how === 'press').id}`);
  for (const st of circuit().steps) { const k = offered(X, s, st.name); if (k) { s = apply(X, s, `build:edit:${k}:${st.name}`); s = apply(X, s, 'build:keep'); } }
  for (const o of circuit().outcomes) { s = apply(X, s, `build:edit:${offered(X, s, o.id)}:${o.id}`); s = buildType(X, s, 'input:build-sej', JSON.stringify(CONDITIONS[o.id])); s = apply(X, s, 'build:keep'); }
  const x = press(X, s, 'build:generate', log);
  assert.ok(log[0].sent.every((/** @type {any} */ q) => 'request' in q), JSON.stringify(log[0].sent));
  assert.ok(x.build.writing?.generate, 'the generated fixtures open for the engineer to name');
});

test('rule: the binder\'s ports come from the active catalogue\'s published documents, only where the platform holds both contracts', () => {
  const commands = [{ id: 'keep-it', input: 'workspace-arrangement.v1', output: 'workspace-layout.v1' }, { id: 'unheld', input: 'no-such.v1', output: 'workspace-layout.v1' }];
  const ports = portsOf(commands);
  assert.deepEqual(ports.map((p) => p.id), ['keep-it']);
  assert.deepEqual(ports[0].declared, { id: 'keep-it', request: { $ref: 'flow/workspace-arrangement.v1' }, answer: { $ref: 'flow/workspace-layout.v1' } });
  assert.equal(canonical(ports[0].request), canonical(flow('workspace-arrangement.v1')));
  const kept = [{ id: 'keep-it', request: {}, answer: {} }];
  assert.deepEqual(portsWith(kept, ports), kept, 'a port the project kept stands over the catalogue\'s');
});

test('test data: a refused Edit applies nothing, and its request names what is unwritten', () => {
  const { X, s: b } = built();
  let s = { ...b, lang: langStart() };
  const id = Object.keys(X.language.profiles)[0], at = '/outcomes/GREETED/when';
  for (const t of [`lang:open:${id}`, `lang:at:${at}`, 'lang:edit']) s = apply(X, s, t);
  assert.equal(s.lang.draft?.pointer, at, 'a draft of the condition opens');
  s = typeIn(s, 'input:lang-draft', '((( not an expression', X);
  const log = /** @type {any[]} */ ([]), was = canonical(worldOf(X, workOf(s.build)));
  for (const t of ['lang:run', 'lang:compare', 'lang:accept']) s = press(X, s, t, log);
  assert.notEqual(langDocs(X, s)?.change?.status, X.language.outcomes.applied, 'the change is not applied');
  assert.notEqual(s.lang.result?.status, X.language.outcomes.applied);
  assert.equal(canonical(worldOf(X, workOf(s.build))), was, 'the circuit is as it was');
  for (const r of log) for (const q of r.sent) if (!('request' in q)) assert.ok(q.code && q.lacks.length, `${r.t}: ${q.id} sends nothing and names why`);
});

test('test data: Save layout holds the workspace-arrangement.v1 its keeper\'s row takes, sent as it stands', () => {
  const { X, s: b } = built(), log = /** @type {any[]} */ ([]);
  let s = apply(X, b, 'lay:naming');
  s = typeIn(s, 'input:lay-name', 'mine', X);
  s = press(X, s, 'lay:save', log);
  const r = log.find((x) => x.t === 'lay:save');
  assert.ok(r?.served, 'Save layout is served while its keeper is listed');
  const q = r.sent[0];
  assert.ok('request' in q, `its keeper is sent the arrangement: ${JSON.stringify(q.code ? q : null)}`);
  assert.deepEqual(problems(flow(q.contract), q.request), []);
  assert.deepEqual([q.request.project, q.request.name], [ID, 'mine']);
  assert.ok(r.predicted[0], 'the page predicts the layout it keeps');
  assert.deepEqual(problems(flow(r.predicted[0].contract), r.predicted[0].value), [], 'held to what its keeper produces');
});

test('rule: the workspace adapter forwards a layout to keep by its declared route, the body as it is, and refuses a query', async () => {
  const seen = /** @type {string[]} */ ([]);
  const forward = async (/** @type {string} */ p) => { seen.push(p); return Response.json({}); };
  const r = await declaredWorkspaceResponse(new URL('http://client/workspace/workspace-layouts'), 'POST', forward, {});
  assert.equal(r.status, 200);
  assert.deepEqual(seen, ['/sfx/v1/workspace-layouts']);
  const q = await declaredWorkspaceResponse(new URL('http://client/workspace/workspace-layouts?principalId=other'), 'POST', forward, {});
  assert.equal(q.status, 400);
  assert.deepEqual(await q.json(), { error: 'WORKSPACE_LAYOUT_QUERY_INVALID' });
  assert.equal(seen.length, 1, 'a query is never forwarded');
});

/** The build-project document's departures from its pinned contract. @param {any} doc */
const departures = (doc) => problems(inlined(contracts.get('frontend/contracts/resolution-build-project.schema.json'), contracts.values()), doc);
/** The document at a live start, after Build and after reopen. */
function documents() {
  const start = opened({ [P.manifest]: madeManifest }, listable), created = apply(start.X, start.s, 'build:create');
  const { X, s } = built(), back = opened({ [P.manifest]: madeManifest, ...buildKeptFiles(X, s) }, listable);
  return /** @type {[string, any][]} */ ([['a live start', buildProject(start.X, created)], ['after Build', buildProject(X, s)], ['after reopen', buildProject(back.X, back.s)]]);
}

test('test data: the build-project document names the project as identity issued it and what the engineer typed, at a live start, after Build and after reopen', () => {
  const docs = documents();
  for (const [at, doc] of docs) {
    assert.equal(doc.project, ID, `${at}: by the id identity issued it under`);
    assert.equal(doc.name, NAME, `${at}: the name the engineer gave it`);
    assert.ok(typeof doc.about === 'string' && doc.about.length, `${at}: what it is about, from what the engineer typed`);
    assert.ok(!('extra' in doc), `${at}: nothing the contract doesn't declare`);
  }
  assert.equal(docs[1][1].about, 'Greet a person by name', 'about is its feature\'s own line once one compiles');
  assert.equal(canonical(docs[2][1]), canonical(docs[1][1]), 'reopened, the same document');
});

test('test data: the build-project document holds whole to its pinned contract, at a live start, after Build and after reopen', { todo: 'the owner\'s choices: features and stages[].edits as data/projects/<p>/<file> (flat) or the served paths; features and implementations minItems 1 on a new project' }, () => {
  for (const [at, doc] of documents()) assert.deepEqual(departures(doc), [], at);
});
