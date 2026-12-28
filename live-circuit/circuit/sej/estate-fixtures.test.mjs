// The retained objective → report run includes two calls to the finance
// module. Only its first call carries the result. Never combine their cells.
import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { answerWire } from './js/answer-chunks.js';
import { RUNS, keptReads } from '../experience-kept.mjs';
import { runExecutions } from '../nested-execution.js';
import { runOf, recordsOf } from '../experience-timeline.js';
import { scenarioConsole } from '../console-scene.js';
import { executionsOf, runsDocument } from '../console-documents.js';
import { fixtureContext } from '../console-view.js';
import { canonical, sha256 } from './js/declaration.js';
import { endReached, publishedSource, publishedSourceOf } from './js/published.js';
import { agrees, circuitSteps } from './js/circuit-fixture.js';
import { bindTerminalStatements, inlineTransport, publicTransport } from './js/provider-evidence.js';
import { estateFixtures, recordedAnswers, recordedVariant, replayAnswers, runEvents } from './js/estate-fixtures.js';
import { applyEstateFixtures, boardDrafts, boardSelection, draftSummary, recordedSummary, saveEstateFixtures, restoreFixtures } from './js/fixture-controls.js';
import { fixtureStore } from './js/fixture-store.js';
import { fixtureReader, revisionOf, recordOf } from './js/fixture-records.js';
import { inspectionOf, verifyFixture } from './js/inspection.js';
import { evidenceDraft, matches, parseEvidence, scopeOf } from './js/fixture-drafts.js';
import W from './data/inspect.json' with { type: 'json' };

const kept = RUNS[0], read = await keptReads(kept), runId = kept.id, base = '/workspace/runs/' + runId;
const run = await read(base), output = await read(base + '/output'), { events } = await read(base + '/events?after=0');
const records = runOf(recordsOf(events)), executions = runExecutions(records);
const cap = run.capability.subject, namespaceId = run.capability.namespace;
const path = '/workspace/circuits/' + cap + '/scenario', deck = await read(path);
const more = await Promise.all(['-turn', '-finish'].map(end => read(path + '?scenarioId=' + cap + end)));
const children = await Promise.all(['ask-system-one', 'generate-executive-financial-report', 'fetch-finance15-module']
  .map(c => read('/workspace/circuits/' + c + '/scenario?namespaceId=' + encodeURIComponent(namespaceId) + '&scenarioId=' + c)));
const chips = [scenarioConsole(deck, more), ...children.map(d => scenarioConsole(d))];
const boards = chips.flatMap(chip => chip.boards.map(fixtureContext));
const [entry, turn, finish, ask, report, moduleBoard] = boards;
const estate = { boards, executions, runId };

// The older archive predates the retained-run wrapper and its admission
// digest. Compute that field from the original opening request.
const opening = events.find(e => e.payload?.cellAltitude === 'mechanic').payload;
const digest = sha256(JSON.stringify(opening.inputShape.payload));
run.capability.inputDigest = events[0].payload.capability.inputDigest = digest;
const row = { status: 'READ', runId, run, output, namespaceId, capabilityId: cap,
  traceComplete: true, captureStatus: 'complete', latestCursor: events.length };

// The archive has the scenario reads. Use their actual operation identities,
// ports and declared fields in place of a second online operations read.
async function resolve(board) {
  const { doc } = board, d = [deck, ...more, ...children].find(s => s.scenarioId === doc.id);
  const dispatch = { capabilityIdPath: 'executionTarget', requestPath: 'dispatchRequest', resultPath: 'result' };
  const source = publishedSourceOf(doc, o => o.binding ??
    (doc.slots.find(s => s.id === o.slot)?.platform === 'generic-capability-invocation.v1' ? dispatch : null));
  return { ...board, source, examples: [], world: {},
    inputSchema: { type: 'object', properties: Object.fromEntries(doc.given.fields.map(f => [f.name, {}])) },
    operationIds: d.nodes.filter(n => n.kind === 'operation').map(n => n.semanticId), continues: board === entry || board === turn };
}

function review({ target = estate, keptRow = row, stream = events, signal = new AbortController().signal, lookup = resolve } = {}) {
  return estateFixtures(target, async path => {
    if (path === '/workspace/retained-runs/' + runId) return keptRow;
    assert.equal(path, base + '/events?after=0');
    return { runId, events: stream, latestCursor: events.length };
  }, signal, lookup);
}

test('linked-replay: a project with the whole world follows a recorded transition exactly once', async () => {
  const { rows } = await review();
  const { circuit, context, draft } = rows.find(x => x.board === entry);
  const [first, second] = circuit.phases;
  // The converted project resolves both scenarios. Its graph and the trace name the same transition.
  first.source = { ...first.source, goesOn: [{ outcome: first.expect.outcome, scenario: second.scenario }] };
  first.world = { [second.scenario]: second.source };
  const fixture = { ...draft, circuit, answers: first.answers, expect: { outcome: circuit.outcome } };
  const check = verifyFixture(inspectionOf(context), fixture);
  assert.equal(check.run.steps[0].run.outcome, first.expect.outcome);
  assert.equal(check.run.steps[1].name, second.scenario);
  assert.equal(check.state, 'incompleteFixture');
  assert.match(check.reason, /compose retained only a digest/);
  first.source.goesOn[0].scenario = circuit.phases[2].scenario;
  assert.equal(verifyFixture(inspectionOf(context), fixture).reason, W.transition);
});

