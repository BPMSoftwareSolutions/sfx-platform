// @ts-check
// Start a project in Project code (frontend/data/interface/start-project.v1.feature), held scenario by scenario: with no project chosen,
// Project code shows the engineer's projects and one New project — its name, what it starts from (new software, a public GitHub
// repository, or empty), where each start opens, and one Create that stays unlit and says what it waits for. What Create asks is the
// feature's own input (project-start-request.v1), each field held to the schema the feature gives it.
// node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/start-project.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { W as A } from '../js/data.js';
import { problems } from '../../contract-check.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { ideChoose, ideTargets, startRequest, startWaits } from '../js/ide.js';
import registry from '../registry.json' with { type: 'json' };

const FILE = 'frontend/data/interface/start-project.v1.feature';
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
  assert.deepEqual(registry.interface, [FILE, 'frontend/data/interface/run-page.v1.feature', 'frontend/data/interface/view-project-file.v1.feature']);
  assert.deepEqual(CIRCUIT_FILES.get(`/circuit/agent/${FILE}`), [`agent/${FILE}`, 'text/plain; charset=utf-8']);
  assert.equal(spec.id, 'start-project.v1');
  assert.deepEqual(spec.scenarios.map((/** @type {any} */ s) => s.id), ['one-way-in', 'start-software', 'start-repository', 'select-shown', 'start-estate', 'name-estate-gaps', 'nothing-converted', 'reopen-estate', 'start-run', 'name-run-gaps', 'run-reads-nothing', 'start-empty', 'create-waits', 'start-refused']);
  assert.deepEqual(spec.input.fields.map((/** @type {any} */ f) => f.name), ['name', 'start', 'capabilities', 'interface', 'repository', 'run']);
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
  assert.deepEqual(r, { name: 'orders', start: 'software', capabilities: [], interface: reach, repository: null, run: null });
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
  assert.deepEqual(r, { name: null, start: 'repository', capabilities: [], interface: null, repository: url, run: null });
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
  assert.deepEqual(r, { name: 'scratch', start: 'empty', capabilities: [], interface: null, repository: null, run: null });
  assert.deepEqual(held(r), []);
});

test('start-run: named, A run chosen and its id entered, Create asks for the run\'s capabilities converted into one project', () => {
  const run = '47acf817-a698-445a-af1c-21ec42108ed4';
  const { D, S } = at({ projectName: 'MSFT executive report', start: 'run', runId: ' ' + run + ' ' }), html = ideChoose(D, S);
  assert.match(html, /data-form="runId"/, 'asks for the run\'s id');
  assert.ok(html.includes(W.start.run.word) && html.includes(W.start.run.opens) && html.includes(W.start.run.about));
  assert.doesNotMatch(create(html)[0], /disabled/, 'Create is lit');
  assert.equal(startWaits(D, S), null);
  const r = startRequest(D, S);
  assert.deepEqual(r, { name: 'MSFT executive report', start: 'run', capabilities: [], interface: null, repository: null, run });
  assert.deepEqual(held(r), []);
  const out = new Set();
  ideTargets(D, S, out);
  assert.ok(out.has('start:run') && out.has('project:create'));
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
