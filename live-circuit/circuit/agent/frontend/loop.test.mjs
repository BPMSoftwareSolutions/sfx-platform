import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { checkTurn, completeReading, conversationRounds, generate, originalsOf, rounds, turnOf } from '../js/frontend-loop.js';
import { modelReply as replyOf } from '../../sej/js/ask-model.js';

/** The model's answer to one round, as the governed command answers it. @param {any} output @param {any} admission */
const reply = (output, admission) => replyOf(output, admission, 'model-ask-evidence.v1');
import { apply, canConvert, initial, sourcesAt, targets } from '../js/frontend.js';
import { conversionHtml } from '../js/repairs.js';
import { dataOfKept } from './replay.mjs';
import { kept, mine, moduleOf, modules, serving } from '../../../../tools/frontend-kernel/compose.mjs';
import { foundation } from '../../../../tools/frontend-kernel/mapping.mjs';
import { validateSEJ } from '../../../../tools/frontend-kernel/validate-sej.mjs';

function envelope({ input }, structuredValue) {
  const { requestId, requestLineage } = input;
  return { carrierType: 'governed-model-response-evidence.v1', disposition: 'MODEL_RESPONSE_OBTAINED', requestId,
    receipt: { requestId, requestLineage, httpStatus: 200 }, response: { format: 'json', structuredValue } };
}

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

  test(id + ': only a matching conversation reading enables the live dock', async () => {
    const d = dataOfKept(), module = d.modules[id];
    const s = { ...initial(d, { screen: 'file', file: m.file, conversation: 'selected' }), dock: true };
    d.mechanics = { ...d.mechanics, parser: { ...d.mechanics.parser, authority } };
    assert.equal(canConvert(d, s), false);
    assert.doesNotMatch(conversionHtml(d, s), /convert:start/);
    const run = randomUUID();
    module.verified = { run, written: bare };
    for (const patch of [{ verified: null }, { verified: { run } }, { digest: '' }, { digest: run },
      { pinned: {} }, { verified: { run, written: { ...bare, holes: [{}] } } }, { app: {} }]) {
      const stale = { ...module, ...patch };
      assert.deepEqual(await completeReading(stale, d.mechanics, s.conversation, () => assert.fail('admitted')),
        { failed: 'reading' });
    }
    assert.equal(canConvert({ ...d, readFailed: true }, s), false);
    assert.equal(canConvert(d, { ...s, conversation: null }), false);
    assert.equal(canConvert(d, { ...s, scene: m.scene }), false);
    assert.ok(targets(d, s).has('convert:start'));
    const dock = conversionHtml(d, s);
    assert.match(dock, /convert:start/);
    assert.doesNotMatch(dock, /undefined|NaN/);
    assert.ok(dock.includes(d.surface.mechanics.model) && dock.includes(d.surface.mechanics.read));
    for (const source of Object.keys(bare.sources)) assert.ok(dock.includes(source));
    const records = [{ run, checked: true, failed: 'form' }];
    const active = { ...s, conversion: { running: true, records } };
    assert.match(conversionHtml(d, active), /Round 1 returned for correction · form/);
    assert.ok(targets(d, active).has('convert:stop'));
    active.conversion.stopped = true;
    assert.doesNotMatch(conversionHtml(d, active), /convert:(start|stop)/);
    assert.ok(!targets(d, active).has('convert:stop'));
    const ready = { ...s, conversion: { records, sources: writing.sources } };
    assert.equal(sourcesAt(d, ready), writing.sources);
    assert.equal(apply(d, ready, 'view:files').conversion, null);
    assert.equal(apply(d, ready, 'file:' + d.modules[modules().find(other => other !== id)].file).conversion, null);
  });

  test(id + ': independent model runs converge on checked words without exposing predicates or rejected text', async () => {
    const d = dataOfKept(), module = d.modules[id];
    module.verified = { run: randomUUID(), written: bare };
    const valid = { ...turn, failures: [] };
    const wrong = { ...valid, feature: { ...turn.feature, status: 'rejected-status' } };
    const replies = [wrong, valid, structuredClone(valid)], requests = [], records = [];
    const result = await completeReading(module, { ...d.mechanics, parser: { authority } }, 'selected', async admission => {
      assert.ok(replies.length);
      requests.push(admission);
      return { runId: randomUUID(), output: envelope(admission, replies.shift()) };
    }, record => records.push(record));
    assert.deepEqual(result.sources, writing.sources);
    assert.deepEqual(records.map(r => r.failed), [null, 'spec', null]);
    assert.equal(new Set(records.map(r => r.request)).size, 3);
    for (const [index, { input }] of requests.entries()) {
      assert.deepEqual(input.requestLineage, records.slice(0, index).map(r => r.run));
      const messages = input.modelRequest.interaction.messages;
      const question = JSON.parse(messages[1].content);
      assert.equal(question.failed, records[index].failed);
      assert.equal(question.counts.detections, context.reading.found.length);
      const frame = JSON.parse(messages[0].content.split('\n').at(-1));
      assert.deepEqual(frame.types, turn.types);
      assert.deepEqual(frame.names, turn.names);
      assert.deepEqual(Object.keys(frame.feature.providers).sort(), Object.keys(turn.feature.providers).sort());
      if (index === 2) assert.deepEqual(frame.feature, valid.feature);
      const sent = JSON.stringify(messages);
      for (const denied of ['rejected-status', turn.failures[0].why, JSON.stringify(module.code), JSON.stringify(context.fixtures[0].given)])
        assert.ok(!sent.includes(denied));
      // Each source carries the lines it was written from, every line under the number the file gives it.
      const lines = module.code.split('\n');
      for (const [source, s] of Object.entries(question.outline)) {
        assert.equal(s.intent, bare.sources[source].intent);
        const own = new Set(bare.trace[source].map(f => f.line).filter(Boolean));
        assert.deepEqual(s.lines ?? [], [...own].sort((a, b) => a - b));
        for (const row of (s.original ?? '').split('\n').filter(l => l && l !== '…')) {
          const bar = row.indexOf('| ');
          assert.equal(row.slice(bar + 2), lines[Number(row.slice(0, bar)) - 1]);
        }
      }
    }
    const request = requests.at(-1), output = envelope(request, valid);
    assert.equal(reply(output, requests[0]), undefined);
    assert.equal(reply({ ...output, receipt: { ...output.receipt, requestLineage: [] } }, request), undefined);
    assert.equal(reply({ ...output, receipt: { ...output.receipt, httpStatus: 422 } }, request), undefined);
    assert.equal(reply({ ...output, disposition: 'RESPONSE_FORMAT_NOT_SATISFIED' }, request), null);
    const runId = randomUUID();
    const ask = conversationRounds(selection, async a => ({ runId, output: envelope(a, valid) }));
    assert.deepEqual(await ask({ outline: {} }), valid);
    assert.equal(await ask({ outline: {} }), undefined);
  });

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

