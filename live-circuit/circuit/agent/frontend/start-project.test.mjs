// @ts-check
// Start a project in Project code (frontend/data/interface/start-project.v1.feature), held scenario by scenario: with no project chosen,
// Project code shows the engineer's projects and one New project — its name, what it starts from (new software, a public GitHub
// repository, or empty), where each start opens, and one Create that stays unlit and says what it waits for. What Create asks is the
// feature's own input (project-start-request.v1), each field held to the schema the feature gives it.
// node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/start-project.test.mjs
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { W as A, contracts } from '../js/data.js';
import { problems } from '../../contract-check.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { ideChoose, ideTargets, startRequest, startWaits } from '../js/ide.js';
import { nativeLanguages, newNativeFiles } from '../js/native-project.js';
import { projectFilesOf } from '../js/project-experience.js';
import { schemaOf } from './interface-binding.mjs';
import { finds, found, projectListHtml } from '../js/project-list.js';
import registry from '../registry.json' with { type: 'json' };
import { behaviorIssues } from '../js/run-project.js';
import { existsSync } from 'node:fs';

const FILE = 'frontend/data/interface/start-project.v1.feature';
const RUN = 'frontend/data/interface/run-project.v1.feature';
const spec = featureOfGherkin(readFileSync(new URL(`../${FILE}`, import.meta.url), 'utf8')).spec;
const W = A.frontendIde.projects, B = A.resolutionBuild;
const projects = [{ projectId: 'p-1', name: 'orders-db' }, { projectId: 'p-2', name: 'tiny-svg-editor' }];
const D0 = { ide: A.frontendIde, places: { code: null, projects }, making: false, github: null, sejOffered: true };
const S0 = { screen: 'ide', ide: null, form: {}, dock: false };
const at = (/** @type {any} */ form, D = D0) => ({ D, S: { ...S0, form } });
/** Each field of what Create asks, held to the schema the feature's input gives it. @param {any} request */
const held = (request) => spec.input.fields.flatMap((/** @type {any} */ f) => problems(f.schema, request[f.name]).map((p) => `${f.name} ${p}`));
/** The press Create carries, and whether it is lit. @param {string} html */
const create = (html) => html.match(/<button[^>]*data-t="project:create"[^>]*>/g) ?? [];
const waitsSaid = (/** @type {string} */ what) => W.waits.said.replace('{what}', what);

test('the feature is Project code\'s own interface decision: registered, served as text and read by the one engine', () => {
  // Every interface feature in the folder is registered, and nothing else is.
  assert.deepEqual(registry.interface.toSorted(), readdirSync(new URL('data/interface/', import.meta.url)).filter((f) => f.endsWith('.feature')).map((f) => 'frontend/data/interface/' + f).sort());
  assert.ok(registry.interface.includes(FILE) && registry.interface.includes(RUN));
  assert.deepEqual(CIRCUIT_FILES.get(`/circuit/agent/${FILE}`), [`agent/${FILE}`, 'text/plain; charset=utf-8']);
  assert.equal(spec.id, 'start-project.v1');
  assert.deepEqual(spec.scenarios.map((/** @type {any} */ s) => s.id), ['one-way-in', 'start-software', 'start-repository', 'bring-markup', 'reuse-saved-page', 'select-shown', 'start-estate', 'name-estate-gaps', 'nothing-converted', 'reopen-estate', 'start-run', 'start-run-ui', 'source-run', 'invalid-run-link', 'name-run-gaps', 'run-reads-nothing', 'start-empty', 'start-language', 'record-purpose', 'reopen-test', 'create-waits', 'start-refused', 'start-departs']);
  assert.deepEqual(spec.input.fields.map((/** @type {any} */ f) => f.name), ['name', 'start', 'capabilities', 'interface', 'repository', 'run', 'language', 'source', 'purpose', 'maker']);
});

test('generated report source is served, and every canonical page clause is bound', () => {
  const {controls,source,application} = A.projectBehavior.interface.experience;
  for (const path of [controls.feature,...source.files]) assert.ok(CIRCUIT_FILES.has('/circuit/'+path),path);
  assert.ok(source.files.includes(application.path.slice('/circuit/'.length)));
  const feature = featureOfGherkin(readFileSync(new URL('../../'+controls.feature,import.meta.url),'utf8')).spec;
  assert.equal(feature.input.contract,'executive-report-page-request.v1');
  assert.equal(feature.providers[0].id,controls.capability);
  assert.deepEqual(behaviorIssues(feature,feature.input.contract),[]);
});

