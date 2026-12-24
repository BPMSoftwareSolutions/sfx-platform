// Run a saved page through the same Build presses, frame entry and host as the live workspace.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { projectExperience, projectFilesOf, buildOpened, buildChanges } from '../js/project-experience.js';
import { initial, namedBuild, apply, shellHtml, previewFrames } from '../js/resolution-view.js';
import { buildType, buildPress, buildFiles, buildKeptFiles, buildData, workOf, worldOf, generationOf } from '../js/build.js';
import { sha256, canonical } from '../../sej/js/declaration.js';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { openBuildPage } from '../../kernel/js/build-page.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import K from '../../kernel/data/kernel.json' with { type: 'json' };

const file = 'frontend/data/interface/run-page.v1.feature';
const spec = featureOfGherkin(readFileSync(new URL('../' + file, import.meta.url), 'utf8')).spec;
const id = 'p-page';
const project = code => projectExperience({ id, name: 'Greeting', glyph: 'cube', entry: null, code, from: null, build: projectFilesOf(code).build });
const feature = `@capability:morning
Feature: Show Good morning!
  As a visitor
  I want to see a greeting when the page opens
  So that I know the page is ready.

  Show one heading with the text "Good morning!".

  Background:
    Given the input morning-request.v1
      | field  | type   | what it is           | schema                                                       |
      | region | string | The greeting area.   | {"type":"string","const":"greeting"}                         |
      | view   | array  | The page heading.    | {"type":"array","const":[{"tag":"h1","text":"Good morning!"}]} |
    When the visitor opens the page
    Then it ends at one of its outcomes in morning-result.v1
      | outcome   | classification | what it means                 | decided by      |
      | GREETED   | success        | Good morning!                 | show.drawn is 1 |
      | NO_REGION | failure        | The greeting area is missing. | show.drawn is 0 |
    And it calls its providers
      | step | provider | kind     | takes        | spec   | what it is asked for                        |
      | show | embody   | platform | region, view | embody | Draw the heading in the greeting area.     |

  @scenario:show-greeting @providers:embody
  Scenario: Read the greeting
    Given the page has a greeting area
    When I open the page
    Then I see "Good morning!" once as a heading

  @scenario:missing-region @providers:embody
  Scenario: Detect a missing greeting area
    Given the page has no greeting area
    When I open the page
    Then the project reports NO_REGION
`;

// Generate the entry from a feature and qualify it once. Retain the files alone.
function assembled(text) {
  const D = project({ 'project.json': JSON.stringify({ project: id, interface: 'ui', files: [] }) });
  let s = namedBuild(D, initial(D, D.start), id, 'ui');
  const press = cmd => { s = buildPress(D, s, cmd); };
  const type = (field, value) => { s = buildType(D, s, 'input:build-' + field, value); };
  press('create');
  press('feature');
  type('feature', text);
  press('format');
  const host = K.hosts.find(h => h.id === 'embody');
  const request = structuredClone(host.request.oneOf.find(r => r.required.includes('view')));
  const answer = structuredClone(host.answer.oneOf.find(r => r.required.includes('drawn')));
  const fields = s.build.spec.input.fields;
  const given = Object.fromEntries(fields.map(f => [f.name, f.schema.const]));
  for (const f of fields) Object.assign(request.properties[f.name], f.schema);
  answer.properties.drawn.maximum = 1;
  D.ports = [{ id: host.id, request, answer }];
  press('stage:bind');
  const src = Object.values(worldOf(D, workOf(s.build)))[0];
  D.build.run = { given, answers: { show: { drawn: 1, digest: sha256(canonical(given.view)) } } };
  press('generate');
  generationOf(D, src).fixtures.forEach((f, i) => type('fixture:' + i, f.expect.outcome));
  press('keep');
  press('run-fixtures');
  assert.equal(buildData(D, s).held, 2);
  press('assemble');
  return Object.fromEntries(Object.values(buildFiles(D, s)).map(f => [f.path, f.text]));
}
const files = assembled(feature);
function reopen(code = files) {
  const D = project(code);
  const s = buildOpened(D, initial(D, D.start), code, () => assert.fail('Missing build'));
  return { D, s };
}
// Only the DOM operations used by this case. The real host creates the heading and answers the circuit.
const element = localName => ({
  localName, attributes: [], childNodes: [], addEventListener() {},
  append(n) { this.childNodes.push(n); }, appendChild(n) { this.append(n); },
});
const documentOf = () => ({ body: element('body'), createElement: element });

test('reopen-page: the saved build offers Run without making a new observation or writing to the project', () => {
  assert.deepEqual(CIRCUIT_FILES.get('/circuit/agent/' + file), ['agent/' + file, 'text/plain; charset=utf-8']);
  assert.deepEqual(spec.scenarios.map(sc => sc.id), ['reopen-page', 'preview-page', 'watch-page', 'changed-page', 'unsupported-page']);
  const { D, s } = reopen();
  const data = buildData(D, s);
  assert.equal(data.built, true);
  assert.deepEqual([data.ran, data.held, data.results, data.run], [false, 0, [], null]);
  const html = shellHtml(D, s);
  assert.equal(html.match(/data-t="build:run"/g)?.length, 1);
  assert.doesNotMatch(html, /class="sr-preview"/);
  const started = apply(D, s, 'build:run');
  assert.deepEqual(buildChanges(D, started, buildChanges(D, s, null).kept).changed, {});
  assert.deepEqual(buildKeptFiles(D, started), buildKeptFiles(D, s));
});