test('the recorded digest survives a lossless SQL float round trip, including nested answers', () => {
  const text = '{"a":[5.483300000000000e+000,-1.250000000000000e-001,3],"text":"5.4833"}';
  const ref = { payloadRef: { digest: sha256(text) } };
  const value = JSON.parse(text);
  assert.equal(agrees(value, ref), true);
  assert.equal(matches(value, ref.payloadRef.digest), true);
  assert.equal(agrees({ ...value, text: '5.483300000000000e+000' }, ref), false);
  assert.equal(agrees({ ...value, a: [5.483300000000001, -0.125, 3] }, ref), false);
  assert.equal(agrees(undefined, ref), false);
  assert.equal(agrees(null, ref), false);
  assert.equal(agrees({ a: 0.12345678901234566 }, { payloadRef: { digest: sha256('{"a":1.234567890123457e-001}') } }), false);
});

function packet(operationId, wire) {
  const bytes = Buffer.from(wire), chunks = [];
  for (let i = 0; i < bytes.length; i += 49152) chunks.push({
    ordinal: chunks.length, data: gzipSync(bytes.subarray(i, i + 49152)).toString('base64'),
  });
  return { operationId, byteLength: bytes.length, digest: sha256(wire), chunks };
}

test('a chunked answer larger than the old receipt and a split UTF-8 scalar survive serialization and invocation checks', async () => {
  const value = { text: 'a'.repeat(49142) + '🚀' + 'x'.repeat(1600000) };
  const wire = JSON.stringify(value), id = cap + '.compose', item = packet(id, wire);
  assert.ok(item.byteLength > 1572864);
  const ref = v => ({ payloadRef: { digest: sha256(JSON.stringify(v)) } });
  const call = { ...opening, cellId: 'cell:mechanic:' + id, outcomeShape: ref(value) };
  const small = packet(id+'.other', '{}');
  const receipt = { contractId: 'fixture-evidence.v3', answers: [...Array(129).fill(small), item] };
  const result = JSON.parse(JSON.stringify({ ...output, fixtureEvidence: receipt }));
  const final = { outcomeContractId: result.contractId, outcomeShape: ref(result) };
  const root = { key: call.rootExecutionId, cells: [{ payload: call }], ends: [{ payload: final }], returned: { disposition: 'completed' } };
  const bind = () => replayAnswers(root, result, ref(opening.inputShape.payload).payloadRef.digest, [root], agrees);
  assert.deepEqual((await bind()).get(call), value);
  result.fixtureEvidence.answers.at(-1).chunks.pop();
  await assert.rejects(bind());
  final.outcomeShape = ref(result);
  await assert.rejects(bind());
});

test('chunk corruption, bad order, invalid lengths and oversized inflation stop replay', async () => {
  const text = JSON.stringify({ text: 'x'.repeat(60000) }), packetOfText = packet('test', text);
  const [a,b] = packetOfText.chunks;
  for (const patch of [{chunks: [b,a]}, {chunks:[a,a]}, {chunks:[a]}, {digest: sha256('changed')},
    {byteLength: packetOfText.byteLength+1}, {chunks:[a,{...b,data:'invalid'}]},
    {chunks:[{...a,data:gzipSync(Buffer.alloc(60000)).toString('base64')},b]}])
    await assert.rejects(answerWire({ ...packetOfText, ...patch }));
});

test('a bounded result receipt only supplies independently hashed answers in its invocation tree', () => {
  const given = { ...opening.inputShape.payload, captureFixtureEvidence: true };
  const ref = value => ({ payloadRef: { digest: sha256(JSON.stringify(value)) } });
  const operationId = cap + '.compose', value = opening.outcomeShape.payload;
  const item = { operationId, value };
  const receipt = { contractId: 'fixture-evidence.v1', answers: [item] };
  const result = { ...output, fixtureEvidence: receipt };
  const call = { ...opening, cellId: 'cell:mechanic:' + operationId,
    inputShape: { payload: given }, outcomeShape: ref(value) };
  const final = { outcomeContractId: result.contractId, outcomeShape: ref(result) };
  const root = { key: call.rootExecutionId, cells: [{ payload: call }], ends: [{ payload: final }],
    returned: { disposition: 'completed' } };
  const bind = (tree = [root]) => recordedAnswers(root, result, ref(given).payloadRef.digest, tree);
  assert.equal(bind().get(call), value);
  assert.equal(recordedAnswers(root, result, digest).size, 0);
  given.captureFixtureEvidence = false;
  assert.equal(bind().get(call), value);
  delete given.captureFixtureEvidence;
  assert.equal(bind().get(call), value);
  given.captureFixtureEvidence = true;
  receipt.answers.push(item);
  assert.equal(bind().size, 0); // output changed
  final.outcomeShape = ref(result);
  assert.equal(bind().size, 0); // one call, two receipts
  const nested = { ...call, rootExecutionId: 'nested' };
  const child = { key: 'nested', parent: root.key, invoking: call, cells: [{ payload: nested }] };
  assert.equal(bind([root, child]).get(nested), value);
  assert.equal(bind([root, { ...child, parent: 'foreign' }]).size, 0);
  receipt.answers.pop();
  final.outcomeShape = ref(result);
  assert.equal(bind([root, child]).size, 0); // ambiguous repeat
  for (const invalid of [{ ...item, operationId: 'another' }, { ...item, value: given },
    { ...item, value: { text: 'x'.repeat(262145) } }]) {
    receipt.answers = [invalid];
    final.outcomeShape = ref(result);
    if (invalid.value.text) call.outcomeShape = ref(invalid.value);
    assert.equal(bind().size, 0);
  }
  receipt.answers = [item];
  final.outcomeShape = call.outcomeShape = ref(result);
  assert.equal(bind().size, 0);

  const capability = ask.doc.id;
  const envelope = { executionTarget: capability, disposition: 'terminated', result: value };
  const end = { rootExecutionId: child.key, disposition: 'completed', outcomeVariant: 'ANSWERED', outcomeShape: ref(value) };
  const admitted = { ...child, capability, ends: [{ payload: end }], cells: [],
    returned: { disposition: 'completed', outcomeVariant: 'ANSWERED' } };
  call.outcomeVariant = 'terminated';
  call.outcomeShape = ref(envelope);
  assert.deepEqual(bind([root, admitted]).get(call), envelope);
  assert.equal(bind([root, { ...admitted, capability: 'another' }]).size, 0);
  assert.equal(bind([root, { ...admitted, invoking: { ...call } }]).size, 0);
  assert.equal(bind([root, admitted, { ...admitted, key: 'sibling' }]).size, 0);
  end.outcomeShape = ref(given);
  assert.equal(bind([root, admitted]).size, 0);
});