test('run-project.v1 binds the controls, input schema and providers to the registered feature', () => {
  const run = featureOfGherkin(readFileSync(new URL('../' + RUN, import.meta.url), 'utf8')).spec;
  const schema = contracts.get('frontend/contracts/run-project.schema.json');
  assert.deepEqual(CIRCUIT_FILES.get('/circuit/agent/' + RUN), ['agent/' + RUN, 'text/plain; charset=utf-8']);
  assert.ok(CIRCUIT_FILES.has('/circuit/agent/js/run-project.js'));
  assert.ok(CIRCUIT_FILES.has('/circuit/agent/js/report-page.js'));
  assert.ok(CIRCUIT_FILES.has('/circuit/agent/js/request-debug.js'));
  assert.ok(CIRCUIT_FILES.has('/circuit/agent/frontend/contracts/executive-report-page.schema.json'));
  assert.equal(run.id, 'run-project.v1');
  assert.deepEqual(behaviorIssues(run,run.id),[]);
  assert.ok(schema.$id.endsWith('/' + run.input.contract + '.json'));
  assert.deepEqual(schema.required, ['contractId', ...run.input.fields.map((/** @type {any} */ f) => f.name)]);
  const { contractId, ...members } = schema.properties;
  assert.deepEqual(contractId, { const: run.input.contract });
  assert.deepEqual(members, Object.fromEntries(run.input.fields.map((/** @type {any} */ f) => [f.name, f.schema])));
  assert.deepEqual(schema.properties.runId, contracts.get('frontend/contracts/estate-project.schema.json').properties.origin.properties.runId);
  assert.deepEqual(run.outcomes.map((/** @type {any} */ o) => o.id), ['READY','BLOCKED']);
  const uses = Object.fromEntries(run.scenarios.map((/** @type {any} */ sc) => [sc.id, sc.providers]));
  assert.deepEqual(uses, {
    'all-scenarios': ['ide-js','run-reads'],
    'run-experience': ['ide-js','run-reads','explorer-experience'],
    'experience-controls': ['ide-js','explorer-experience','run-reads','sej-editor'],
    'experience-source': ["ide-js","explorer-experience","sej-editor"],
    'standalone-application': ["ide-js","explorer-experience","run-reads","sej-editor"],
    'application-source-tree': ['ide-js','explorer-experience','run-reads','sej-editor'],
    'experience-review': ["ide-js","explorer-experience"],
    'request-experience': ['explorer-experience','run-stream'],
    'automatic-fixtures': ['run-reads','sej-editor'],
    'linked-replay': ['sej-editor'],
    'incomplete-run': ['run-reads','sej-editor'],
    'assemble-page': ['sej-editor','assemble-software'],
    'review-assembler': ['ide-js','assemble-software'],
    'bound-coverage': ['ide-js','sej-editor'],
    'built-page': ['ide-js','run-scenario-circuit'],
    'import-page': ['ide-js','sej-editor'],
    'live-input': ['ide-js','run-scenario-circuit'],
    'working-circuit': ['ide-js','run-scenario-circuit'],
    'live-children': ['run-scenario-circuit','run-stream'],
    'watch-invocation': ['ide-js','run-stream'],
    'inspect-call': ['ide-js','run-stream'],
    'inspect-expressions': ['ide-js','sej-editor','run-stream'],
    'debug-visit': ['ide-js','sej-editor','run-reads'],
    'reopen-request': ['ide-js','run-reads'],
    'report-page': ['ide-js','run-scenario-circuit'],
    'report-fixtures': ['run-reads','sej-editor','estate-circuits'],
    'report-replay': ['run-reads','sej-editor'],
    'report-live': ['run-scenario-circuit','run-stream'],
    'report-result': ['ide-js'],
    'download-report': ['ide-js'],
  });
  assert.deepEqual(new Set(Object.values(uses).flat()), new Set(run.providers.map((/** @type {any} */ p) => p.id)));
});

test('every reviewed behavior binds exact Gherkin clauses to served implementation exports and checks',async () => {
  const text = readFileSync(new URL('../' + RUN,import.meta.url),'utf8');
  const changed = featureOfGherkin(text.replace('I can search, step through the evidence and locate a failure','I can see the result')).spec;
  assert.deepEqual(behaviorIssues(changed,changed.id),['inspect-expressions · then']);
  const {creation} = A.projectBehavior.interface.experience;
  assert.equal(creation.feature,spec.id);
  const scenario = spec.scenarios.find((/** @type {any} */ s)=>s.id === creation.scenario);
  for (const key of ['given','when','then','providers']) assert.deepEqual(scenario[key],creation[key],key);
  for (const [scene,bindings] of Object.entries({...A.projectBehavior,[spec.id]:{[creation.scenario]:creation}})) {
    if (['$schema','interface','consumers'].includes(scene)) continue;
    for (const [id,row] of Object.entries(bindings)) {
      assert.ok(existsSync(new URL(row.proof,import.meta.url)),id+' · '+row.proof);
      for (const ref of row.implementation) {
        const [file,name] = ref.split('#');
        assert.ok(CIRCUIT_FILES.has('/circuit/agent/js/'+file),ref);
        const implementation = await import('../js/'+file);
        assert.equal(typeof implementation[name],'function',id+' · '+ref);
      }
    }
  }
});

