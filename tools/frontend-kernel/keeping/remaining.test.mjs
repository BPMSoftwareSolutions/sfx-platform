// A batch through the estate writing and both catalogue declarations.
// Supply only object storage and type answers, then reopen in a fresh view
// and prove the resulting circuits with the shared fixture engine.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { KEEP, READ } from './commands.mjs';
import { linkedReader, attachmentOf } from '../writing/linked.mjs';
import { sejProblems } from '../validate-sej.mjs';
import { evaluate } from '../../../live-circuit/circuit/sej/js/sej.js';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { inspectionOf, verifyFixture } from '../../../live-circuit/circuit/sej/js/inspection.js';
import { fromWritten } from '../../../live-circuit/circuit/sej/js/from-structure.js';
import { dataOfKept } from '../../../live-circuit/circuit/agent/frontend/replay.mjs';
import * as F from '../../../live-circuit/circuit/agent/js/frontend.js';
import { closureOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { convertModule } from '../../../live-circuit/circuit/agent/js/convert-module.js';
import { packOf } from '../../../live-circuit/circuit/agent/js/kept.js';
import { readConversion, runBatch, statusOf } from '../../../live-circuit/circuit/agent/js/remaining.js';

const base = new URL('../../../live-circuit/circuit/', import.meta.url);
const source = async path => {
  for (const prefix of ['', 'retirement/']) {
    try { return (await readFile(new URL(prefix + path, base), 'utf8')).replace(/\r\n/g, '\n'); }
    catch (err) { if (err.code !== 'ENOENT') throw err; }
  }
  return null;
};

test('read, write, keep and restore linked files and a startup module, replay every circuit and skip them on resume', async () => {
  const reader = await linkedReader(), objects = new Map();
  const earlier = await linkedReader({ revision: 32 });
  const schema = sha256(await source('../../.sej.schema.json'));
  const principalId = crypto.randomUUID();
  function route(command, args, user = principalId) {
    const root = { ...args, principalId: user }, [prepare, , answer] = command.ports;
    const request = evaluate(prepare.configuration.expression, { input: root, root });
    if (command === KEEP) objects.set(request.name, request.content);
    const content = objects.get(request.name);
    return { status: 200, body: evaluate(answer.configuration.expression, { root, input: { status: content ? 200 : 404, content } }) };
  }
  const load = (id, user = principalId) => {
    const path = F.fileOf(D, id).path;
    return readConversion(path, async url => route(READ, { path: new URL(url, 'http://local').searchParams.get('path') }, user), source);
  };
  let D = dataOfKept();
  const files = F.remaining(D, F.initial(D, { screen: 'files' })).filter(f => ['console-data.js','console-blocks.js','download.js'].includes(f.path));
  const names = new Map(D.inventory.files.map(f => [f.path, f.id]));
  const state = {};
  await runBatch(state, files, { current: () => true, change() {}, read: load, convert: async id => {
    const path = F.fileOf(D, id).path;
    const held = await closureOf(path, source);
    const [file, ...links] = [...held].map(([p, source]) => attachmentOf({ name: names.get(p) ?? 'client/' + p, path: p, source }));
    const doc = await convertModule({ file, links, code: held.get(path), current: () => true, contract: sejProblems, schema,
      invoke: async ({ input }, step) => ({ runId: crypto.randomUUID(), output: step === 'types'
        ? { contractId: 'system-one-answers.v1', status: 'ANSWERED', httpStatus: 200, context: input.context,
          answers: Object.fromEntries(Object.keys(input.questions).map(k => [k, { type: 'choice', choice: 'unknown' }])) }
        : reader.read(input) }) });
    if (path === 'download.js') {
      const input = { file, links, frontend: { includeSource: false, model: { names: {}, types: {}, failures: [] } } };
      const old = earlier.read(input), oldRun = crypto.randomUUID();
      const before = F.priorConversion(D, doc, oldRun, old);
      assert.equal(statusOf(before), 'failed');
      assert.equal(before.order.length, 0);
      assert.throws(() => F.priorConversion(D, doc, oldRun, { ...old, file: 'circuit/other.js' }));
      assert.throws(() => F.priorConversion(D, doc, oldRun, { ...old, reading: { digest: 'wrong' } }));
      assert.throws(() => F.priorConversion(D, doc, oldRun, reader.read(input)));
      assert.equal(await F.learnRepair(D, id, { ...before, stale: true }, doc), null);
      assert.equal(await F.learnRepair(D, id, before, { ...doc, holes: [{}] }), null);
      const lesson = await F.learnRepair(D, id, before, doc);
      assert.equal(lesson.before.run, oldRun);
      assert.equal(lesson.after.run, doc.run);
      assert.equal(lesson.circuits, doc.order.length);
      assert.ok(lesson.fixtures >= lesson.circuits);
      assert.ok(lesson.patterns.some(k => k.includes('download-catalog.mjs')));
      assert.ok(!JSON.stringify(lesson).includes('text'));
      doc.lesson = lesson;
    }
    const result = route(KEEP, { request: { path, ...await packOf(doc) } });
    assert.equal(result.body.contractId, 'sej-conversion-kept.v1');
  } });
  assert.deepEqual(state.errors, {});
  assert.equal(objects.size, 3);
  D = dataOfKept();
  for (const { id } of files) {
    assert.equal(statusOf(await load(id, crypto.randomUUID())), 'code');
    const doc = D.converted[id] = await load(id);
    assert.equal(statusOf(doc), 'converted', id);
    const S = F.initial(D, { screen: 'file', file: id });
    assert.ok(doc.order.length);
    if (doc.path === 'download.js') {
      const header = F.viewHtml(D, S);
      assert.equal(doc.lesson.before.revision, 32);
      assert.equal(doc.lesson.after.revision, doc.revision);
      assert.match(header, /Learned from/);
      assert.doesNotMatch(header, /not run yet/);
      assert.match(header, /Browser parity/);
      assert.ok(header.includes(doc.lesson.before.run));
      const next = { ...doc, run: crypto.randomUUID() };
      const renewed = await F.learnRepair(D, id, doc, next);
      assert.deepEqual(renewed.before, doc.lesson.before);
      assert.equal(renewed.after.run, next.run);
      assert.equal(renewed.fixtures, doc.lesson.fixtures);
      assert.equal(await F.learnRepair(D, id, doc, { ...next, holes: [{ node: 'CallExpression' }] }), null);
      assert.equal(await F.learnRepair(D, id, { ...doc, lesson: { ...doc.lesson, digest:'wrong' } }, next), null);
      assert.match(header, new RegExp(doc.order.length + ' circuits'));
      assert.doesNotMatch(header, /0 of 0 functions/);
      const list = F.viewHtml(D, F.initial(D, { screen: 'files' }));
      assert.match(list, new RegExp(doc.order.length + ' circuits'));
    }
    for (const src of Object.values(doc.sources)) {
      const context = { ...F.inspectSource(D, S, src), doc: F.circuitOf(D, src).doc };
      const view = inspectionOf(context), result = fromWritten(view, context);
      assert.ok(result.drafts?.length, src.id);
      for (const d of result.drafts) assert.equal(verifyFixture(view, d.fixture).state, 'success', src.id);
    }
  }
  const next = F.remaining(D, F.initial(D, { screen: 'files' }));
  assert.equal(next.some(x => files.some(f => f.id === x.id)), false);
});