test('an ordinary admission can restore a digest-only request from its own matching receipt', () => {
  const given = opening.inputShape.payload;
  const ref = value => ({ payloadRef: { digest: sha256(JSON.stringify(value)) } });
  const operationId = opening.cellId.slice('cell:mechanic:'.length) + ':input';
  const input = ref(given), item = { operationId, wire: JSON.stringify(given) };
  const root = { key: opening.rootExecutionId, cells: [{ payload: { ...opening, inputShape: input } }],
    returned: { disposition: 'completed' } };
  const bind = (answers, admitted = digest) => {
    const result = { ...output, fixtureEvidence: { contractId: 'fixture-evidence.v2', answers } };
    const final = { outcomeContractId: result.contractId, outcomeShape: ref(result) };
    return recordedAnswers({ ...root, ends: [{ payload: final }] }, result, admitted).get(input);
  };
  assert.deepEqual(bind([item]), given);
  assert.equal(bind([item, item]), undefined);
  assert.equal(bind([item], sha256('unrelated')), undefined);
  assert.equal(bind([{ ...item, operationId: 'other:input' }]), undefined);
  assert.equal(bind([{ ...item, wire: JSON.stringify(output) }]), undefined);
});

test('opaque statement hops need a single connected chain and three agreeing public results', () => {
  const capability = ask.doc.id, key = executions[1].key, scenario = ask.doc.id;
  const result = opening.outcomeShape.payload;
  const ref = value => ({ payloadRef: { digest: sha256(JSON.stringify(value)) } });
  const host = ref(opening.inputShape), credential = ref(opening.outcomeShape);
  const end = { rootExecutionId: key, cellExecutionId: scenario, disposition: 'completed',
    outcomeVariant: 'RETURNED', outcomeContractId: ask.doc.then.contract, outcomeShape: { payload: result } };
  const step = (providerProfileId, inputShape, outcomeShape, outcomeVariant = 'SUCCESS') => ({
    payload: { ...end, cellAltitude: 'mechanic', cellId: 'cell:mechanic:' + providerProfileId,
      parentCellExecutionId: scenario, providerProfileId, inputShape, outcomeShape, outcomeVariant } });
  const child = { key, capability, ends: [{ payload: end }], returned: end, invoking: {
    disposition: 'completed', outcomeVariant: 'terminated', outcomeShape: {
      payload: { executionTarget: capability, disposition: 'terminated', result } } }, cells: [
    step('sfx-vault-file-host', opening.inputShape, host),
    step('sfx-estate-database-credential', host, credential),
    step('sfx-vault-secret-service-reference-carry', credential, credential),
    step('sfx-estate-database-run-statement', credential, end.outcomeShape, end.outcomeVariant),
  ] };
  const bind = change => {
    const tree = structuredClone(child), answers = new Map();
    change?.(tree, tree.cells.map(e => e.payload));
    bindTerminalStatements([tree], answers);
    return [...answers.values()];
  };
  const bound = bind();
  assert.equal(bound.length, 3);
  assert.ok(bound.every(v => v.binding.bindingReference === 'fixture:' + credential.payloadRef.digest));
  for (const change of [(_, ops) => ops[1].inputShape = credential, (_, ops) => ops[2].outcomeVariant = 'FAILED',
    (_, ops) => ops[0].rootExecutionId = cap, (_, ops) => ops[3].outcomeShape = ref(result),
    t => t.invoking.outcomeShape.payload.result = opening.inputShape.payload, t => t.ends[0].payload.disposition = 'failed'])
    assert.equal(bind(change).length, 0);
});