test('one-way-in: Project code shows the engineer\'s projects and one New project: its name, what it starts from, and Create', () => {
  const { D, S } = at({}), html = ideChoose(D, S);
  assert.equal(html.match(/data-form="projectName"/g)?.length, 1, 'one name field');
  assert.equal(create(html).length, 1, 'one Create');
  assert.ok(html.includes(W.new) && html.includes(W.starts), 'says New project and what it starts from');
  for (const id of ['software', 'repository', 'estate', 'run', 'empty']) {
    const o = W.start[id];
    assert.match(html, new RegExp(`data-t="start:${id}"`), `offers ${o.word}`);
    assert.ok(html.includes(o.word) && html.includes(o.opens), `${o.word} says where it opens: ${o.opens}`);
  }
  for (const { id, word } of nativeLanguages()) assert.ok(html.includes(`data-t="start:${id}"`) && html.includes(word), `offers ${word}`);
  assert.ok(html.includes(W.start.language.opens), 'and says where a language opens');
  for (const p of projects) assert.match(html, new RegExp(`data-t="project:${p.projectId}"`), `lists ${p.name}`);
  // No second way in: neither the plain form, Build's own, nor the import's section stands beside it.
  assert.doesNotMatch(html, /data-t="(project:new|sej:new)"|data-form="sejName"|class="fk-github"/);
  assert.doesNotMatch(html, new RegExp(B.words.newTitle), 'no New SEJ project beside it');
  // Where Build can't draw a project of the engineer's own, New software is not offered; the other starts are.
  const off = ideChoose({ ...D, sejOffered: false }, S);
  assert.doesNotMatch(off, /data-t="start:software"/);
  assert.match(off, /data-t="start:repository"/);
  assert.match(off, /data-t="start:empty"/);
});

test('start-software: named, New software chosen and how its user reaches it, Create asks for a project that opens in Build', () => {
  const reach = B.interfaces[2].id, { D, S } = at({ projectName: 'orders', start: 'software', sejReach: reach }), html = ideChoose(D, S);
  assert.ok(html.includes(W.reach), 'asks how its user reaches it');
  for (const i of B.interfaces) assert.ok(html.includes(`data-t="sej:reach:${i.id}"`) && html.includes(i.word), `offers ${i.word}`);
  assert.match(html, new RegExp(`data-t="sej:reach:${reach}"[^>]*aria-checked="true"`));
  assert.doesNotMatch(create(html)[0], /disabled/, 'Create is lit');
  assert.equal(startWaits(D, S), null);
  const r = startRequest(D, S);
  assert.deepEqual(r, { name: 'orders', start: 'software', language: null, capabilities: [], interface: reach, repository: null, run: null, source: reach, purpose: 'work', maker: 'person' });
  assert.deepEqual(held(r), []);
  const out = new Set();
  ideTargets(D, S, out);
  for (const t of ['input:project-name', 'start:software', 'start:repository', 'start:empty', 'project:create', ...B.interfaces.map((/** @type {any} */ i) => `sej:reach:${i.id}`)]) assert.ok(out.has(t), `${t} is a target`);
});

test('start-repository: A GitHub repository chosen and its address entered, Create asks for it read into a project named after it', () => {
  const url = 'https://github.com/owner/repo', { D, S } = at({ start: 'repository', repoUrl: url }), html = ideChoose(D, S);
  assert.match(html, /data-form="repoUrl"/);
  assert.match(html, /data-form="repoEntry"/);
  assert.match(html, /data-form="repoReuse"/);
  assert.ok(html.includes(`placeholder="${W.named}"`), 'the name field says it is named after the repository');
  assert.doesNotMatch(create(html)[0], /disabled/);
  const r = startRequest(D, S);
  assert.deepEqual(r, { name: null, start: 'repository', language: null, capabilities: [], interface: null, repository: url, run: null, source: 'owner/repo', purpose: 'work', maker: 'person' });
  assert.deepEqual(held(r), []);
  assert.deepEqual(startRequest(D, { ...S, form: { ...S.form, projectName: 'my-repo' } })?.name, 'my-repo', 'a name typed is the project\'s');
  // What the import says as it reads is said in New project.
  const reading = ideChoose({ ...D, github: { open: true, busy: true, message: 'Reading the public repository…' } }, S);
  assert.match(reading, /role="status"[^>]*>Reading the public repository…/);
  assert.match(create(reading)[0], /disabled/, 'nothing more is pressed while it reads');
});

