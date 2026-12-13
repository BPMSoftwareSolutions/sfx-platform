import assert from 'node:assert/strict';
import test from 'node:test';
import { checkTurn, generate, rounds, turnOf } from '../js/frontend-loop.js';
import { kept, mine, moduleOf, modules, serving } from '../../../../tools/frontend-kernel/compose.mjs';
import { foundation } from '../../../../tools/frontend-kernel/mapping.mjs';
import { validateSEJ } from '../../../../tools/frontend-kernel/validate-sej.mjs';

for (const id of modules()) {
  const m = moduleOf(id), writing = serving(id);
  const context = { ...writing, reading: kept().reading[m.file], mechanics: kept().mechanics, fixtures: mine(`fixtures/${id}.json`).fixtures };
  const turn = turnOf(m.model);
  const authority = { id: foundation.addition.authority, revision: foundation.addition.basis.revision + 1,
    canonical: foundation.addition.canonical };
  const selection = { file: m.file, digest: context.reading.digest, revision: writing.n, authority,
    mechanics: context.mechanics, fixtures: context.fixtures };
  const bare = kept().written[id].find(w => w.n === writing.n);
  const answer = { file: m.file, contractId: 'agent-occurrence.v1', command: 'read-code-into-circuit',
    status: 'WRITTEN', code: null, authority, reading: context.reading, written: bare };

  test(id + ': the bare writing and accepted sentences produce the complete delivered sources', async () => {
    assert.ok(Object.values(bare.sources).every(s => !s.feature && !s.examples));
    const bad = structuredClone(turn);
    bad.failures[0].when.op += '-unknown';
    const wrong = structuredClone(turn);
    Object.values(wrong.feature.specs)[0].scenarios[0].ends += '_OTHER';
    const replies = [bad, wrong, turn, structuredClone(turn)];
    const questions = [], requests = [];
    const result = await generate(selection, async request => {
      requests.push(request);
      return structuredClone(answer);
    }, async question => {
      questions.push(question);
      return replies.shift();
    });
    assert.deepEqual(questions.map(q => q.failed), [null, 'form', 'spec', null]);
    assert.equal(questions[0].counts.detections, context.reading.found.length);
    for (const q of questions) {
      assert.deepEqual(Object.keys(q).sort(), ['counts', 'failed', 'holes', 'outline']);
      assert.ok(!JSON.stringify(q).includes(bad.failures[0].when.op));
      for (const source of Object.values(q.outline))
        assert.deepEqual(Object.keys(source).sort(), ['inputs', 'outcomes', 'providers', 'success']);
    }
    const { names, failures, types } = turn;
    assert.deepEqual(requests, [{ names: {}, failures: [], types: {} }, { names, failures, types }].map(model => ({
      file: m.file, digest: selection.digest, frontend: { revision: writing.n, includeSource: false, model },
    })));
    assert.equal(result.failed, undefined);
    assert.deepEqual(result.written.sources, writing.sources);
    assert.deepEqual(result.written.trace, bare.trace);
    for (const source of Object.values(result.written.sources)) validateSEJ(source, 'source');
  });

  test(id + ': reject stale or incomplete readings and previously populated specs before asking', async () => {
    const mutate = [
      a => { a.file += '.js'; }, a => { a.reading.digest = ''; }, a => { a.authority.revision--; },
      a => { a.written.n++; }, a => { a.source = m.file; },
      a => { a.written.trace = {}; }, a => { a.written.sources = writing.sources; },
    ];
    for (const change of mutate) {
      const stale = structuredClone(answer);
      change(stale);
      assert.deepEqual(await generate(selection, async () => stale, async () => assert.fail('asked')),
        { failed: 'reading' });
    }
    const drift = structuredClone(answer);
    drift.reading.plain++;
    const reads = [answer, drift];
    assert.deepEqual(await generate(selection, async () => reads.shift(), async () => turn), { failed: 'reading' });
  });

  test(id + ': no untrusted share reaches the writer and a hole never becomes SEJ', async () => {
    const privateValue = x => x === turn.failures[0].why;
    let calls = 0;
    const read = async () => { calls++; return answer; };
    assert.deepEqual(await generate({ ...selection, privateValue }, read, async () => turn), { failed: 'classified' });
    assert.equal(calls, 1);
    const missing = structuredClone(answer);
    const line = context.reading.found[0].line;
    const kind = 'CallExpression';
    missing.written.holes = [{ line, node: kind, text: turn.failures[0].why }];
    const holes = [{ line, kind, reading: turn.failures[0].when }];
    const result = await generate(selection, async () => missing, async given => {
      assert.deepEqual(given.holes, [{ line, kind }]);
      return { ...turn, holes };
    });
    assert.deepEqual(result, { failed: 'holes', holes });
  });
  test(`${id}: the accepted model share agrees with the writing and the spec`, () => {
    assert.equal(checkTurn(turn, context), null);
  });

  test(`${id}: replies are held to one check at a time`, () => {
    const [source] = Object.keys(turn.feature.specs);
    const invalid = (/** @type {string} */ code, /** @type {(t: any) => void} */ mutate) => {
      const t = structuredClone(turn);
      mutate(t);
      assert.equal(checkTurn(t, context), code);
    };
    invalid('contract', (t) => { delete t.types; });
    invalid('contract', (t) => { t.feature.specs[source].steps = writing.sources[source].steps; });
    invalid('form', (t) => { t.failures[0].when.op += '-unknown'; });
    invalid('form', (t) => { t.failures[0].when.provider = Object.keys(m.model.providers)[0]; });
    invalid('part', (t) => { t.names[source + '#extra'] = Object.values(t.names)[0]; });
    invalid('part', (t) => { t.feature.providers[Object.keys(m.model.providers)[0]].kind += '-other'; });
    invalid('part', (t) => { t.types[source].extra = Object.values(t.types[source])[0]; });
    invalid('part', (t) => { t.holes.push({ line: context.reading.found[0].line, kind: context.reading.found[0].of, reading: t.failures[0].when }); });
    invalid('spec', (t) => { t.feature.specs[source].scenarios[0].ends += '_OTHER'; });
    const classified = turn.feature.specs[source].purpose;
    assert.equal(checkTurn(turn, { ...context, privateValue: (v) => v === classified }), 'classified');
  });

  test(`${id}: rejection returns only the failed check, stopping when an answer no longer changes`, async () => {
    const bad = structuredClone(turn);
    bad.failures[0].when.op += '-unknown';
    const replies = [bad, turn, structuredClone(turn)], seen = [];
    const result = await rounds(context, async (given) => {
      assert.ok(replies.length);
      seen.push(given);
      return replies.shift();
    });
    assert.deepEqual(result, { turn });
    assert.deepEqual(seen.map((x) => x.failed), [null, 'form', null]);
    for (const given of seen) {
      assert.deepEqual(Object.keys(given).sort(), ['counts', 'failed', 'holes', 'outline']);
      assert.ok(!JSON.stringify(given).includes(bad.failures[0].when.op));
    }
    assert.deepEqual(await rounds(context, async () => bad), { failed: 'form' });
    const blocked = { ...context, privateValue: (/** @type {any} */ v) => v === Object.values(writing.sources)[0].given[0].name };
    const classifiedKey = { ...context, privateValue: (/** @type {any} */ v) => v === Object.keys(writing.sources)[0] };
    assert.deepEqual(await rounds(classifiedKey, async () => assert.fail('classified key sent')), { failed: 'classified' });
    assert.deepEqual(await rounds(blocked, async () => assert.fail('classified input sent')), { failed: 'classified' });
  });
}