test('an inline transport needs matching body, assignment, statement, scenario and caller evidence', () => {
  const body = JSON.stringify(opening.outcomeShape.payload), contentType = 'application/json';
  const bindingId = opening.cellExecutionId, credentialInjectionRuleId = opening.cellId;
  const context = { credentialInjectionRuleId, timeoutMilliseconds: 12000 };
  const raw = { status: '200', body, context };
  const opaqueCredentialBinding = { bindingId, credentialInjectionRuleId };
  const input = { ...raw, context: { ...context, opaqueCredentialBinding } };
  const wire = { status: 'EXCHANGED', disposition: 'completed', httpStatus: 200, contentType,
    responseBodyText: body, responseBodyBytes: Buffer.from(body).toString('base64'), responseBodyHash: sha256(body),
    allowedResponseHeaders: { 'content-type': contentType, 'retry-after': null, location: null },
    ...context, opaqueCredentialBinding };
  const hash = value => sha256(canonical(value).replace('"timeoutMilliseconds":12000', '"timeoutMilliseconds":1.200000000000000e+004'));
  const ref = value => ({ payloadRef: { digest: hash(value) } });
  const receipt = { status: wire.status, disposition: wire.disposition, httpStatus: 200, contentType,
    inputDigest: sha256(canonical(input)), resultDigest: hash(wire), bodyBytes: Buffer.byteLength(body), responseBodyHash: sha256(body) };
  const bound = { rootExecutionId: cap, disposition: 'completed', outcomeVariant: 'BOUND',
    outcomeShape: { payload: { disposition: 'BOUND', opaqueBindingId: bindingId, credentialInjectionRuleId } } };
  const invoking = { outcomeShape: ref({ executionTarget: ask.doc.id, disposition: 'terminated', result: wire }) };
  const child = { parent: cap, capability: ask.doc.id, invoking, ends: [{ payload: { outcomeShape: ref(wire) } }] };
  const consumer = { outcomeShape: { payload: raw } };
  const close = { inputShape: { payload: raw }, outcomeShape: ref(wire) };
  const check = (patch = {}, steps = [bound], target = child) =>
    inlineTransport(target, [...steps, target.invoking], consumer, close, { ...receipt, ...patch });
  const { opaqueCredentialBinding: omitted, ...safe } = wire;
  assert.deepEqual(check(), safe);
  for (const patch of [{ bodyBytes: 0 }, { responseBodyHash: digest }, { inputDigest: digest }, { resultDigest: digest }, { httpStatus: 404 }])
    assert.equal(check(patch), undefined);
  assert.equal(check({}, [bound, bound]), undefined);
  assert.equal(check({}, [bound, { outcomeVariant: 'terminated' }]), undefined);
  assert.equal(check({}, [bound], { ...child, invoking: { outcomeShape: ref(raw) } }), undefined);
  assert.equal(check({}, [bound], { ...child, ends: [{ payload: { outcomeShape: ref(raw) } }] }), undefined);
  const shape = { payloadRef: { digest: receipt.inputDigest } };
  const sent = { rootExecutionId: child.capability, disposition: 'completed', outcomeShape: shape };
  const op = { rootExecutionId: child.capability, disposition: 'completed', cellId: opening.cellId, inputShape: shape, outcomeShape: ref(wire) };
  const replay = (transport, change = {}) => publicTransport(child, [bound, invoking], sent, op,
    { ...receipt, ...change }, [{ operationId: op.cellId.slice('cell:mechanic:'.length) + ':body', transport }]);
  assert.deepEqual(replay(safe), safe);
  assert.equal(replay({ ...safe, responseBodyText: 'changed' }), undefined);
  assert.equal(replay(wire), undefined);
  assert.equal(replay(safe, { inputDigest: digest }), undefined);
  assert.equal(publicTransport({ ...child, ends: [{payload:{outcomeShape:ref(raw)}}] },
    [bound, invoking], sent, op, receipt, [{operationId: op.cellId.slice('cell:mechanic:'.length) + ':body', transport: safe}]), undefined);
});

test('SQL numbers and escaped page text keep their original identity without rounding edited fields', () => {
  const raw = '{"name":"A\\u00A0B","rows":[1.0000,3.4500,3.141592653589793e+000]}';
  const parsed = parseEvidence(raw);
  assert.equal(matches(parsed, sha256(raw)), true);
  parsed.rows[0] += 0.00001;
  assert.equal(matches(parsed, sha256(raw)), false);
  assert.throws(() => parseEvidence('{"broken":2.2'));
});

test('a wire receipt restores the UTF-8 transport only with its matching independent receipt', () => {
  const given = opening.inputShape.payload;
  const ref = value => ({ payloadRef: { digest: sha256(JSON.stringify(value)) } });
  const text = JSON.stringify(opening.outcomeShape.payload);
  const value = { status: 'EXCHANGED', disposition: 'completed', httpStatus: 200,
    contentType: 'application/json', responseBodyText: text, responseBodyHash: sha256(text) };
  const { responseBodyHash, ...before } = value;
  const full = { ...before, responseBodyBytes: Buffer.from(text).toString('base64'), responseBodyHash };
  const operationId = cap + '.compose';
  const http = { ...value, bodyBytes: Buffer.byteLength(text) };
  delete http.responseBodyText;
  const call = { ...opening, cellId: 'cell:mechanic:' + operationId, inputShape: { payload: given }, outcomeShape: ref(full) };
  const bind = (header, body) => {
    const answers = [{ operationId: operationId + ':http', wire: JSON.stringify(header) },
      { operationId: operationId + ':body', wire: body }];
    const result = { ...output, fixtureEvidence: { contractId: 'fixture-evidence.v2', answers } };
    const final = { outcomeContractId: result.contractId, outcomeShape: ref(result) };
    const root = { key: call.rootExecutionId, cells: [{ payload: call }], ends: [{ payload: final }],
      returned: { disposition: 'completed' } };
    return recordedAnswers(root, result, ref(given).payloadRef.digest).get(call);
  };
  assert.deepEqual(bind(http, JSON.stringify(value)), full);
  assert.equal(bind({ ...http, bodyBytes: 0 }, JSON.stringify(value)), undefined);
  assert.equal(bind({ ...http, httpStatus: 404 }, JSON.stringify(value)), undefined);
  assert.equal(bind(http, JSON.stringify({ ...value, responseBodyText: text + ' ' })), undefined);
  assert.equal(bind(http, '{'), undefined);
});