test('start-empty: named and Empty chosen, Create asks for a project that opens in Transform, for code brought from a conversation', () => {
  const { D, S } = at({ projectName: 'scratch', start: 'empty' }), html = ideChoose(D, S);
  assert.ok(html.includes(W.start.empty.about) && html.includes(W.start.empty.opens));
  const r = startRequest(D, S);
  assert.deepEqual(r, { name: 'scratch', start: 'empty', language: null, capabilities: [], interface: null, repository: null, run: null, source: null, purpose: 'work', maker: 'person' });
  assert.deepEqual(held(r), []);
});

test('start-language: named and a language chosen, Create asks for a project whose first files it writes, and that opens in the code workspace', () => {
  for (const { id, word } of nativeLanguages()) {
    const { D, S } = at({ projectName: 'Order desk', start: id }), html = ideChoose(D, S);
    assert.ok(html.includes(word) && html.includes(W.start.language.about.replace('{language}', word)));
    assert.doesNotMatch(create(html)[0], /disabled/, 'Create is lit');
    const r = startRequest(D, S);
    assert.deepEqual(r, { name: 'Order desk', start: 'empty', language: id, capabilities: [], interface: null, repository: null, run: null, source: id, purpose: 'work', maker: 'person' });
    assert.deepEqual(held(r), []);
    const files = newNativeFiles('5c29a2a8-96dc-4b6b-a1e6-aa71a0de4f10', id, 'Order desk'), { build, native, code } = projectFilesOf(files);
    assert.deepEqual([build, native], [null, { language: id, named: 'Order desk' }], 'its manifest names its language, and is never Build\'s');
    assert.equal(Object.keys(code).length, Object.keys(files).length - 1, 'and is no file of the engineer\'s');
  }
});

// @capability:find-project.v1 @scenario:group-by-language
test('group-by-language: projects started in a language stand in a group of their own, each saying which, apart from the empty ones', async () => {
  await finds();
  const made = [...nativeLanguages().map(({ id }) => ({ projectId: id, name: `In ${id}`, start: 'empty', source: id })), { projectId: 'none', name: 'No code yet', start: 'empty', source: null }]
    .map((p) => ({ ...p, purpose: 'work', draftOf: null, archived: false, opening: null, updatedAt: new Date().toISOString() }));
  const answer = found(made);
  assert.deepEqual(problems(schemaOf('found-projects.v1')?.schema, answer), []);
  assert.deepEqual(answer.groups.map((/** @type {any} */ g) => [g.id, g.projects.length]), [['language', nativeLanguages().length], ['empty', 1]]);
  const html = projectListHtml(made);
  for (const { word } of nativeLanguages()) assert.ok(html.includes(word), word);
});

test('start-run: named, A run chosen and its id entered, Create asks for the run\'s capabilities converted into one project', () => {
  const run = '47acf817-a698-445a-af1c-21ec42108ed4';
  const { D, S } = at({ projectName: 'MSFT executive report', start: 'run', runId: ' ' + run + ' ' }), html = ideChoose(D, S);
  assert.match(html, /data-form="runId"/, 'asks for the run\'s id');
  assert.ok(html.includes(W.start.run.word) && html.includes(W.start.run.opens) && html.includes(W.start.run.about));
  assert.doesNotMatch(create(html)[0], /disabled/, 'Create is lit');
  assert.equal(startWaits(D, S), null);
  const r = startRequest(D, S);
  assert.deepEqual(r, { name: 'MSFT executive report', start: 'run', language: null, capabilities: [], interface: null, repository: null, run, source: '47acf817', purpose: 'work', maker: 'person' });
  assert.deepEqual(held(r), []);
  const out = new Set();
  ideTargets(D, S, out);
  assert.ok(out.has('start:run') && out.has('project:create'));
});

