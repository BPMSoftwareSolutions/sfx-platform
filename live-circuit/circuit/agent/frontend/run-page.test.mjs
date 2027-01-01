// Run a saved page through the same Build presses, frame entry and host as the live workspace.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { projectExperience, projectFilesOf, buildOpened, buildChanges, assemblePageFiles } from '../js/project-experience.js';
import { buildPort, providerOf, pageResult, pageAnswer, pageAdmission, runRequest } from '../js/page-provider.js';
import { started } from '../../workbench/js/runs.js';
import { initial, namedBuild, apply, shellHtml, previewFrames, drawnOf, arrangedOf, editorShortcuts } from '../js/resolution-view.js';
import { reopenBuild, reopenProject, buildProject } from '../js/build.js';
import { explorerHtml } from '../js/editor.js';
import { buildType, buildPress, buildFeaturePath, buildFiles, buildKeptFiles, buildData, workOf, worldOf, generationOf } from '../js/build.js';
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
  D.build.run = { given, answers: { show: { drawn: 1, digest: sha256(canonical(given.view)) } } };
  press('stage:bind');
  const src = Object.values(worldOf(D, workOf(s.build)))[0];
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

test('open-project: the first drawing and the file drawing have the same source links', () => {
  const { D, s } = reopen();
  const first = shellHtml(D, s), before = buildKeptFiles(D, s);
  assert.match(first, /aria-pressed="true" data-t="ide:json"/);
  assert.ok(s.ide.tabs.includes('features/morning.feature'));
  const clicked = apply(D, s, 'build:part:field:region');
  assert.equal(clicked.ide.file, 'circuits/morning.sej.json');
  assert.equal(clicked.ide.source.site.property, 'given[0].name');
  assert.ok(shellHtml(D, clicked).includes('<mark class="ed-key">'));
  const graph = apply(D, clicked, 'ide:circuit'), html = shellHtml(D, graph);
  assert.equal(html.match(/data-drawing="/g).length, 1);
  const parts = new Set([...html.matchAll(/data-t="ide:source:([^"]+)"/g)].map(m => m[1]));
  assert.ok(parts.has('provider:embody') && parts.has('field:region') && parts.has('variant:GREETED'));
  for (const part of parts) {
    assert.ok(first.includes('data-t="build:part:' + part + '"'), part);
    const fromStart = apply(D, s, 'build:part:' + part);
    assert.deepEqual(fromStart.ide.source, apply(D, graph, 'ide:source:' + part).ide.source, part);
    assert.deepEqual(buildKeptFiles(D, fromStart), before);
    assert.equal(buildData(D, fromStart).ran, false);
  }
  assert.match(first, /data-t="build:part:fixture:/);
});

test('editor-shortcuts: navigate, debug a saved build and inspect a different component without moving the pause', () => {
  const { D,s } = reopen(), before = buildKeptFiles(D,s), file = 'circuits/morning.sej.json';
  const opened = apply(D,s,'ide:open:' + file), text = before[file];
  const actions = (state, offset) => editorShortcuts(D,state,file,offset).commands;
  const pick = (state,offset,label) => {
    const command = actions(state,offset).find(c => c.label === label);
    assert.ok(command?.action,label);
    return apply(D,state,command.action);
  };
  const show = text.indexOf('"show"'), region = text.indexOf('"region"'), outcome = text.indexOf('"GREETED"');
  assert.ok(show > 0 && region > 0 && outcome > 0);
  assert.ok(actions(opened,show).some(c=>c.action==='ide:point:show' && c.key==='F9'));
  const fromDrawing = editorShortcuts(D,opened,'',-1,'operation:show');
  assert.equal(fromDrawing.path,file);
  assert.equal(fromDrawing.commands.find(c=>c.key==='F9').action,'ide:point:show');
  assert.ok(!actions(opened,outcome).some(c=>c.key==='F9'));
  const armed = pick(opened,show,'Set breakpoint');
  assert.deepEqual(armed.ide.points[file],{show:{}});
  assert.match(shellHtml(D,armed),/Remove breakpoint · show/);
  assert.equal(armed.ide.frames.length,0);
  const paused = pick(armed,show,'Debug file');
  assert.equal(paused.ide.hit?.step,'show',paused.ide.message);
  assert.match(shellHtml(D,paused),/ide:resume/);
  const watching = apply(D,paused,'lay:tab:circuit');
  assert.match(shellHtml(D,watching),/aria-current="step"[^>]*data-t="build:part:operation:show"/);
  assert.match(shellHtml(D,watching),/Paused · show/);
  assert.doesNotMatch(shellHtml(D,watching),/No step has run yet/);
  const graph = pick(paused,region,'Go to circuit component');
  assert.equal(graph.ide.source.part,'field:region');
  assert.equal(graph.ide.diagram,file);
  assert.equal(graph.ide.frames,paused.ide.frames);
  assert.match(shellHtml(D,graph), /aria-current="step"[^>]*data-t="ide:source:operation:show"/);
  const back = apply(D,graph,'ide:source:field:region');
  assert.equal(back.ide.source.site.property,'given[0].name');
  const resumed = pick(back,show,'Continue');
  assert.equal(resumed.ide.result.holds,true);
  const completed = shellHtml(D,apply(D,resumed,'lay:tab:circuit'));
  assert.match(completed,/<g class="[^"]*is-lit[^"]*"[^>]*data-t="build:part:variant:GREETED"/);
  assert.match(completed,/node-page · GREETED/);
  assert.equal(apply(D,resumed,'build:run-fixtures').ide.result,null);
  const clear = pick(resumed,show,'Remove breakpoint');
  assert.deepEqual(clear.ide.points,opened.ide.points);
  assert.deepEqual(buildKeptFiles(D,clear),before);
  const ref = text.indexOf('"show.drawn"');
  assert.ok(ref > 0);
  const definition = pick(clear,ref,'Go to definition');
  assert.equal(definition.ide.source.site.property,'steps[0].name');
  const refs = pick(definition,show,'Go to references');
  assert.equal(refs.ide.source.uses.length,2);
  assert.match(apply(D,refs,'ide:use:next').ide.source.site.property,/outcomes\[1\]/);
});

test('recompile-project: local operations and whole expressions survive both reopen paths and subsequent feature edits', () => {
  const path = 'circuits/morning.sej.json';
  const saved = JSON.parse(files[path]);
  const call = saved.steps[0], expression = { op: 'let', bindings: {}, body: call.expression };
  saved.steps = [{ name: 'prepare', expression }, { name: 'check', expression },
    { ...call, expression }, { name: 'finish', expression }, { name: 'answer', expression }];
  const code = { ...files, [path]: JSON.stringify(saved, null, 2) };
  const { D, s } = reopen(code);
  const first = shellHtml(D, s);
  assert.ok(first.includes('data-t="build:part:operation:answer"'));
  const next = apply(D, s, 'build:part:operation:answer');
  assert.equal(next.ide.source.site.property, 'steps[4].name');
  assert.ok(shellHtml(D, next).includes('<mark class="ed-key">'));
  assert.deepEqual(buildFiles(D, next)[path].value.steps, saved.steps);
  const kept = buildKeptFiles(D, next);
  for (const b of [reopenBuild(D, kept), reopenProject(D, buildProject(D, next), false, kept)]) {
    const edited = buildType(D, { ...next, build: b }, 'build-feature', b.feature.replace('Show Good morning!', 'Show the greeting'));
    assert.notEqual(edited.build.spec.title, b.spec.title);
    assert.equal(buildData(D, edited).sync.inSync, true);
    assert.deepEqual(worldOf(D, workOf(edited.build)).morning.steps, saved.steps);
    assert.deepEqual(JSON.parse(buildKeptFiles(D, edited)[path]).steps, saved.steps);
    const steps = (x) => worldOf(D, workOf(x.build)).morning.steps, type = (x, text) => buildType(D, x, 'build-feature', text), text = edited.build.feature;
    // A row given a new name takes along what was written for its operation, and gives it back with its old name.
    const renamed = type(edited, text.replace(/\bshow\b/g, 'present'));
    assert.equal(buildData(D, renamed).refused, null);
    assert.deepEqual(steps(renamed), saved.steps.map((x) => (x.name === 'show' ? { ...x, name: 'present' } : x)));
    assert.deepEqual(steps(type(renamed, text)), saved.steps);
    // A row taken away takes its operation out at once; put back, what was written for it stands where it stood.
    const row = text.split('\n').find((x) => /^\s*\|\s*show\s*\|/.test(x)), other = row.replace('show', 'other');
    const two = type(edited, text.replace(row, row + '\n' + other)), one = type(two, text.replace(row, other));
    assert.deepEqual(steps(one).map((x) => x.name), ['prepare', 'check', 'other', 'finish', 'answer']);
    assert.ok(shellHtml(D, apply(D, one, 'build:open:' + buildFeaturePath(D, one.build))).includes('Put its row back'));
    assert.deepEqual(steps(type(two, text)), saved.steps);
    assert.deepEqual(steps(type(one, text.replace(row, row + '\n' + other))), steps(two));
    // A feature that doesn't compile names the line and leaves the circuit as it last compiled.
    const broken = type(edited, text.replace(row, row.replace(/\|\s*$/, '')));
    assert.ok(buildData(D, broken).refused.line);
    assert.deepEqual(steps(broken), saved.steps);
    assert.deepEqual(buildChanges(D, broken, buildChanges(D, edited, null).kept).changed, {});
  }
  assert.deepEqual(buildChanges(D, next, buildChanges(D, s, null).kept).changed, {});
  assert.equal(buildData(D, next).ran, false);
});

test('open-source: empty and source-only projects report what is available', () => {
  for (const code of [{}, { 'src/main.ts': 'export const ready = true;' }]) {
    const D = project(code), s = initial(D, D.start);
    const html = shellHtml(D, apply(D, s, 'lay:peek:explorer'));
    const W = D.surface.workspace.words;
    assert.ok(html.includes(code['src/main.ts'] ? 'src/main.ts' : W.emptyProject));
    assert.equal(html.includes(W.pending), !!code['src/main.ts']);
    assert.doesNotMatch(html, /data-t="ide:circuit"|data-drawing="editor-/);
  }
  // A new project holds its manifest alone until its first file.
  const { D, s } = reopen(), all = buildFiles(D, s), manifest = Object.keys(all).find((p) => !p.includes('/')), empty = D.surface.workspace.words.emptyProject;
  const { project: doc, edits } = D.surface.workspace.paths, own = (/** @type {string} */ path) => ({ ...all[manifest], path });
  for (const paths of [[], [doc, `${edits}/bind.json`]])
    assert.ok(explorerHtml(D, s.ide, Object.fromEntries([[manifest, all[manifest]], ...paths.map((p) => [p, own(p)])])).includes(empty));
  assert.ok(!explorerHtml(D, s.ide, all).includes(empty));
});

test('inspect-declaration: a rule opens in place and unreadable SEJ keeps its original text', () => {
  const rule = 'rules/local.sej.json', invalid = 'rules/incomplete.sej.json';
  const { D, s } = reopen({ ...files, [rule]: files['circuits/morning.sej.json'], [invalid]: '{' });
  const graph = apply(D, apply(D, s, 'ide:open:' + rule), 'ide:circuit');
  const at = apply(D, graph, 'ide:source:provider:embody');
  assert.equal(at.ide.source.file, rule);
  assert.equal(at.ide.source.site.property, 'steps[0].provider');
  assert.deepEqual(buildKeptFiles(D, at), buildKeptFiles(D, s));
  const editor = apply(D, at, 'ide:open:' + invalid);
  assert.equal(apply(D, editor, 'ide:circuit'), editor);
  assert.ok(shellHtml(D, editor).includes(D.surface.workspace.words.noCircuit));
});

test('inspect-declaration: a retained estate document resolves bindings by port and keeps compound field types', () => {
  const path = 'estate/price.sej.json';
  const { document } = JSON.parse(readFileSync(new URL('../../../../tools/estate-engineering/two-turn-route/inputs/evidence/ev2-document.json', import.meta.url), 'utf8'));
  const sc = document.scenarios[0];
  const fields = document.contracts.find(c => c.id === sc.inputContract).schema.properties;
  const [a, b] = Object.keys(fields);
  fields[a].type = ['string', 'null'];
  fields[b].type = ['number', 'string'];
  document.scenarios.push({ ...sc, scenarioId: sc.scenarioId + '-second', root: false });
  const { D, s } = reopen({ ...files, [path]: JSON.stringify(document, null, 2) });
  const open = apply(D, s, 'ide:open:' + path);
  const tree = apply(D, open, 'ide:folder:' + path);
  const select = 'ide:locate:' + encodeURIComponent(path) + ':1/event';
  assert.ok(shellHtml(D, tree).includes('data-t="' + select + '"'));
  const second = apply(D, apply(D, tree, select), 'ide:circuit');
  assert.equal(apply(D, second, 'ide:source:given').ide.source.site.property, 'scenarios[1].inputContract');
  const graph = apply(D, open, 'ide:circuit');
  const html = shellHtml(D, graph);
  for (const name of [a, b]) {
    assert.ok(html.includes('data-t="ide:source:field:' + name + '"'));
    const selected = apply(D, graph, 'ide:source:field:' + name);
    assert.equal(selected.ide.source.site.property, 'contracts[1].schema.properties.' + name);
    assert.equal(selected.ide.source.file, path);
  }
  for (const [i, op] of sc.operations.entries()) {
    const j = sc.portBindings.findIndex(p => p.portId === op.portId);
    const binding = sc.portBindings[j];
    const part = 'provider:' + (binding.configuration?.providerId || binding.platformCapabilityId);
    const provider = apply(D, graph, 'ide:source:' + part);
    const operation = apply(D, graph, 'ide:source:operation:' + (op.operationId ?? op.portId));
    assert.ok(provider.ide.source.uses.some(u => u.step === (op.operationId ?? op.portId) &&
      u.property.startsWith('scenarios[0].portBindings[' + j + '].')));
    assert.equal(operation.ide.source.site.property, 'scenarios[0].operations[' + i + '].' + (op.operationId ? 'operationId' : 'portId'));
  }
});

test('explore-sej: extra project files are visible in Explorer without becoming build outputs', () => {
  const path = 'providers/local/morning.sej.json';
  const { D, s } = reopen({ ...files, [path]: files['circuits/morning.sej.json'] });
  const before = buildKeptFiles(D, s);
  const opened = apply(D, s, 'ide:open:' + path);
  const tree = apply(D, opened, 'ide:folder:' + path);
  const cmd = 'ide:locate:' + encodeURIComponent(path) + ':then';
  const html = shellHtml(D, tree);
  assert.ok(html.includes('data-t="' + cmd + '"'));
  const at = apply(D, tree, cmd);
  assert.equal(at.ide.source.site.property, 'outcomes');
  assert.ok(shellHtml(D, at).includes('<mark class="ed-key">'));
  assert.equal(Object.hasOwn(before, path), false);
  assert.deepEqual(buildKeptFiles(D, at), before);
});
test('view-circuit: a built file switches in place without executing or changing the saved Build', () => {
  const { D, s } = reopen();
  const file = Object.values(buildFiles(D, s)).find(f => f.kind === 'circuit');
  const editor = apply(D, s, 'ide:open:' + file.path);
  assert.match(shellHtml(D, editor), /aria-pressed="true" data-t="ide:json"/);
  const graph = apply(D, editor, 'ide:circuit');
  assert.match(shellHtml(D, graph), new RegExp('data-drawing="editor-' + file.digest + '"'));
  assert.equal(graph.build, editor.build);
  assert.equal(graph.ide.tabs, editor.ide.tabs);
  assert.equal(shellHtml(D, apply(D, graph, 'ide:json')), shellHtml(D, editor));
  const targets = new Set([...shellHtml(D, graph).matchAll(/data-t="ide:source:([^"]+)"/g)].map(m => m[1]));
  for (const name of ['given','field:region','event','slot:morning-show','provider:embody','operation:show','then','variant:GREETED','observe'])
    assert.ok(targets.has(name), name + ' missing from ' + [...targets].join(', '));
  for (const part of targets) {
    const located = apply(D, graph, 'ide:source:' + part);
    assert.equal(located.ide.diagram, null, part);
    assert.equal(located.build, editor.build);
    assert.ok(located.ide.source.site, part);
  }
  const provider = apply(D, graph, 'ide:source:provider:embody');
  assert.equal(provider.ide.source.site.property, 'steps[0].provider');
  assert.ok(shellHtml(D, provider).includes('<mark class="ed-key">'));
  const feature = apply(D, graph, 'ide:open:features/morning.feature');
  assert.doesNotMatch(shellHtml(D, feature), /data-t="ide:circuit"/);
});

test('reopen-page: the saved build offers Run without making a new observation or writing to the project', () => {
  assert.deepEqual(CIRCUIT_FILES.get('/circuit/agent/' + file), ['agent/' + file, 'text/plain; charset=utf-8']);
  assert.deepEqual(spec.scenarios.map(sc => sc.id), ['reopen-page', 'preview-page', 'watch-page', 'arrange-live', 'watch-interactions', 'watch-assembly', 'inspect-live', 'step-live', 'build-page-files', 'ask-input', 'show-result', 'clear-result', 'stale-binding', 'run-converted', 'converted-moved-on', 'build-beside-estate', 'reopen-beside-estate', 'changed-page', 'unsupported-page', 'project-run', 'run-request', 'watch-request', 'explain-run', 'provider-input', 'provider-answer', 'run-host']);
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

test('arrange-live: dock, float, resize and switch tabs without losing the application or lighting a copy', async () => {
  const copy = 'rules/copy.sej.json', path = 'circuits/morning.sej.json';
  const { D, s } = reopen({ ...files, [copy]: files[path] });
  let x = apply(D, apply(D, s, 'ide:circuit'), 'build:run');
  const page = x.build.preview.page;
  const result = await openBuildPage(page, documentOf());
  x = { ...x, build: { ...x.build, preview: { page, result, front: true } } };
  const go = action => {
    x = apply(D, x, action);
    assert.equal(x.build.preview.page, page, action);
    assert.equal(x.build.preview.result, result, action);
  };
  go('lay:float:application');
  go('lay:place:application:0.1:0.12:0.44:0.69');
  assert.equal(arrangedOf(D, x).floating.find(f => f.window === 'application').box.w, 0.44);
  go('lay:tabbed:circuit');
  go('lay:tab:circuit');
  assert.ok(drawnOf(D, x, 'circuit') && drawnOf(D, x, 'application'));
  assert.match(shellHtml(D, x), /<g class="[^"]*is-lit[^"]*"[^>]*data-t="build:part:variant:GREETED"/);
  go('ide:open:' + path);
  assert.ok(drawnOf(D, x, 'file:' + path) && drawnOf(D, x, 'application'));
  assert.match(shellHtml(D, x), /<g class="[^"]*is-lit[^"]*"[^>]*data-t="ide:source:variant:GREETED"/);
  go('ide:open:' + copy);
  go('ide:circuit');
  assert.doesNotMatch(shellHtml(D, x), /<g class="[^"]*is-lit[^"]*"[^>]*data-t="ide:source:/);
  go('lay:dock:application');
  assert.ok(!arrangedOf(D, x).floating.some(f => f.window === 'application'));
  go('build:preview');
  assert.ok(drawnOf(D, x, 'application'));
  go('lay:tabbed:application');
  go('lay:group:application:across');
  go('lay:tab:circuit');
  go('ide:open:' + path);
  go('ide:circuit');
  assert.ok(drawnOf(D, x, 'file:' + path) && drawnOf(D, x, 'application'));
  go('build:preview');
  assert.ok(drawnOf(D, x, 'file:' + path) && drawnOf(D, x, 'application'), 'preview focus leaves the adjacent file tab in front');
  assert.match(shellHtml(D, x), /<g class="[^"]*is-lit[^"]*"[^>]*data-t="ide:source:variant:GREETED"/);
  go('lay:reset');
  assert.ok(drawnOf(D, x, 'circuit'));
});

test('project-run: the same Run opens a working request before assembly or fixture execution', () => {
  for (const iface of ['api', 'cli', 'agent']) {
    const { D, s } = reopen({ ...files, 'project.json': JSON.stringify({ project: id, interface: iface, files: [] }) });
    assert.equal(s.build.assembled, false);
    assert.equal(s.build.ran, null);
    for (const tab of ['ide:open:features/morning.feature', 'ide:open:circuits/morning.sej.json', 'ide:circuit']) {
      const current = apply(D,s,tab);
      const html = shellHtml(D,current);
      assert.equal(html.match(/data-t="build:run"/g)?.length, 1, iface + ' ' + tab);
      const opened = apply(D,current,'build:run');
      assert.match(shellHtml(D,opened), /Send request/);
      assert.equal(opened.build.ran, null);
      assert.deepEqual(buildKeptFiles(D,opened), buildKeptFiles(D,current));
    }
  }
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

// Both projects are test inputs only. The same three user files are accepted by
// the file picker. No source, generated circuit, manifest or fixture is served.
function declarations(id) {
  const base = new URL('../../../../tools/live-circuit/test-data/project-pages/' + id + '/' + id, import.meta.url);
  const text = suffix => readFileSync(new URL(base.href + suffix), 'utf8');
  return { feature: text('.feature'), binding: JSON.parse(text('.binding.json')), fixtures: JSON.parse(text('.fixtures.json')) };
}
const stock = declarations('stock-price'), address = declarations('check-address');
const userFiles = bundle => Object.entries(bundle).map(([name, value]) =>
  ({ name: name === 'feature' ? name + '.feature' : name + '.json', text: async () => typeof value === 'string' ? value : JSON.stringify(value) }));
const operations = ({ binding: b }) => ({ status: 200, body: {
  contractId: 'capability-operations.v1', capabilityId: b.id, digest: b.page.definitionDigest,
  scenarios: [{ authority: { state: 'RESOLVED' }, inputs: [{ state: 'RESOLVED', contract: b.page.inputContract, schema: b.request }] }],
} });
async function buildPage(bundle, read = async () => operations(bundle)) {
  const D = project({ 'project.json': JSON.stringify({ project: id, interface: 'ui', files: [] }) });
  const s = namedBuild(D, initial(D, D.start), id, 'ui');
  assert.match(shellHtml(D, s), /Build from files/);
  const { data, state } = await assemblePageFiles(D, s, userFiles(bundle), read);
  const kept = buildChanges(data, state, data.keptBuild).changed;
  assert.ok(buildData(data, state).built);
  const saved = reopen(kept);
  assert.equal(buildData(saved.D, saved.s).built, true);
  assert.equal(buildData(saved.D, saved.s).ran, false);
  const ready = apply(saved.D, saved.s, 'build:run');
  const type = (x, key, value) => buildType(saved.D, x, 'input:build-field:' + key, value);
  const submit = x => apply(saved.D, x, 'build:submit-page');
  return { ...saved, ready, type, submit, kept };
}

test('keep-provider-binding: a fresh API project can bind, reopen the saved files and reject provider drift', async () => {
  const ops = operations(address), { body } = ops;
  body.scenarios[0].outcomes = [{terminal:true,contract:'email-address-validation.v1'}];
  const port = await buildPort(body.capabilityId,async () => body);
  const files = { 'project.json':JSON.stringify({project:id,interface:'api',files:[]}), 'features/check-address.feature':address.feature };
  const {D,s} = reopen(files);
  const before = buildChanges(D,s,null).kept;
  const data = {...D, ports:[port]};
  const bound = buildPress(data,s,'stage:bind');
  const saved = buildChanges(data,bound,before);
  const file = Object.keys(saved.changed).find(path => path.startsWith('bindings/'));
  assert.ok(file,JSON.stringify([Object.keys(saved.changed),s.build.spec?.providers,s.build.done,bound.build.done]));
  assert.deepEqual(JSON.parse(saved.changed[file]),port.declared);
  const fresh = reopen({...files,...saved.changed});
  const {page} = apply(fresh.D,fresh.s,'build:run').build.preview;
  assert.equal(page.source.providers[0].definitionDigest,body.digest);
  let calls = 0;
  const send = () => runRequest(page,'{"email":"edited"}',{ read:async () => ops, observe:async () => {},
    invoke:async () => { calls++; return {output:{contractId:'email-address-validation.v1',status:'INVALID',valid:false}}; } });
  await send();
  body.digest = '0'.repeat(64);
  await assert.rejects(send(),/declaration/);
  assert.equal(calls,1);
  body.scenarios.push(body.scenarios[0]);
  await assert.rejects(buildPort(body.capabilityId,async () => body),/resolved input/);
});

test('run-request, watch-request, explain-run: use current input, call the declared provider and observe the actual reply', async () => {
  const { kept } = await buildPage(address);
  const code = Object.fromEntries(Object.entries(kept).filter(([name]) => /^(features|circuits|bindings|fixtures)\//.test(name)));
  code['project.json'] = JSON.stringify({project:id,interface:'api',files:[]});
  const { D, s } = reopen(code);
  let open = apply(D,s,'build:run');
  const preview = open.build.preview, { page } = preview;
  assert.equal(preview.problem,'');
  assert.ok(!preview.text.includes('person@example.org'));
  open = apply(D,open,'build:request-example:0');
  assert.deepEqual(JSON.parse(open.build.preview.text),address.fixtures[0].given);
  const ops = operations(address), events = [], calls = [];
  ops.body.scenarios[0].outcomes = [{terminal:true,contract:'email-address-validation.v1'}];
  const io = {
    read: async () => ops,
    invoke: async admission => {
      calls.push(admission);
      return {output:{contractId:'email-address-validation.v1',status:'INVALID',valid:false}};
    },
    observe: async progress => {
      events.push(progress.phase);
      for (const step of previewFrames(D,open,progress)) open.build.preview.trace = step;
    }
  };
  for (const invalid of ['{', '{}', '{"email":[]}', '{"email":"a","answers":{}}'])
    await assert.rejects(runRequest(page,invalid,io));
  assert.equal(events.length,0);
  const r = await runRequest(page, '{"email":"edited"}',io);
  assert.deepEqual(events,['input','call','answer']);
  assert.equal(calls.length,1);
  assert.deepEqual(calls[0].input,{email:'edited'});
  assert.equal(r.outcome,'CORRECT');
  assert.equal(r.result.valid,false);
  open.build.preview.result = r;
  assert.match(shellHtml(D,open),/is-lit[^>]*data-t="build:part:variant:CORRECT"/);
  assert.equal(open.build.ran,null);
  ops.body.scenarios[0].authority.state = 'STALE';
  await assert.rejects(runRequest(page,preview.text.replace('""','"new"'),io),/declaration/);
  assert.equal(calls.length,1);
});

test('provider-input: the submitted object matches the declared shape, including an explicit envelope', async () => {
  // In 84563848-ec72-d4ca-8a63-7906c1638056, cursor 10, a second payload hid
  // capabilityId. Exercise the transport on an independent compiled circuit.
  const { kept } = await buildPage(address);
  const code = Object.fromEntries(Object.entries(kept).filter(([name]) => /^(features|circuits|bindings|fixtures)\//.test(name)));
  code['project.json'] = JSON.stringify({project:id,interface:'api',files:[]});
  const { D, s } = reopen(code);
  const { page } = apply(D,s,'build:run').build.preview;
  const ops = operations(address), scenario = ops.body.scenarios[0], input = scenario.inputs[0];
  scenario.outcomes = [{terminal:true,contract:'email-address-validation.v1'}];
  const request = {email:'edited'}, calls = [];
  const send = () => runRequest(page,JSON.stringify(request),{
    read: async () => ops, observe: async () => {},
    invoke: async a => { calls.push(a.input); return {output:{contractId:'email-address-validation.v1',status:'INVALID'}}; }
  });
  await assert.rejects(send(),/validate-email-address.*lacks valid/);
  assert.deepEqual(calls,[request]);
  input.schema = {type:'object',required:['contractId','payload'],properties:{contractId:{const:input.contract},payload:input.schema}};
  await assert.rejects(send(),/validate-email-address.*lacks valid/);
  assert.deepEqual(calls[1],{contractId:input.contract,payload:request});
  input.schema.properties.contractId.const = 'different.v1';
  await assert.rejects(send(),/does not match/);
  assert.equal(calls.length,2);
});

test('provider-answer: the circuit reads the whole record of another run, its output among the fields', async () => {
  const { kept } = await buildPage(address);
  const code = Object.fromEntries(Object.entries(kept).filter(([name]) => /^(features|circuits|bindings|fixtures)\//.test(name)));
  code['project.json'] = JSON.stringify({project:id,interface:'api',files:[]});
  const { D, s } = reopen(code);
  const { page } = apply(D,s,'build:run').build.preview, ops = operations(address);
  ops.body.scenarios[0].outcomes = [{terminal:true,contract:'email-address-validation.v1'}];
  // As the gateway serves it: the provider's answer alone, already out of the host's envelope. This provider's contract admits a run's record.
  page.source = structuredClone(page.source);
  page.source.providers[0].answer.additionalProperties = true;
  const answer = {contractId:'email-address-validation.v1',status:'INVALID',valid:false,runId:'run-0',output:{status:'UNTRANSFORMED',code:null}};
  const call = async (path, init) => init ? {status:202,body:{runId:'run-1'}} : {status:200,body:path.endsWith('/output') ? answer : {state:'completed'}};
  const stream = async (_path, on) => on('run.exited',{kind:'run.exited',cursor:1,payload:{state:'completed'}});
  const seen = [];
  const r = await runRequest(page,'{"email":"edited"}',{
    read: async () => ops, observe: async () => {},
    invoke: async a => { const receipt = await started(call,stream,a); seen.push(receipt.output); return receipt; }
  });
  assert.deepEqual(seen,[answer]);
  assert.equal(r.outcome,'CORRECT');
  assert.equal(r.result.valid,false);
});
const lookup = await buildPage(stock);

test('build-page-files: revise the UI, input, outcome and fixtures, reject a stale expectation and run the rebuilt entry', async () => {
  const original = structuredClone(lookup.kept);
  const revision = structuredClone(stock), { binding, fixtures } = revision;
  const form = binding.page;
  form.title = 'Market observation';
  form.action = 'Read quote';
  form.fields[0].label = 'Ticker';
  revision.feature = revision.feature.replaceAll('Get price', form.action).replaceAll('PRICE_SHOWN', 'QUOTE_READY');
  form.results[0].outcome = 'QUOTE_READY';
  for (const f of fixtures) {
    f.given.symbol = 'AAPL';
    if (f.answers.quote.payload) f.answers.quote.payload.symbol = f.given.symbol;
  }
  // Changing only the feature cannot qualify the previous expectation.
  const draft = buildType(lookup.D, lookup.ready, 'input:build-feature', revision.feature);
  assert.equal(draft.build.preview, null);
  const failed = buildPress(lookup.D, draft, 'run-fixtures');
  assert.equal(buildData(lookup.D, failed).held, fixtures.length - 1);
  assert.equal(failed.build.fixture, fixtures[0].label);
  assert.equal(buildData(lookup.D, failed).total, fixtures.length);
  assert.equal(buildPress(lookup.D, failed, 'assemble'), failed);
  assert.equal(buildData(lookup.D, failed).built, false);
  assert.doesNotMatch(shellHtml(lookup.D, failed), /data-t="build:assemble"/);
  const debugging = buildPress(lookup.D, failed, 'debug:' + failed.build.fixture);
  assert.equal(debugging.build.debug, fixtures[0].label);
  assert.match(shellHtml(lookup.D, debugging), /Expected PRICE_SHOWN · Reached QUOTE_READY/);
  assert.ok(shellHtml(lookup.D, debugging).includes('data-t="build:revise-fixture:' + failed.build.fixture + '"'));
  await assert.rejects(buildPage(revision), /Unproved page/);
  fixtures[0].expect.outcome = 'QUOTE_READY';
  const writing = apply(lookup.D, debugging, 'build:revise-fixture:' + failed.build.fixture);
  assert.equal(writing.ide.file, 'fixtures/stock-price.json');
  assert.deepEqual(JSON.parse(writing.build.writing.text), stock.fixtures[0]);
  const keep = fixture => apply(lookup.D, buildType(lookup.D, writing, 'build-sej', JSON.stringify(fixture)), 'build:keep');
  const refused = keep(stock.fixtures[0]);
  assert.ok(refused.build.writing.error);
  assert.deepEqual(buildKeptFiles(lookup.D, refused), buildKeptFiles(lookup.D, failed));
  const corrected = keep(fixtures[0]);
  assert.equal(buildData(lookup.D, corrected).held, fixtures.length);
  const cases = JSON.parse(buildKeptFiles(lookup.D, corrected)[writing.ide.file]);
  assert.deepEqual(cases, [fixtures[0], ...stock.fixtures.slice(1)]);
  const restored = reopen(buildKeptFiles(lookup.D, corrected));
  assert.deepEqual(JSON.parse(buildKeptFiles(restored.D, restored.s)[writing.ide.file]), cases);
  const { ready, D, type, submit, kept } = await buildPage(revision);
  const html = shellHtml(D, ready);
  for (const label of [form.title, form.action, form.fields[0].label]) assert.ok(html.includes(label), label);
  assert.notEqual(ready.build.preview.page.entry.circuit, lookup.ready.build.preview.page.entry.circuit);
  assert.deepEqual(JSON.parse(kept['fixtures/stock-price.json']), fixtures);
  assert.deepEqual(lookup.kept, original);
  let state = apply(D, apply(D, ready, 'ide:circuit'), 'lay:float:application');
  const seen = [];
  for (const f of fixtures) {
    const typed = type(state, 'symbol', ' aapl ');
    assert.ok(!typed.build.preview.result);
    state = submit(typed);
    const { page } = state.build.preview;
    const port = await providerOf(page, async () => operations(revision));
    let answer;
    const result = await openBuildPage(page, documentOf(), undefined, async call => {
      assert.deepEqual(pageAdmission(page, call, port).input.payload, f.given);
      answer = pageAnswer(page, f.answers[call.name]);
      return answer;
    });
    const outcome = state.build.spec.outcomes.find(o => o.id === result.outcome);
    const view = pageResult(page, outcome, answer);
    state = { ...state, build: { ...state.build, preview: { page, result: { ...result, ...view }, front: true } } };
    const rendered = shellHtml(D, state);
    assert.deepEqual([...rendered.matchAll(/<g class="[^"]*is-lit[^"]*"[^>]*data-t="ide:source:variant:([^"]+)"/g)].map(m => m[1]), [f.expect.outcome]);
    assert.equal(rendered.includes('Nasdaq Real Time Price'), outcome.classification === 'success');
    seen.push(result.outcome);
  }
  assert.deepEqual(seen, ['QUOTE_READY', 'NO_QUOTE', 'UNAVAILABLE']);
});

test('arrange-live: typing and submitting leave the selected file and preview side by side', () => {
  const { D, ready, type, submit } = lookup;
  const path = ready.ide.file;
  let x = ready;
  for (const cmd of ['lay:tabbed:circuit', 'lay:tabbed:application', 'lay:group:application:across',
    'lay:tab:circuit', 'ide:open:' + path, 'ide:circuit']) x = apply(D, x, cmd);
  const typed = type(x, 'symbol', 'msft'), pending = submit(typed);
  for (const state of [x, typed, pending]) {
    assert.ok(drawnOf(D, state, 'file:' + path) && drawnOf(D, state, 'application'));
    assert.ok(!drawnOf(D, state, 'circuit'));
    assert.equal(state.ide.diagram, path);
  }
  assert.equal(pending.build.preview.pending, true);
  assert.equal(pending.build.preview.page.given.symbol, 'MSFT');
});

test('build-page-files: independent projects compile, bind, qualify and reopen under the same unchanged consumer', async () => {
  const other = await buildPage(address);
  for (const [app, bundle] of [[lookup, stock], [other, address]]) {
    const { ready, D, type, submit, kept } = app;
    const { binding, fixtures } = bundle;
    const html = shellHtml(D, ready);
    assert.ok(html.includes(binding.page.action) && html.includes(binding.id));
    assert.doesNotMatch(html, /class="sr-preview"/);
    assert.equal(ready.build.preview.page.given, null);
    const path = 'bindings/' + binding.id + '.json';
    const amended = JSON.parse(kept[path]);
    amended.page.title += ' changed';
    const stale = reopen({ ...kept, [path]: JSON.stringify(amended) });
    assert.equal(buildData(stale.D, stale.s).built, false);
    for (const fixture of fixtures) {
      const { name } = binding.page.fields[0];
      const x = submit(type(ready, name, fixture.given[name])), page = x.build.preview.page;
      const input = await providerOf(page, async path => {
        assert.equal(path, '/workspace/circuits/' + binding.id + '/operations');
        return operations(bundle);
      });
      let answer;
      const result = await openBuildPage(page, documentOf(), undefined, async call => {
        const request = pageAdmission(page, call, input);
        assert.equal(request.subject, binding.id);
        assert.deepEqual(request.input, { contractId: binding.page.inputContract, payload: fixture.given });
        answer = pageAnswer(page, fixture.answers[call.name]);
        return answer;
      });
      assert.equal(result.outcome, fixture.expect.outcome);
      const outcome = x.build.spec.outcomes.find(o => o.id === result.outcome);
      const view = pageResult(page, outcome, answer);
      assert.ok(outcome.classification === 'success' ? view.rows.length : view.failure);
      assert.deepEqual(buildKeptFiles(D, x), buildKeptFiles(D, ready));
    }
  }
});

test('ask-input: only valid input supplies the frame and hidden constants come from the circuit', () => {
  const { ready, type, submit } = lookup;
  for (const invalid of ['', '   ', 'A B', 'a'.repeat(25), '<script>']) {
    const bad = submit(type(ready, 'symbol', invalid));
    assert.deepEqual(bad.build.preview.invalid, ['symbol']);
    assert.equal(bad.build.preview.page.given, null);
  }
  const x = submit(type(ready, 'symbol', '  msft '));
  assert.deepEqual(x.build.preview.page.given, { symbol: 'MSFT', region: 'US' });
  assert.equal(submit(x).build.preview.page, x.build.preview.page);
  assert.equal(type(x, 'region', 'other').build.preview.page, x.build.preview.page);
});

test('show-result: the circuit lights its actual call before an answer and admits the submitted request once', async () => {
  const { D, ready, type, submit } = lookup;
  let x = submit(type(ready, 'symbol', 'msft'));
  const { page } = x.build.preview;
  const input = await providerOf(page, async () => operations(stock));
  const phases = [];
  const observe = async event => {
    phases.push(event.phase);
    for (const trace of previewFrames(D, x, event)) x = { ...x, build: { ...x.build, preview: { ...x.build.preview, trace } } };
  };
  let answer;
  const result = await openBuildPage(page, documentOf(), observe, async call => {
    assert.equal(x.build.preview.trace.t, 'kernel:node-page');
    const active = shellHtml(D, x);
    const diagram = shellHtml(D, apply(D, apply(D, x, 'ide:circuit'), 'lay:float:application'));
    assert.match(diagram, /aria-current="step"[^>]*data-t="ide:source:kernel:/);
    assert.doesNotMatch(diagram, /<g class="[^"]*is-lit[^"]*"[^>]*data-t="ide:source:variant:/);
    assert.match(active, /aria-current="step"/);
    assert.match(active, /Calling resolve-equity-market-price-evidence/);
    assert.doesNotMatch(active, /<g class="[^"]*is-lit[^"]*"[^>]*data-t="build:part:variant:/);
    for (const changed of [{ ...call, provider: 'other' }, { ...call, name: 'other' },
      { ...call, request: { ...call.request, symbol: 'QQQ' } }, { ...call, request: { ...call.request, other: true } }])
      assert.throws(() => pageAdmission(page, changed, input));
    assert.throws(() => pageAdmission(ready.build.preview.page, call, input));
    const admission = pageAdmission(page, call, input);
    assert.equal(admission.operation, 'observe');
    assert.equal(admission.namespace, 'sidefx:capabilities');
    assert.throws(() => pageAdmission(page, call, input));
    const evidence = stock.fixtures[0].answers.quote;
    answer = pageAnswer(page, { ...evidence, payload: { ...evidence.payload, extra: 'omitted' } });
    assert.deepEqual(answer, evidence);
    return answer;
  });
  assert.deepEqual(phases, ['input', 'call', 'answer']);
  assert.equal(result.outcome, 'PRICE_SHOWN');
  const view = pageResult(page, x.build.spec.outcomes[0], answer);
  const done = { ...x, build: { ...x.build, preview: { page, result: { ...result, ...view }, front: true, runId: 'cc12ef4a' } } };
  const html = shellHtml(D, done);
  assert.match(html, /463[.,]86 USD/);
  assert.match(html, /Nasdaq Real Time Price/);
  assert.match(html, /explorer\?run=cc12ef4a/);
  const shown = apply(D, apply(D, done, 'ide:circuit'), 'lay:float:application');
  assert.match(shellHtml(D, shown), /<g class="[^"]*is-lit[^"]*"[^>]*data-t="ide:source:variant:PRICE_SHOWN"/);
  assert.doesNotMatch(shellHtml(D, type(shown, 'symbol', 'qqq')), /<g class="[^"]*is-lit[^"]*"[^>]*data-t="ide:source:/);
  const edited = type(done, 'symbol', 'qqq');
  assert.doesNotMatch(shellHtml(D, edited), /Nasdaq Real Time Price|cc12ef4a/);
  assert.equal(submit(edited).build.preview.page.given.symbol, 'QQQ');
});

test('clear-result: crossed replies, missing values and undeclared responses never become results', () => {
  const { ready, type, submit } = lookup;
  const x = submit(type(ready, 'symbol', 'msft'));
  const page = x.build.preview.page, evidence = stock.fixtures[0].answers.quote;
  const show = output => pageResult(page, x.build.spec.outcomes[0], pageAnswer(page, output));
  for (const changed of [{ observedPrice: null }, { currency: '' }, { symbol: 'QQQ' }, { observedMarketTime: 0 }, { region: 'CA' }])
    assert.throws(() => show({ ...evidence, payload: { ...evidence.payload, ...changed } }));
  for (const wrong of [null, {}, { ...evidence, contractId: 'other' }, { ...evidence, disposition: 'UNKNOWN' }])
    assert.throws(() => show(wrong));
});

test('stale-binding: missing, different or unverified declarations fail before admission', async () => {
  const page = lookup.ready.build.preview.page;
  for (const change of [{ digest: '0'.repeat(64) }, { capabilityId: 'other' }, { scenarios: [] }, { contractId: 'other' }])
    await assert.rejects(providerOf(page, async () => ({ status: 200, body: { ...operations(stock).body, ...change } })));
  await assert.rejects(providerOf(page, async () => ({ status: 404 })));
  for (const change of [b => { b.binding.page.url = 'https://example.org'; },
    b => { b.binding.page.fields[0].name = 'region'; }, b => { b.binding.page.results[0].rows[0].path = '__proto__.x'; },
    b => { b.fixtures.pop(); }, b => { b.fixtures[0].given.region = 'AU'; }, b => { b.fixtures[0].expect.outcome = 'NO_QUOTE'; }]) {
    const bad = structuredClone(stock);
    change(bad);
    await assert.rejects(buildPage(bad));
  }
});

test('application declarations stay outside shipped clients and their registries', () => {
  const privateToProject = [stock, address].flatMap(({ binding: b }) =>
    [b.id, b.page.definitionDigest, b.page.inputContract, b.answer.properties.contractId.const, b.page.action,
      ...b.page.results.flatMap(result => result.rows.map(r => r.path.split('.').at(-1)).filter(k => k.length > 12))]);
  let checked = 0;
  for (const [url, [path]] of CIRCUIT_FILES) {
    assert.ok(!path.includes('test-data/project-pages'));
    if (!/^\/circuit\/(?:agent|kernel)\//.test(url) || !/\.(js|json|feature|css)$/.test(path)) continue;
    const text = readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
    for (const token of privateToProject) assert.ok(!text.includes(token), path + ' embeds ' + token);
    checked++;
  }
  assert.ok(checked > 0);
});

test('an application can change providers, labels and fields without a platform registration', async () => {
  const b = structuredClone(address);
  const id = 'check-' + sha256(b.feature).slice(7, 19);
  b.feature = b.feature.replaceAll(b.binding.id, id).replaceAll('email', 'reference');
  b.binding.id = id;
  const req = b.binding.request;
  req.properties = { reference: req.properties.email };
  req.required = ['reference'];
  b.binding.page.fields = [{ name: 'reference', label: 'Reference' }];
  b.binding.page.title = 'Inspect <reference>';
  b.binding.page.action = 'Inspect';
  for (const f of b.fixtures) f.given = { reference: f.given.email };
  const { D, ready, type, submit } = await buildPage(b);
  const x = type(ready, 'reference', '<img onerror=bad>');
  const html = shellHtml(D, x);
  assert.match(html, /Inspect &lt;reference&gt;/);
  assert.doesNotMatch(html, /<img onerror=bad>/);
  assert.equal(submit(x).build.preview.page.given.reference, '<img onerror=bad>');
});