test('a completed transport needs its own retained, declared success status', () => {
  const variants = [{ id: 'EXCHANGED', classification: 'success' }, { id: 'HTTP_ERROR', classification: 'failure' }];
  const response = { disposition: 'completed', status: 'EXCHANGED', httpStatus: 200 };
  const end = { disposition: 'completed', outcomeVariant: 'completed', outcomeShape: { payload: response } };
  assert.equal(recordedVariant(end, variants), 'EXCHANGED');
  assert.equal(endReached(response, variants), 'EXCHANGED');
  assert.equal(endReached({ ...response, disposition: 'refused' }, variants), null);
  assert.equal(recordedVariant({ ...end, outcomeClassification: 'failure' }, variants), 'completed');
  assert.equal(recordedVariant({ ...end, outcomeShape: { payloadRef: { digest } } }, variants), 'completed');
  assert.equal(recordedVariant({ ...end, outcomeVariant: 'OTHER' }, variants), 'OTHER');
  for (const bad of [{ status: 'HTTP_ERROR' }, { status: 'OTHER' }, { statusCode: 401 }, { httpStatus: 503 }, { outcomeVariant: 'HTTP_ERROR' }])
    assert.equal(recordedVariant({ ...end, outcomeShape: { payload: { ...response, ...bad } } }, variants), 'completed');
});

test('a joined chip keeps each pinned scenario, and Apply selects separate parent and child drafts once', async () => {
  assert.deepEqual(chips[0].boards.map(b => b.scenario.id), [cap, cap + '-turn', cap + '-finish']);
  const { rows } = await review();
  const on = board => rows.find(x => x.board === board);
  assert.deepEqual(rows.filter(x => x.draft).map(x => x.board.doc.id), [entry, finish, ask, report, moduleBoard].map(b => b.doc.id));
  assert.ok(boards.every(b => !boardDrafts(b).length));
  assert.equal(on(turn).reason, W.noResponse);
  assert.equal(on(finish).draft.expect.response, output);
  assert.equal(on(finish).draft.reason, W.noInput);
  assert.equal(on(ask).draft.reason, W.pending);
  assert.equal(on(report).draft.expect.response, output.invocationResult.result);
  const { context, draft } = on(entry), view = inspectionOf(context);
  assert.equal(draft.given, opening.inputShape.payload);
  assert.notEqual(draft.given.contractId, context.doc.given.contract);
  assert.equal(draft.answers['prepare-catalogue'], opening.outcomeShape.payload);
  assert.equal(verifyFixture(view, draft).state, 'scenarioMatch');
  assert.equal(verifyFixture(view, { ...draft, intermediate: false }).state, 'scenarioMatch');
  assert.throws(() => evidenceDraft(view, scopeOf(view, context),
    { ...draft.evidence, inputContract: undefined }, draft.expect.outcome), { message: W.invalidDraft });
  const calls = rows.filter(x => x.board === moduleBoard);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].reason, W.noResponse);
  assert.equal(calls[0].draft.expect.outcome, 'FETCHED');
  assert.equal(applyEstateFixtures(rows).size, 5);
  assert.equal(applyEstateFixtures(rows).size, 0);
  const whole = boardSelection(entry);
  assert.equal(whole.expect.outcome, 'RETURNED');
  assert.deepEqual(whole.circuit.phases.map(p => p.expect.outcome), ['LOOP', 'STOP', 'RETURNED']);
  assert.equal(whole.circuit.phases[1].children.act[0].capability, report.doc.id);
  assert.equal(whole.circuit.recorded.length, executions.length);
  assert.ok(whole.circuit.recorded.some(c => c.failed));
  const record = recordedSummary(whole.circuit.recorded);
  assert.ok(record.includes('Scenario visits (' + events.filter(e => e.payload?.cellAltitude === 'scenario' &&
    e.payload.testimonyType === 'cell-execution-testimony.v1').length + ')'));
  assert.ok(record.includes('Skipped during import') && record.includes('bytes'));
  assert.ok(record.includes(W.noSuccess) || record.includes(W.childMissing));
  assert.doesNotMatch(record, /sha256:|payloadRef/);
  const check = verifyFixture(view, whole);
  assert.equal(check.state, 'incompleteFixture');
  assert.match(check.reason, /compose retained only a digest/);
  assert.equal(check.run.steps.length, 2);
  for (const item of rows.filter(x => x.draft)) {
    const selected = boardSelection(item.board);
    assert.equal(boardDrafts(item.board).length, 1);
    assert.equal(selected.evidence.cursor, item.cursor);
    assert.ok(selected.label.includes(String(item.cursor)));
    if (item.board !== entry) assert.equal(verifyFixture(inspectionOf(item.context), selected).state, 'notRun');
  }
  assert.equal(boardDrafts(fixtureContext(chips[0].boards[0]))[0], boardSelection(entry));
  assert.equal(boardDrafts({ ...entry, pin: { ...entry.pin, version: finish.pin.version } })[0], boardSelection(finish));
});