test('a source brings its own lines, the function around them and its comment, and nothing else of the file', () => {
  const text = ['import a from "a";', '', '/** Adds one. */', 'function add(n) {', '  const one = 1;', '  return n + one;', '}', 'const other = 2;', '', '', '', '', '// Starts it.', 'start();', 'untraced();'].join('\n');
  const members = [{ line: 4, end: 7 }];
  const cut = originalsOf(text, members, { add: [{ line: 6 }, { line: 6 }, {}], start: [{ line: 14 }], none: [{ form: 'function' }] });
  assert.deepEqual(cut.add, { text: '3| /** Adds one. */\n4| function add(n) {\n5|   const one = 1;\n6|   return n + one;\n7| }', lines: [6] });
  assert.deepEqual(cut.start, { text: '13| // Starts it.\n14| start();', lines: [14] });
  assert.deepEqual(cut.none, { text: '', lines: [] });
});

test('nothing is asked when a line holds what could be a credential', async () => {
  const [id] = modules(), m = moduleOf(id), writing = serving(id), [source] = Object.keys(writing.sources);
  const context = { ...writing, reading: kept().reading[m.file], mechanics: kept().mechanics, fixtures: mine(`fixtures/${id}.json`).fixtures };
  const words = ['const pass', 'word = "', 'correct-horse"'].join('');
  for (const text of [words, 'Bearer ' + 'a'.repeat(24), '-----BEGIN PRIVATE ' + 'KEY-----', 'Server=x;Pass' + 'word=hunter2;'])
    assert.deepEqual(await rounds({ ...context, originals: { [source]: { text, lines: [1] } } }, async () => assert.fail('asked')), { failed: 'classified' });
  // A field or a name that only speaks of one is code like any other.
  const asked = [];
  await rounds({ ...context, originals: { [source]: { text: "1| const show = input.type === 'password'; clearSecrets();", lines: [1] } } }, async given => { asked.push(given); return undefined; });
  assert.equal(asked.length, 1);
  assert.equal(asked[0].outline[source].original.startsWith('1|'), true);
});

test('what else the model is told goes only where it is true: a host called twice, an input handed whole, a failed spec, a reviewer\'s note', async () => {
  const words = dataOfKept().surface.dock.round, id = modules().find(x => Object.values(serving(x).sources).flatMap(s => s.steps.filter(y => y.provider)).length > 1);
  const m = moduleOf(id), writing = serving(id), [source] = Object.keys(writing.sources);
  const originals = Object.fromEntries(Object.keys(writing.sources).map(k => [k, { text: '1| start();', lines: [1] }]));
  const context = { ...writing, reading: kept().reading[m.file], mechanics: kept().mechanics, fixtures: mine(`fixtures/${id}.json`).fixtures, originals };
  /** The instruction each question carries, for a context and what the last reply failed. */
  const asked = async (more, failed = null) => {
    const sent = [];
    const ask = conversationRounds({ digest: context.reading.digest, revision: writing.n }, async a => { sent.push(a.input.modelRequest.interaction.messages[0].content); return { runId: randomUUID(), output: {} }; });
    await rounds({ ...context, ...more }, async given => { await ask({ ...given, failed }); return undefined; });
    return sent[0];
  };
  const plain = await asked({});
  for (const key of ['original', 'shared']) assert.ok(plain.includes(words[key]), key);
  for (const key of ['bound', 'respec', 'reviewed']) assert.ok(!plain.includes(words[key]), key);
  const whole = { state: {}, views: [], ports: { start: { source, given: { op: 'object', fields: { event: { op: 'path', path: '', from: 'event' } } } } } };
  assert.ok((await asked({ app: whole })).includes(words.bound));
  assert.ok((await asked({}, 'spec')).includes(words.respec));
  assert.ok((await asked({ notes: { [source]: 'It also answers nothing.' } })).includes(words.reviewed));
  // Over names alone nothing is added, so a conversation kept from before is asked again word for word.
  const bare = await asked({ originals: undefined, notes: undefined }, 'spec');
  for (const key of ['original', 'shared', 'bound', 'respec', 'reviewed']) assert.ok(!bare.includes(words[key]), key);
});
