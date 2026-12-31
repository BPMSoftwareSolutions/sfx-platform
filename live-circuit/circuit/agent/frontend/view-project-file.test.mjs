import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { syncEditorScroll } from '../js/editor.js';
import { circuitSites, stepLines, stepAtLine, editorTarget } from '../js/project-files.js';
import { projectFrom, slugOf } from '../js/project.js';
import { contracts } from '../js/data.js';

const file = 'frontend/data/interface/view-project-file.v1.feature';
test('the shared editor publishes its view and navigation scenarios', () => {
  assert.deepEqual(CIRCUIT_FILES.get('/circuit/agent/' + file), ['agent/' + file, 'text/plain; charset=utf-8']);
  const { spec } = featureOfGherkin(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
  assert.deepEqual(spec.scenarios.map(s => s.id), ['open-project', 'reopen-saved-files', 'isolate-file', 'explain-file-error',
    'recompile-project', 'review-provider-change', 'map-each-request', 'revise-fixture', 'debug-file',
    'editor-shortcuts', 'toggle-breakpoint', 'find-definition', 'find-references', 'highlight-component', 'debug-shortcuts',
    'open-source', 'inspect-declaration', 'scroll-file', 'view-circuit', 'return-json', 'locate-operation', 'locate-component', 'follow-uses', 'explore-sej', 'gherkin-source', 'canonical-feature', 'keep-provider-binding', 'bind-estate-ports', 'rebind-providers', 'large-fixture', 'worked-out-step', 'request-address', 'request-condition', 'write-step', 'scenario-evidence', 'write-scenario-fixture', 'retain-attempt', 'run-preflight', 'keep-project-evidence', 'verify-provider-stop', 'provider-receipt', 'bind-transform-provider', 'transform-feature-first', 'transform-from-code', 'place-steps', 'resume-feature-first', 'recover-transform', 'resume-transform', 'resume-admitted-call', 'watch-transform', 'step-live-provider', 'debug-prior-run', 'repair-provider', 'save-repair', 'rerun-repair', 'confirm-estate-repair', 'debug-estate', 'inspect-platform-provider', 'inspect-failure', 'estate-compiler', 'compile-with-cases', 'compile-after-failed-save', 'compiler-stopped', 'feature-rule', 'feature-case', 'saved-project-input', 'quote-rule', 'invalid-file']);
});

test('circuitSites follows escaped properties and skips nested lookalikes even on compact lines', () => {
  const text = String.raw`{"given":[{"schema":{"name":"nested"},"name":"same"}],
"steps":[{"expression":{"name":"same","label":"a, ] } \"name\""},"na\u006de"
 : "same","provider":"same"},{"name":"later"}]}`;
  const buffer = { text, value: JSON.parse(text) };
  const sites = circuitSites(buffer);
  assert.equal(sites['given[0].name'].offset, text.indexOf('"name":"same"'));
  assert.equal(sites['steps[0].name'].offset, text.indexOf('"na\\u006de"'));
  assert.equal(sites['steps[0].provider'].offset, text.indexOf('"provider"'));
  assert.deepEqual(stepLines(buffer), { same: 1, later: 2 });
});

test('find-references: skip literals and match the step containing the pointer on compact lines', () => {
  const text = `{
  "given":[{"name":"stock"}],
  "steps":[{"name":"quote","expression":{"op":"path","path":"stock"}},{"name":"second","expression":{"op":"literal","value":{"op":"path","path":"stock"}}}],
  "outcomes":[{"id":"OK","when":{"op":"path","path":"quote.price"}}]
}`;
  const file = { text,value:JSON.parse(text) }, D = { surface:{workspace:{words:{}}} };
  const on = token => editorTarget(D,file,text.indexOf(token));
  assert.equal(on('"stock"').references.length,1);
  assert.equal(on('"quote"').references.length,1);
  assert.equal(on('"quote.price"').definition.part,'operation:quote');
  assert.equal(on('"quote.price"').component.part,'variant:OK');
  assert.equal(on('"literal"').step,'second');
  assert.equal(on('"second"').references.length,0);
  assert.equal(stepAtLine(file,3),null);
  assert.equal(stepAtLine(file,4),null);
  assert.equal(editorTarget(D,{...file,error:'invalid'},text.indexOf('"quote"')),null);
});

test('scroll-file: each viewport tracks both axes and reserves its scrollbar space even on the final line', () => {
  const layer = kind => ({ classList: { contains: value => kind === value }, style: {}, scrollLeft: 0, scrollTop: 0 });
  const pane = () => {
    const paint = layer('ed-paint'), gutter = layer('ed-gutter');
    return { paint, gutter, input: { previousElementSibling: paint, parentElement: { previousElementSibling: gutter },
      clientHeight: 621, clientWidth: 967, scrollTop: 1138.75, scrollLeft: 298 } };
  };
  const a = pane(), b = pane();
  syncEditorScroll(a.input);
  assert.equal(a.paint.scrollTop, 1138.75);
  assert.equal(a.gutter.scrollTop, 1138.75);
  assert.equal(a.paint.scrollLeft, 298);
  assert.equal(a.gutter.scrollLeft, 0);
  assert.equal(b.gutter.scrollTop, 0);
  Object.assign(a.input, { clientHeight: 406, clientWidth: 501, scrollTop: 0, scrollLeft: 0 });
  syncEditorScroll(a.input);
  assert.deepEqual(a.paint.style, { height: '406px', width: '501px' });
  assert.equal(a.gutter.style.height, '406px');
  assert.deepEqual([a.paint.scrollTop, a.paint.scrollLeft, a.gutter.scrollTop], [0, 0, 0]);
});

test("open-project: a project's circuits are named by what it declares itself to be, or by its name", () => {
  const record = { projectId: 'e8852290-73eb-d924-d10a-8b27c2043331', name: 'Sales dashboard' }, contract = contracts.get('frontend/contracts/project.schema.json'), kernels = { kernels: [], profiles: {} };
  assert.equal(projectFrom(record, { 'src/app.js': '' }, contract, kernels).P.slug, slugOf(record.name));
  assert.match(slugOf(record.name), /^[a-z][a-z0-9-]*$/);
  const own = projectFrom(record, { 'src/app.js': '', 'project.json': JSON.stringify({ id: 'dash', entry: 'src/app.js' }) }, contract, kernels);
  assert.deepEqual([own.P.slug, own.P.id, own.refused], ['dash', record.projectId, []]);
});