test('a fresh Explorer rebuilds the saved parent and child boards from retained evidence and keeps edits and removals', async () => {
  let kept = null, writes = 0, captures = 0;
  const send = async (url, init) => {
    assert.equal(url, '/workspace/fixture-drafts');
    const path = 'explorer-v1';
    if (!init.body) return Response.json({ contractId: 'fixture-draft.v1', path, kept });
    const data = JSON.parse(init.body);
    assert.deepEqual(Object.keys(data), ['path', 'content']);
    assert.equal(data.path, path);
    kept = { content: data.content };
    writes++;
    return Response.json({ contractId: 'fixture-draft-kept.v1', path });
  };
  const fresh = () => boards.map(b => ({ ...b, held: { key: revisionOf(b), drafts: [] } }));
  const first = fresh(), rows = (await review()).rows.map(r => ({ ...r, board: first[boards.indexOf(r.board)] }));
  const store = fixtureStore(send);
  let saved;
  const written = new Promise(resolve => { saved = resolve; });
  await store.load();
  store.watch(() => { if (store.status !== 'saving' && writes) saved(store.status); }, new AbortController().signal);
  assert.equal(saveEstateFixtures(rows, estate, store).size, 5);
  assert.equal(await written, 'saved');
  assert.equal(writes, 1);
  const persisted = await fixtureStore(send).load();
  assert.equal(persisted.length, 5);
  assert.doesNotMatch(JSON.stringify(persisted), /"(given|answers|response|payload|source|steps|asks|verdict|phases)":/);
  const reload = async () => {
    const next = fresh(), context = { ...next[0], estate: { boards: next } };
    const reader = fixtureReader(async p => p === base + '/events?after=0' ? { runId, events } : row,
      async (identities, read, signal) => {
        captures++;
        return estateFixtures(identities, read, signal, b => resolve(boards[next.indexOf(b)]));
      });
    const client = fixtureStore(send);
    await restoreFixtures(context, new AbortController().signal, client, reader);
    assert.equal(context.held.restoreFailed, false);
    return next;
  };
  const next = await reload();
  assert.equal(captures, 1);
  assert.deepEqual(next.map(b => boardDrafts(b).length), [1, 0, 1, 1, 1, 1]);
  const root = boardDrafts(next[0])[0];
  assert.deepEqual(root.circuit.phases.map(p => p.expect.outcome), ['LOOP', 'STOP', 'RETURNED']);
  assert.equal(root.circuit.phases[1].children.act[0].capability, report.doc.id);
  assert.equal(root.gap, boardSelection(first[0]).gap);
  assert.deepEqual(root.circuit.recorded, boardSelection(first[0]).circuit.recorded);
  const other = { evidence: { id: RUNS[1].id } };
  const linked = { estate: { runId }, held: { selected: other, drafts: [other, root] } };
  assert.equal(boardSelection(linked), root);
  const foreign = { estate: { runId }, held: { selected: other, drafts: [other] } };
  assert.equal(boardSelection(foreign), null);
  const deferred = { reference: other.evidence };
  foreign.held.drafts = [deferred];
  assert.equal(boardSelection(foreign), null);
  foreign.estate.runId = other.evidence.id;
  assert.equal(boardSelection(foreign), deferred);
  linked.held.selectedRun = runId;
  assert.equal(boardSelection(linked), other);
  const summary = draftSummary(next, runId);
  assert.match(summary, /Drafts from this run \(5\)/);
  assert.match(summary, /compose retained only a digest/);
  assert.ok(summary.includes(ask.doc.id) && summary.includes(W.noInput));
  const child = boardDrafts(next[3])[0];
  const supplied = { answers: { answer: child.evidence.response } };
  await store.change([recordOf(revisionOf(ask), { ...child, supplied })], [boardDrafts(next[5])[0].recordId]);
  assert.equal(store.status, 'saved');
  const final = await reload();
  assert.deepEqual(final.map(b => boardDrafts(b).length), [1, 0, 1, 1, 1, 0]);
  assert.deepEqual(boardDrafts(final[3])[0].supplied, supplied);
  assert.equal(boardDrafts(final[3])[0].recordId, child.recordId);
  assert.equal(boardDrafts(final[0])[0].recordId, root.recordId);
  assert.match(draftSummary(final, runId), /Drafts from this run \(4\)/);
});

test('failed saves remain pending, require readback and merge changes without erasing another board', async () => {
  const { rows } = await review();
  const records = rows.filter(r => r.draft).map(r => recordOf(revisionOf(r.board), r.draft, estate));
  const [parent, child] = records;
  let kept = null, acknowledgeOnly = true, corrupt = false, writes = 0;
  const send = async (_, init) => {
    const path = 'explorer-v1';
    if (!init.body) return Response.json({ contractId: 'fixture-draft.v1', path, kept: corrupt ? { content: 'broken' } : kept });
    writes++;
    if (!acknowledgeOnly) kept = { content: JSON.parse(init.body).content };
    return Response.json({ contractId: 'fixture-draft-kept.v1', path });
  };
  const a = fixtureStore(send), b = fixtureStore(send);
  await Promise.all([a.load(), b.load()]);
  await a.change([parent]);
  assert.equal(a.status, 'unsaved');
  assert.deepEqual(await a.load(), [parent]);
  acknowledgeOnly = false;
  await b.change([child]);
  await a.flush();
  assert.equal(a.status, 'saved');
  const saved = () => fixtureStore(send).load();
  assert.deepEqual((await saved()).map(r => r.id), [child.id, parent.id]);
  const stale = fixtureStore(send);
  await stale.load();
  await a.change([], [parent.id]);
  await stale.change([{ ...parent, supplied: { answers: {} } }]);
  assert.equal(stale.status, 'unsaved');
  assert.deepEqual((await saved()).map(r => r.id), [child.id]);
  corrupt = true;
  const before = writes;
  await b.change([], [child.id]);
  assert.equal(b.status, 'unsaved');
  assert.equal(writes, before);
  corrupt = false;
  await b.flush();
  assert.equal(b.status, 'saved');
  assert.deepEqual(await saved(), []);
});