test('start-run-ui: an Explorer link and a bare ID select the same run, with an independent choice to open Build', () => {
  const run = '47acf817-a698-445a-af1c-21ec42108ed4';
  const link = 'https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=request-capability-from-objective-v3&run=' + run + '&look=estate&at=observe&n=1';
  for (const runId of [run, ' ' + link + ' ', '/circuit/explorer?run=' + run, '/circuit/experience?run='+run+'&agent=open']) {
    const { D, S } = at({ projectName: 'MSFT Executive Report UI', start: 'run', runId, runUi: true });
    const r = startRequest(D, S);
    assert.deepEqual(r, { name: S.form.projectName, start: 'run', language: null, capabilities: [], interface: 'ui', repository: null, run, source: '47acf817', purpose: 'work', maker: 'person' });
    assert.deepEqual(held(r), []);
    const html = ideChoose(D, S);
    assert.match(html, /data-form="runUi" checked/);
    assert.ok(html.includes(W.start.software.opens) && html.includes(W.runUi));
    assert.match(ideChoose({ ...D, making: true }, S), /data-form="runUi" checked disabled/);
    assert.match(ideChoose({ ...D, making: 'RUN_NOT_READ' }, S), /data-form="runUi" checked/);
    const off = { ...D, sejOffered: false };
    assert.doesNotMatch(ideChoose(off, S), /data-form="runUi"/);
    assert.equal(startRequest(off, S)?.interface, null);
    assert.equal(startRequest(D, { ...S, form: { ...S.form, start: 'empty' } })?.interface, null);
    assert.equal(startRequest(D, { ...S, form: { ...S.form, runUi: false, sejReach: 'ui' } })?.interface, null);
  }
});

test('invalid-run-link: do not select an ambiguous run or use a different route as a run', () => {
  for (const runId of ['/circuit/explorer?capability=12345678', '/circuit/explorer?run=12345678&run=abcdefgh',
    '/circuit/explorer?run=1234567', '/circuit/explorer?run=12345678%2Fother', '/circuit/agent?run=12345678',
    'javascript:/circuit/explorer?run=12345678', 'https://example.com/circuit/explorer#run=12345678']) {
    const { D, S } = at({ projectName: 'report', start: 'run', runId, runUi: true });
    assert.equal(startRequest(D, S), null, runId);
    assert.equal(startWaits(D, S), W.waits.run);
    assert.match(create(ideChoose(D, S))[0], /disabled/);
  }
});

test('create-waits: while New project leaves something unsaid, Create stays unlit and says beside it what it waits for', () => {
  const cases = [
    [{}, W.waits.start],
    [{ start: 'software', sejReach: B.interfaces[0].id }, W.waits.name],
    [{ projectName: 'orders', start: 'software' }, W.waits.reach],
    [{ start: 'repository' }, W.waits.repository],
    [{ start: 'empty', projectName: '   ' }, W.waits.name],
    [{ start: 'run' }, W.waits.name],
    [{ start: 'run', projectName: 'report' }, W.waits.run],
    [{ start: 'run', projectName: 'report', runId: 'not a run id!' }, W.waits.run],
  ];
  for (const [form, what] of cases) {
    const { D, S } = at(form), html = ideChoose(D, S);
    assert.equal(startWaits(D, S), what, JSON.stringify(form));
    assert.equal(startRequest(D, S), null, `nothing is asked: ${JSON.stringify(form)}`);
    assert.match(create(html)[0], /disabled/, `Create is unlit: ${JSON.stringify(form)}`);
    assert.ok(html.includes(waitsSaid(what)), `says ${waitsSaid(what)}`);
    const out = new Set();
    ideTargets(D, S, out);
    assert.ok(!out.has('project:create'), 'an unlit Create is no target');
  }
  // New software is no start where Build can't draw a project of the engineer's own.
  const off = at({ projectName: 'orders', start: 'software', sejReach: B.interfaces[0].id }, { ...D0, sejOffered: false });
  assert.equal(startWaits(off.D, off.S), W.waits.start);
});

test('start-refused: identity refused the project, New project says why, keeps what was typed and offers Make it again', () => {
  const form = { projectName: 'orders', start: 'empty' }, { S } = at(form), D = { ...D0, making: 'PROJECT_NOT_CREATED' }, html = ideChoose(D, S);
  assert.ok(html.includes(W.refused.replace('{code}', 'PROJECT_NOT_CREATED')), 'says why');
  assert.match(html, /data-form="projectName" value="orders"/, 'keeps what was typed');
  assert.ok(create(html)[0] && html.includes(W.again), 'offers Make it again');
  assert.doesNotMatch(create(html)[0], /disabled/);
  // While it is being made, nothing is pressed twice.
  const busy = ideChoose({ ...D0, making: true }, S);
  assert.match(create(busy)[0], /disabled/);
  assert.ok(busy.includes(W.creating));
});
