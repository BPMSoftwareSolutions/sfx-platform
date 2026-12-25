import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { featureOfGherkin } from '../../sej/js/feature.js';
import { CIRCUIT_FILES } from '../../web-assets.mjs';
import { syncEditorScroll } from '../js/editor.js';
import { circuitSites, stepLines } from '../js/project-files.js';

const file = 'frontend/data/interface/view-project-file.v1.feature';
test('the shared editor publishes its view and navigation scenarios', () => {
  assert.deepEqual(CIRCUIT_FILES.get('/circuit/agent/' + file), ['agent/' + file, 'text/plain; charset=utf-8']);
  const { spec } = featureOfGherkin(readFileSync(new URL('../' + file, import.meta.url), 'utf8'));
  assert.deepEqual(spec.scenarios.map(s => s.id), ['open-project', 'recompile-project', 'revise-fixture', 'debug-file', 'open-source', 'inspect-declaration', 'scroll-file', 'view-circuit', 'return-json', 'locate-operation', 'locate-component', 'follow-uses', 'explore-sej', 'invalid-file']);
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