test('a caller binds the executed child result and cannot substitute its own recorded answer', async () => {
  // Isolate the named-call boundary, using the independent provider,
  // scenario and caller returns. This does not qualify the archived run.
  const cell = id => events.find(e => e.payload?.cellId === id).payload;
  const provider = cell('cell:mechanic:ask-system-one.answer');
  const end = cell('cell:scenario:ask-system-one');
  const call = cell('cell:mechanic:' + cap + '.select');
  const dispatch = (await resolve(turn)).source.steps.find(s => s.name === 'select');
  const answer = (await resolve(ask)).source.steps.find(s => s.name === 'answer');
  const phase = (event, step) => {
    const scenario = event.cellId, expect = { outcome: event.outcomeVariant };
    const source = publishedSource({ id: scenario, operations: [], outcomes: [{ id: expect.outcome, classification: 'success' }] });
    return { scenario, expect, source: { ...source, steps: [step] }, children: {}, answers: {}, references: [] };
  };
  const child = phase(end, answer), parent = phase(call, dispatch);
  const given = { executionTarget: call.outcomeShape.payload.executionTarget, dispatchRequest: opening.inputShape.payload };
  child.input = { payloadRef: { digest } };
  child.answers[answer.name] = provider.outcomeShape.payload;
  const nested = { capability: given.executionTarget, phases: [child], outcome: end.outcomeVariant, expected: end.outcomeShape };
  parent.children[dispatch.name] = [nested];
  parent.answers[dispatch.name] = output;
  const circuit = { capability: cap, phases: [parent], outcome: call.outcomeVariant, expected: call.outcomeShape };
  function replay() {
    const steps = circuitSteps(circuit, given, { kernel: 'node' });
    let result = steps.next();
    while (!result.done) result = steps.next();
    return result.value;
  }
  const result = replay();
  assert.equal(result.holds, true, result.reason);
  assert.deepEqual(result.result, call.outcomeShape.payload);
  const view = inspectionOf(await resolve(turn));
  const fixture = { circuit, given, answers: parent.answers, expect: { outcome: circuit.outcome, response: call.outcomeShape.payload } };
  assert.equal(verifyFixture(view, fixture).state, 'success');
  const invoked = result.steps[0].run.steps[0];
  assert.equal(invoked.calls[0].executed, true);
  assert.equal(invoked.calls[0].mocked, undefined);
  assert.equal(invoked.runs[0].steps[0].run.steps[0].calls[0].mocked, true);
  parent.children[dispatch.name] = [{ ...nested, phases: [], reason: W.mismatch }];
  assert.equal(replay().reason, W.mismatch);
  parent.children[dispatch.name] = [{ ...nested, phases: [], reason: W.statusDigest }];
  assert.equal(verifyFixture(view, fixture).state, 'incompleteFixture');
  assert.equal(replay().reason, W.statusDigest);
  parent.children[dispatch.name] = [nested];
  // Each iteration has its own checks, even for identical requests.
  const each = { ...dispatch, bound: { ...dispatch.bound, each: 'items', limit: 2 } };
  const repeated = { ...parent, source: { ...parent.source, steps: [each] },
    children: { [dispatch.name]: [nested, { ...nested }] } };
  const pair = [call.outcomeShape.payload, call.outcomeShape.payload];
  const batch = { ...fixture, given: { items: [given, given] },
    circuit: { ...circuit, phases: [repeated], expected: { payload: pair } },
    expect: { ...fixture.expect, response: pair } };
  assert.equal(verifyFixture(view, batch).state, 'success');
  repeated.children[dispatch.name][1].expected = { payload: output };
  assert.equal(verifyFixture(view, batch).reason, W.responseMismatch);
  repeated.children[dispatch.name].pop();
  assert.equal(verifyFixture(view, batch).reason, W.childMismatch);
  nested.expected = {};
  assert.equal(replay().reason, W.noResponse);
  nested.expected = end.outcomeShape;
  child.answers[answer.name] = { ...provider.outcomeShape.payload, success: false };
  assert.equal(replay().reason, W.noSuccess);
  child.answers[answer.name] = { ...provider.outcomeShape.payload };
  delete child.answers[answer.name].detail;
  assert.equal(replay().reason, W.responseMismatch);
  given.dispatchRequest = output;
  assert.equal(replay().reason, W.inputMismatch);
  given.executionTarget = cap;
  assert.equal(replay().reason, W.childMismatch);
  delete parent.children[dispatch.name];
  assert.equal(replay().reason, W.childMissing);
});

test('an independent terminal assertion can anchor a circuit without an opening assertion', async () => {
  const stream = events.map(e => e.payload === opening || e.payload?.cellId === 'cell:scenario:' + cap ?
    { ...e, payload: { ...e.payload, outcomeShape: undefined } } : e);
  const { rows } = await review({ stream });
  const first = rows.find(r => r.board === entry);
  assert.equal(first.draft.evidence.wholeOnly, true);
  assert.equal(first.draft.expect.response, output);
  assert.equal(first.draft.expect.outcome, 'RETURNED');
  assert.deepEqual(first.draft.answers, {});
  assert.equal(first.circuit.phases[0].expect.outcome, 'LOOP');
  assert.equal(rows.find(r => r.board === finish).draft.expect.response, output);
});

