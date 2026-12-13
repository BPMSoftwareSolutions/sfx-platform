// Explicit catalogue qualification downloads and checks the declared Acorn archive.
// Run with node --test tools/frontend-kernel/writing/qualify.mjs from a full checkout.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { createKernel } from '../../../live-circuit/circuit/kernel/js/kernel.js';
import { ROOT, CIRCUIT } from '../compose.mjs';
import { hash } from '../mapping.mjs';
import { fixturesOf } from '../catalogue.mjs';
import { verifyOutcomes } from '../migration.mjs';
import { inventory, measure, qualifyModules } from './modules.mjs';

const { read, authority } = await qualifyModules();
const files = inventory();
const text = file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const json = file => JSON.parse(text(path.join(ROOT, file)));

test('prior observations retain their detections, sources and credits', () => {
  for (const { input, expected } of fixturesOf()) {
    const { name, content } = input.file;
    const answer = read(name, Buffer.from(content, 'base64').toString('utf8'), input.frontend);
    const prior = structuredClone(expected);
    prior.authority = authority;
    if (prior.written && !input.frontend.revision) prior.written.n = 8;
    assert.equal(hash(answer), hash(prior), name);
  }
});

test('ordinary bindings, aliases and defaults survive renaming, destructuring and multiple arguments', () => {
  const source = 'const pick = ({id}, label) => ({id, label}); export {pick as get}; export default pick; export const flag = true;';
  const a = read('one/library.js', source), b = read('two/library.js', source);
  assert.equal(measure(a.file, a).complete, true);
  assert.deepEqual(Object.keys(a.written.original.out), ['get', 'default', 'flag']);
  assert.equal(Object.keys(a.written.sources).some(id => b.written.sources[id]), false);
  for (const w of [a.written, b.written]) {
    const k = createKernel({ app: w.app, sources: w.sources, profiles: {}, hosts: {}, synchronous: true });
    for (const name of ['get', 'default']) {
      const r = k.raiseSync(w.original.out[name], { arg0: { id: 42 }, label: 'label' });
      assert.deepEqual(r.run.result.value, { id: 42, label: 'label' });
    }
    assert.equal(k.raiseSync('flag').run.result.value, true);
  }
});

test('untranslated operations never create callable substitutes or qualify a partial file', () => {
  const snippets = [
    'export async function fetchIt() { await read(); }',
    'export function noAnswer() {}',
    'export const custom = (String, v) => String(v);',
    'export function* rows() { yield 1; }',
    'export const build = x => new Map(x);',
    'export const text = x => x.replace(/ab/g, "x");',
    'export { run } from "./dep.js";',
    'import { load } from "./other.js"; export function show() { return load(); }',
    'globalThis.sideEffect();',
  ];
  for (const code of snippets) {
    const a = read('one/functions.js', 'export const ok = x => x;\n' + code);
    const w = a.written;
    assert.equal(measure(a.file, a).complete, false);
    assert.deepEqual(Object.keys(w.app.ports), ['ok']);
    assert(w.holes.length && w.holes.every(h => h.source && h.line === 2 && h.node));
  }
});

test('each current file can be assessed independently and only written exports receive sources', () => {
  for (const [file, location] of files) {
    const answer = read(file, text(location));
    const { gaps, complete } = measure(file, answer);
    const { original, app, sources, trace } = answer.written;
    assert(gaps > 0 || complete, file);
    assert.equal(Object.keys(sources).length, Object.keys(app.ports).length);
    for (const [name, port] of Object.entries(original.out)) {
      if (!app.ports[port]) { assert(gaps, name); continue; }
      const { source } = app.ports[port];
      assert(sources[source] && trace[source]?.length);
      assert(trace[source].every(t => ['rule', 'plain', 'model'].includes(t.by)));
    }
  }
});

test('the same declaration answers actual callers through the frontend kernel and both fixture paths', async () => {
  const originals = inventory({ includeRetired: true });
  const { kinds } = json('live-circuit/circuit/workbench/data/kinds.json');
  const objective = 'Generate a financial performance report for AVGO';
  const box = { x: -40, y: 10, w: 4000, h: 2250 };
  const cases = [
    ['sej/draw.js', 'esc', [
      ...text(path.join(CIRCUIT, 'explorer.html')).split('\n').filter(s => s.includes('<')).slice(0, 14),
      '&<>"', '&amp;', null, 0, false, '',
    ]],
    ['circuit/nested-execution.js', 'supportsNestedExecution',
      [json('docs/replay-timing-fidelity/scene.json'), json('docs/ui-landing-acceptance/scene.json')]],
    ['circuit/console-camera.js', 'zoomOf', [{ ...box, base: box }]],
    ['workbench/model.js', 'outside', [kinds.model, kinds.operation]],
    ['circuit/objective-run.js', 'objectiveInput', [objective, ' ' + objective + ' ']],
    ['circuit/objective-run.js', 'admissionBody', [objective, ' ' + objective + ' ']],
  ];
  for (const [file, name, inputs] of cases) {
    const location = originals.get(file);
    const api = await import(pathToFileURL(location).href);
    const { app, sources, original } = read(file, text(location)).written;
    const port = original.out[name], { source } = app.ports[port], src = sources[source];
    const k = createKernel({ app, sources, profiles: {}, hosts: {}, synchronous: true });
    const success = src.outcomes.find(o => o.classification === 'success').id;
    for (const input of inputs) {
      const given = { [src.given[0].name]: input };
      const { run } = k.raiseSync(port, given);
      assert.equal(run.caught, null);
      assert.equal(run.outcome, success);
      assert.deepEqual(run.result.value, api[name](input), name);
      const fixture = { source, given, answers: {}, label: name, expect: { outcome: success } };
      assert.equal(await verifyOutcomes({ [source]: src }, [fixture], []), 1);
    }
  }
});
