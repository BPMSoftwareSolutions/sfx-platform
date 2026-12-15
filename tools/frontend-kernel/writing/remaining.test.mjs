// The full inventory must reach the same rule reader in both clients.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { closureOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { CIRCUIT_FILES } from '../../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT } from '../compose.mjs';
import { inventory } from './modules.mjs';
import { attachmentOf, linkedReader } from './linked.mjs';
import { sejProblems } from '../validate-sej.mjs';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import { convertedOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { inspectionOf, verifyFixture } from '../../../live-circuit/circuit/sej/js/inspection.js';
import { fromWritten } from '../../../live-circuit/circuit/sej/js/from-structure.js';

test('every listed file has a readable original, including those used only by the agent', () => {
  const missing = [];
  for (const [, file] of inventory({ includeRetired: true })) {
    const name = path.relative(CIRCUIT, file).split(path.sep).join('/');
    const asset = CIRCUIT_FILES.get('/circuit/' + name);
    if (!asset || asset[0] !== name || !asset[1].includes('javascript')) missing.push(name);
  }
  assert.deepEqual(missing, []);
});

test('the declared reader writes event construction and numeric built-ins with the existing provider and valid fixtures', async () => {
  const reader = await linkedReader(), prior = await linkedReader({ revision: 32 });
  const root = 'console-view.js', id = 'circuit/' + root;
  const code = `export function notify(target, name) {
    const xs = [NaN, Infinity, 2];
    const list = xs.filter(Number.isFinite);
    target.dispatchEvent(new Event(name));
    return list.map(String);
  }`;
  const ask = text => ({ file: attachmentOf({ path: root, name: id, source: text }), links: [],
    frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } });
  assert.ok(prior.read(ask(code)).written.holes.length);
  assert.equal(prior.bundleDigest, 'sha256:9ac2a7151f394f8fd20b0fd6a1e056c1c13d3db57ade0e5fb0e6cdc3cd37c92d');
  const answer = reader.read(ask(code));
  assert.deepEqual(answer.written.holes, []);
  assert.deepEqual(answer.links, []);
  assert.equal(answer.written.controller.module, true);
  const doc = convertedOf({ answer, code, path: root, run: null });
  const D = dataOfKept({ converted: { [id]: doc } }), S = F.initial(D, { screen: 'file', file: id });
  for (const src of Object.values(doc.sources)) {
    assert.deepEqual(sejProblems(src, 'source'), []);
    const context = { ...F.inspectSource(D, S, src), doc: F.circuitOf(D, src).doc };
    const view = inspectionOf(context), result = fromWritten(view, context);
    assert.ok(result.drafts?.length, src.id);
    for (const d of result.drafts) assert.equal(verifyFixture(view, d.fixture).state, 'success', src.id);
  }
  for (const blocked of ['Function','eval','UnregisteredConstructor']) {
    const rejected = reader.read(ask('export function unsafe(x) { return new ' + blocked + '(x); }'));
    assert.ok(rejected.written.holes.length, blocked);
  }
});

test('a startup module with no export retains a complete initializer and each of its callbacks', async () => {
  const reader = await linkedReader(), root = 'download.js';
  const held = await closureOf(root, async p => {
    const asset = CIRCUIT_FILES.get('/circuit/' + p);
    return asset ? (await readFile(path.join(CIRCUIT, asset[0]), 'utf8')).replaceAll('\r\n', '\n') : null;
  });
  const [file,...links] = [...held].map(([p,source]) => attachmentOf({ name: (p === root ? 'circuit/' : 'client/') + p, path: p, source }));
  const answer = reader.read({ file, links, frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } });
  const w = answer.written;
  assert.deepEqual(w.holes.map(h => h.node), []);
  assert.deepEqual(answer.links, []);
  assert.equal(w.controller.module, true);
  assert.equal(w.original.kind, 'script');
  assert.deepEqual(sejProblems(w.original, 'shape'), []);
  assert.deepEqual(sejProblems(w.app, 'app'), []);
  assert.deepEqual(sejProblems(w.trace, 'trace'), []);
  assert.equal(w.original.call, 'initialize');
  assert.deepEqual(w.original.out, {});
  assert.ok(Object.keys(w.sources).length > 1);
  for (const src of Object.values(w.sources)) assert.deepEqual(sejProblems(src, 'source'), []);
  const doc = convertedOf({ answer, code: held.get(root), path: root, run: null });
  const D = dataOfKept({ converted: { [file.name]: doc } }), S = F.initial(D, { screen: 'file', file: file.name });
  for (const source of Object.values(doc.sources)) {
    const context = { ...F.inspectSource(D, S, source), doc: F.circuitOf(D, source).doc };
    const view = inspectionOf(context), result = fromWritten(view, context);
    assert.ok(result.drafts?.length, source.id);
    for (const d of result.drafts) assert.equal(verifyFixture(view, d.fixture).state, 'success', source.id);
  }
});