test('a sole operation result can feed the next scenario without proving the opening scenario', async () => {
  const stream = events.map(e => e.payload?.cellId === 'cell:scenario:' + cap ?
    { ...e, payload: { ...e.payload, outcomeShape: undefined } } : e);
  const { rows } = await review({ stream });
  const first = rows.find(r => r.board === entry);
  assert.deepEqual(first.draft.answers, {});
  const board = { ...entry, held: { drafts: [], ask: null } };
  applyEstateFixtures([{ ...first, board }]);
  const draft = boardSelection(board);
  assert.equal(draft.opening, null);
  assert.equal(draft.answers['prepare-catalogue'], opening.outcomeShape.payload);
  assert.equal(draft.expect.response, output);
  const replay = verifyFixture(inspectionOf(first.context), draft);
  assert.equal(replay.run.steps.length, 2);
  assert.match(replay.reason, /compose retained only a digest/);
});

test('an opening match cannot advance through a missing admission', async () => {
  const end = events.find(e => e.payload?.cellId === 'cell:scenario:' + cap);
  const stream = events.map(e => e.payload?.sourceCellExecutionId === end.payload.cellExecutionId ?
    { ...e, payload: { ...e.payload, admissionDisposition: 'refused' } } : e);
  const { rows } = await review({ stream });
  assert.equal(rows.find(x => x.board === entry).circuit.reason, W.transition);
});

test('selecting one child execution cannot borrow a sibling’s response or escape its parent', async () => {
  const [first, second] = executions.filter(x => x.capability === moduleBoard.doc.id);
  const target = { ...estate, boards: [moduleBoard], child: second.key };
  const { rows, recorded } = await review({ target });
  assert.equal(rows.length, 1);
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].cursor, rows[0].cursor);
  assert.equal(rows[0].reason, W.noResponse);
  target.child = first.key;
  const selected = (await review({ target })).rows[0];
  assert.equal(selected.draft.evidence.rootExecutionId, first.key);
  const stream = events.map(e => e.kind === 'nested-capability-invocation.v1' && e.payload.rootExecutionId === first.key ?
    { ...e, payload: { ...e.payload, invokingCellExecutionId: second.invocation.invokingCellExecutionId } } : e);
  assert.equal((await review({ target, stream })).rows.length, 0);
  // Deduplication is per occurrence even for identical fixture data.
  const other = events[rows[0].cursor - 1].payload;
  const evidence = { ...selected.draft.evidence, cursor: rows[0].cursor, rootExecutionId: other.rootExecutionId, cellExecutionId: other.cellExecutionId };
  const board = { ...moduleBoard, held: { drafts: [], ask: null } };
  const items = [{ ...selected, board }, { ...selected, board, draft: { ...selected.draft, evidence } }];
  applyEstateFixtures([...items, ...items]);
  assert.deepEqual(boardDrafts(board).map(f => f.evidence.rootExecutionId), [first.key, second.key]);
  assert.notEqual(...boardDrafts(board).map(f => f.label));
});

test('only a complete matching capture and the exact operation sequence supply evidence', async () => {
  await assert.rejects(review({ keptRow: { ...row, namespaceId: cap } }), { message: W.foreign });
  await assert.rejects(review({ keptRow: { ...row, traceComplete: false } }), { message: W.incomplete });
  await assert.rejects(review({ stream: events.slice(1) }), { message: W.incomplete });
  await assert.rejects(review({ signal: AbortSignal.abort() }), { name: 'AbortError' });
  const target = { ...estate, boards: [entry] };
  const change = values => events.map(e => e.payload === opening ? { ...e, payload: { ...opening, ...values } } : e);
  assert.equal((await review({ target, stream: change({ inputShape: opening.outcomeShape }) })).rows[0].reason, W.digest);
  assert.equal((await review({ target, stream: change({ cellId: opening.parentCellExecutionId }) })).rows[0].reason, W.mismatch);
  const end = events.find(e => e.payload?.cellId === 'cell:scenario:' + cap);
  const stream = events.map(e => e === end ? { ...e, payload: { ...e.payload, outcomeClassification: 'failure' } } : e);
  assert.equal((await review({ target, stream })).rows[0].reason, W.noSuccess);
  const noAnswer = (await review({ target, stream: change({ parentCellExecutionId: null }) })).rows[0];
  assert.deepEqual(Object.keys(noAnswer.draft.answers), []);
  const foreign = { ...row, output: { ...output, invocationResult: undefined } };
  assert.equal((await review({ keptRow: foreign })).rows.find(x => x.board === report).reason, W.noResponse);
});

test('event pages join at the last contiguous cursor and preserve the original run identity', async () => {
  const n = 74, pages = [{ runId, events: events.slice(0, n), hasMore: true, nextCursor: n },
    { runId, events: events.slice(n), latestCursor: events.length }];
  let i = 0;
  const all = await runEvents(runId, async path => {
    assert.equal(path, base + '/events?after=' + (i ? n : 0));
    return pages[i++];
  });
  assert.equal(all.length, events.length);
  await assert.rejects(runEvents(runId, async () => ({ ...pages[0], runId: RUNS[1].id })), { message: W.foreign });
  await assert.rejects(runEvents(runId, async () => ({ ...pages[0], nextCursor: n - 1 })), { message: W.incomplete });
});

test('the report keeps deep child links intact for this objective', () => {
  const to = x => '/circuit/explorer?' + new URLSearchParams({ capability: x.capability, namespace: namespaceId, run: runId, ...(x.parent ? { child: x.key } : {}) });
  const tree = executionsOf(executions, { run: records, runId, to });
  const doc = runsDocument(cap, [{ id: runId, state: run.state, how: run.capability.operation, source: base, executions: tree }]);
  const links = doc.runs[0].executions.executions.map(x => x.to);
  assert.ok(links.some(link => link.length > 600));
  assert.deepEqual(links, executions.map(to));
});