test('preview-page: Run draws the assembled heading without the selected fixture’s recorded failure', async () => {
  const { D, s } = reopen();
  const selected = { ...s, build: { ...s.build, fixture: 'NO_REGION' } };
  const x = apply(D, selected, 'build:run'), page = x.build.preview.page;
  assert.match(shellHtml(D, x), /class="sr-preview"/);
  assert.equal(page.source, files['circuits/morning.sej.json']);
  assert.doesNotMatch(JSON.stringify(page), /"answers"\s*:\s*\{/);
  const doc = documentOf(), result = await openBuildPage(page, doc);
  assert.equal(result.outcome, 'GREETED');
  const [root] = doc.body.childNodes;
  assert.deepEqual(root.childNodes.map(n => [n.localName, n.textContent]), [['h1', 'Good morning!']]);
  const done = { ...x, build: { ...x.build, preview: { ...x.build.preview, result } } };
  assert.equal(buildData(D, done).ran, false);
  assert.match(shellHtml(D, done), /node-page · show · GREETED/);
  const back = apply(D, done, 'ide:open:features/morning.feature');
  assert.doesNotMatch(shellHtml(D, back), /class="sr-preview"/);
  assert.equal(apply(D, back, 'build:preview').build.preview.page, page);
  assert.notEqual(apply(D, done, 'build:run').build.preview.page, page);
  assert.equal(apply(D, done, 'build:close-preview').build.preview, null);
});

test('watch-page: the active call precedes the draw and its return precedes the outcome on that same run', async () => {
  const { D, s } = reopen();
  let x = apply(D, s, 'build:run');
  const page = x.build.preview.page, doc = documentOf(), observed = [], route = [];
  const result = await openBuildPage(page, doc, async progress => {
    observed.push([progress.phase, doc.body.childNodes.length]);
    for (const trace of previewFrames(D, x, progress)) {
      x = { ...x, build: { ...x.build, preview: { ...x.build.preview, trace } } };
      const html = shellHtml(D, x);
      assert.match(html, /aria-current="step"/);
      assert.ok(html.includes(trace.text));
      assert.ok(!html.includes(D.surface.workspace.words.noStep));
      assert.doesNotMatch(html, /<g class="[^"]*is-lit[^"]*"[^>]*data-t="build:part:variant:/);
      // The same wire runs from provider to slot, traversed backwards on the way out.
      if ([trace.from, trace.t].includes('provider:embody') && [trace.from, trace.t].includes('slot:morning-show')) {
        assert.match(html, /is-flowing[^>]+data-from="provider-1-1" data-to="call-1"/);
        assert.equal(html.includes('is-reversed'), progress.phase === 'call');
      }
      assert.equal(buildData(D, x).run, null);
      route.push(trace.t);
    }
  });
  assert.deepEqual(observed, [['input', 0], ['call', 0], ['answer', 1]]);
  assert.deepEqual(route.filter((t, i) => t !== route[i - 1]), [
    'given', 'event', 'operation:show', 'slot:morning-show', 'provider:embody', 'kernel:node-page',
    'provider:embody', 'slot:morning-show', 'operation:show',
  ]);
  const done = { ...x, build: { ...x.build, preview: { page, front: true, result } } };
  const html = shellHtml(D, done);
  assert.match(html, /<g class="[^"]*is-lit[^"]*"[^>]*data-t="build:part:variant:GREETED"/);
  assert.doesNotMatch(html, /aria-current="step"|is-flowing/);
  assert.equal(buildData(D, done).held, 0);
  assert.deepEqual(previewFrames(D, done, { phase: 'input' }), []);
});

test('changed-page: changed or missing bytes and a refused edit cannot run the previous revision', async () => {
  for (const name of Object.keys(files).filter(p => p !== 'project.json')) {
    const { D, s } = reopen({ ...files, [name]: files[name] + ' ' });
    assert.equal(buildData(D, s).built, false, name);
    assert.doesNotMatch(shellHtml(D, s), /data-t="build:run"/);
    assert.ok(!apply(D, s, 'build:run').build.preview);
  }
  const missing = { ...files };
  delete missing['circuits/morning.sej.json'];
  const m = reopen(missing);
  assert.equal(buildData(m.D, m.s).built, false);
  const { D, s } = reopen();
  const running = apply(D, s, 'build:run');
  const edit = buildType(D, running, 'input:build-feature', 'Not a feature');
  assert.ok(!apply(D, edit, 'build:run').build.preview);
  const page = running.build.preview.page;
  await assert.rejects(openBuildPage({ ...page, source: page.source + ' ' }, documentOf()), /digest/);
});

test('unsupported-page: other hosts and executable markup cannot stand in for the application', async () => {
  const { D, s } = reopen();
  const page = apply(D, s, 'build:run').build.preview.page;
  const doc = documentOf();
  assert.deepEqual(await openBuildPage({ ...page, bindings: [] }, doc), { unsupported: true });
  for (const tag of ['script', 'iframe']) {
    const unsafe = reopen(assembled(feature.replace('"tag":"h1"', '"tag":"' + tag + '"')));
    await assert.rejects(openBuildPage(apply(unsafe.D, unsafe.s, 'build:run').build.preview.page, doc), /Invalid view/);
  }
  assert.deepEqual(doc.body.childNodes, []);
});
