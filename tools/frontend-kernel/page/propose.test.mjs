// Test 3. The reader's retained drawing revision and independent qualification.
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/propose.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mine } from '../compose.mjs';
import { readAll } from './consumer-bases.mjs';
import { linkedPage, pageLinks } from '../../../live-circuit/circuit/agent/js/page-project.js';
import { startPreview, observePreview, canPreview, pageMonitor, workspaceApi, typeIn, editorShortcuts } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { projectFiles } from '../../../live-circuit/circuit/agent/js/project-files.js';
import { explorerHtml } from '../../../live-circuit/circuit/agent/js/editor.js';
import { inputs, hold } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { ctx, initial, spansOf, standsOf, scenarioSej, apply, shellHtml, targets, acceptVerification, proofOf } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { fill } from '../../../live-circuit/circuit/sej/js/model.js';
import { projectExperience, projectCommands, transformTurn, transformationOf, savedTransformation, proposalSteps } from '../../../live-circuit/circuit/agent/js/project-experience.js';
import { foldEdits } from '../../../live-circuit/circuit/agent/js/ide.js';
import { contracts, W } from '../../../live-circuit/circuit/agent/js/data.js';
import { proposalEdits, readScenarios, componentSourceOf } from '../../../live-circuit/circuit/agent/js/scenarios.js';
import { problems, inlined } from '../../../live-circuit/circuit/contract-check.js';
import { form, run, twinOf, answerForm } from '../../../docs/coding-agent/propose-project-scenarios/form.mjs';
import { derive } from '../../../docs/coding-agent/propose-project-scenarios/derive.mjs';
import question from '../../../docs/coding-agent/propose-project-scenarios/question.json' with { type: 'json' };
import models from '../../../docs/coding-agent/transformation-agent/models.json' with { type: 'json' };
import schema from '../../../live-circuit/circuit/agent/frontend/contracts/propose-project-scenarios-request.schema.json' with { type: 'json' };
import { turn } from '../../../docs/coding-agent/transformation-agent/form.mjs';
import { digest, readPublished } from '../../../docs/coding-agent/publish-project-scenarios/form.mjs';
// The kept design project's starting states, shared with the consumer fixtures (consumer-fixtures.test.mjs).
import { D, R, rev, current, request, scopes, replies, reply, alternatives, services, options, off, on, verified, check, verifyRequest, fixtureServices,
  publicationRequest, broken, repair, scenario, debugRequest, reproduce, reviewedFix, transformRequest, agent, approvedDebug, subjects } from './consumer-bases.mjs';
import agentFixtures from './fixtures/consumers/transformation-agent.json' with { type: 'json' };

// What the agent hands back from a turn beside its outcome: the reading, its SEJ and the documents, the next state, the repair.
const handing = () => { const handed = []; return { handed, hand: x => handed.push(x) }; };
// The transformation-agent run as the page reads it today: the outcome beside what was handed back. No contract yet carries the
// products to the page (the outcome names them only by digest).
async function transformRun(input, more = {}) {
  const { handed, hand } = handing();
  const outcome = await turn('transform', input, { D, agent, services: { ...services, read: () => ({ ...options, request }), current: () => true, hand, ...more } });
  return JSON.parse(JSON.stringify({ ...handed[0], ...outcome }));
}

test('derive still holds the request, callbacks, reach, guards and the optional page reading', () => {
  const events = derive(request);
  assert.ok(events.length);
  for (const e of events) {
    assert.ok(request.sej.ports.some(p => e.port === p.port && e.source === p.source));
    assert.ok(e.reaches.every(id => request.sej.sources.some(s => s.id === id)));
    for (const g of e.guards) assert.ok(request.sej.sources.find(s => s.id === g.circuit).steps.find(s => s.name === g.step).guard);
  }
  assert.ok(events.some(e => e.guards.length));
  const element = { tag: 'button', text: 'Open', attributes: {} };
  assert.deepEqual(derive({ ...request, shown: [element] }), events);
  for (const bad of [{revision:'bad'}, {files:[]}, {sej:{...request.sej,sources:[]}}, {requestId:'bad'},
    {shown:'page'}, {shown:[{text:'no tag',attributes:{}}]}, {shown:[{tag:'g',attributes:'x'}]},
    {shown:Array(schema.properties.shown.maxItems + 1).fill(element)}]) {
    assert.throws(() => derive({ ...request, ...bad }), { code: 'PROPOSAL_REQUEST_INVALID' });
  }
});

test('the qualification and Transform independently account for the same first revision', () => {
  const only = { ...scopes, inScope: [D.obligations.obligations[0].id], members: [] };
  const held = R.resolution(only).filter(x => x.disposition === D.ruleset.proposes);
  assert.deepEqual(held.map(x => x.trigger.action).sort(), JSON.parse(inputs[D.evidence.real.file]).matchedControls.sort());
  assert.deepEqual(R.document(only).coverage, D.qualification.coverage);
  const { document, resolution, choices, inference } = off.output;
  hold('document', document, 'answer');
  hold('resolution', resolution, 'record');
  assert.deepEqual(document.unassigned, []);
  assert.equal(document.coverage.claimed, D.qualification.coverage.steps);
  assert.deepEqual(choices.map(x => x.action), Object.keys(verified.accepted));
  assert.deepEqual(inference.inferences, D.inference.inferences.map(r => ({ ...r, contractId: models.infer.output })));
  assert.deepEqual(question.plain, D.wording.plain);
  for (const r of resolution.answers) {
    assert.ok(r.disposition === D.ruleset.proposes || choices.some(x => x.action === r.action));
  }
});

test('keep three project edits only on the same reading, checked by content', () => {
  const { output } = off, revision = { ...current, project: request.project };
  const edits = proposalEdits(output, revision, contracts);
  assert.deepEqual(edits.map(e => e.file), ['scenarios/resolution.json', 'scenarios/inference.json', 'scenarios/scenarios.json']);
  const files = Object.fromEntries(edits.map(e => [e.file, e.text]));
  const read = readScenarios(files, revision, inlined(contracts.get('frontend/contracts/flow/project-scenarios.v1.schema.json'), contracts.values()));
  assert.deepEqual(read.doc, output.document);
  assert.ok(read.same);
  assert.equal(proposalEdits(output, { ...revision, project: request.project + '-other' }, contracts), null);
  assert.equal(proposalEdits(output, { ...revision, sources: {} }, contracts), null);
  for (const key of ['document', 'resolution', 'inference']) {
    const stale = { ...output, [key]: { ...output[key], revision: sha256('other') } };
    assert.equal(proposalEdits(stale, revision, contracts), null);
  }
  const altered = structuredClone(output);
  altered.document.scenarios[0].operations[0].at[0].circuit = 'unknown-source';
  assert.throws(() => proposalEdits(altered, revision, contracts), /BINDING_MISMATCH/);
});

// Every part's component-source.v1 (the reader's refusals are its consumer fixtures, fixtures/consumers/scenarios-js.json): the spans
// the review opens, each joined at the imported commit with lines within its file and the import's link.
test('every part of every scenario answers its component-source.v1 at the imported commit', () => {
  const contract = inlined(contracts.get('frontend/contracts/flow/component-source.v1.schema.json'), contracts.values()), seen = new Set(), departs = [];
  for (const sc of R.document(verified).scenarios) {
    const parts = [...sc.input.fields.map(f => 'field:' + f.name), ...sc.outcomes.map(v => 'variant:' + v.id),
      ...sc.operations.map(o => 'operation:' + o.id), ...scenarioSej(D, sc).steps.filter(s => s.provider).map(s => 'provider:' + s.provider)];
    for (const part of new Set(parts)) {
      // Each span the review opens that serves an operation, at its lines: a file no circuit was drawn for names none.
      const spans = spansOf(D, verified, sc, part).filter(x => x.serves), read = componentSourceOf(D, sc.id, part, spans, standsOf(D, verified, sc));
      if (!spans.length) { assert.equal(read, null, part); continue; }
      departs.push(...problems(contract, read).map(p => `${sc.id}/${part} ${p}`));
      assert.deepEqual(read.spans.map(x => [x.circuit ?? null, x.path, x.operation, x.lines, x.link]),
        spans.map(x => [x.circuit === x.path ? null : x.circuit, x.file, x.serves, x.lines, x.link]), part);
      for (const { path, lines: [a, b] } of spans) {
        const first = D.project.from.files.find(f => f.path === path).origin?.first ?? 1;
        assert.ok(first <= a && a <= b && b < first + D.code[path].split('\n').length, `${path}:${a}-${b}`);
      }
      if (read.spans.length) seen.add(read.part.kind);
    }
  }
  assert.deepEqual([...seen].sort(), ['input', 'operation', 'outcome', 'provider']);
  assert.deepEqual(departs, []);
});

test('only a label may change and wording off asks no wording question', () => {
  assert.equal(question.most, undefined);
  assert.doesNotMatch(question.instruction.join(' '), /propose .{0,20}scenarios|at most|event port/i);
  assert.equal(answerForm().properties.scenarios, undefined);
  assert.equal(answerForm().properties.port, undefined);
  assert.equal(answerForm().properties.recommendation.properties.candidates.maxItems, undefined);
  assert.equal(answerForm().properties.obligations.maxItems, undefined);
  assert.equal(on.output.questions.length, off.output.questions.length + 1);
  assert.equal(off.output.questions.some(q => q.role === 'word'), false);
  assert.deepEqual(on.output.resolution, off.output.resolution);
  const withoutLabels = doc => ({ ...doc, scenarios: doc.scenarios.map(({label, ...rest}) => rest) });
  assert.deepEqual(withoutLabels(on.output.document), withoutLabels(off.output.document));
  assert.notDeepEqual(on.output.document.scenarios, off.output.document.scenarios);
});

test('the fixture twin replays only exact recorded questions in either mode', async () => {
  const twin = twinOf({ request, replies });
  assert.deepEqual(twin.steps, form.steps);
  assert.throws(() => twinOf({ request, answered: {} }), /RECORDING_REQUIRED/);
  for (const [wording, expected] of [[true, on], [false, off]]) {
    const { output } = await twin.run(request, { ...options, wording, services: { ...services, ask: assert.fail } });
    assert.deepEqual(output, expected.output);
  }
  await assert.rejects(twin.run({ ...request, revision: sha256('later') }, options), /MISMATCH/);
});

test('Transform leaves the declared ambiguity to the engineer and drops late answers', async () => {
  const result = await transformRun(transformRequest);
  assert.equal(result.status, 'EXCEPTION');
  assert.deepEqual(result.output, off.output);
  assert.deepEqual([result.exception.action, result.exception.candidates], [off.output.choices[0].action, off.output.choices[0].ids]);
  await assert.rejects(transformRun(transformRequest, { current: () => false }), /STALE_REVISION/);
  await assert.rejects(run({ ...request, revision: sha256('other') }, options), /REVISION_MISMATCH/);
  await assert.rejects(run(request, { ...options, accounts: [] }), /UNRESOLVED|UNACCOUNTED/);
  await assert.rejects(run(request, { ...options, services: { ...services, ask: () => ({}) } }), /RECEIPT_MISMATCH/);
});

test('the model can supply competing obligations absent from the estate but never replace a declaration', async () => {
  const recommendation = D.inference.inferences[0];
  const obligations = D.obligations.obligations.filter(o => !recommendation.candidates.includes(o.id));
  const data = { ...D, obligations: { ...D.obligations, obligations } };
  const result = await run(request, { ...options, D: data });
  assert.deepEqual(result.output.document, off.output.document);
  assert.ok(result.state.drafted.includes(recommendation.default));
  for (const id of recommendation.candidates) {
    assert.equal(result.D.obligations.obligations.find(o => o.id === id).kept, 'inferred');
    assert.equal(result.state.inScope.includes(id), id === recommendation.default);
  }
  const conflict = structuredClone(alternatives(recommendation));
  conflict.obligations[0].title += ' edited';
  await assert.rejects(run(request, { ...options, services: { ...services, ask: a => reply(a, conflict) } }), /DECLARATION_CONFLICT/);
});

test('unsupported predictions return to the same role for correction and repeated failure never drafts', async () => {
  let previous;
  const bad = structuredClone(D.inference.inferences[0]);
  bad.default = bad.candidates.find(id => id !== bad.default);
  const ask = (a, role) => {
    const body = JSON.parse(a.input.modelRequest.interaction.messages[1].content);
    if (!previous) { previous = role; return reply(a, alternatives(bad)); }
    assert.equal(previous, role);
    assert.match(body.feedback, /default/);
    return services.ask(a, role);
  };
  const fixed = await run(request, { ...options, services: { ...services, ask } });
  assert.deepEqual(fixed.output.document, off.output.document);
  assert.equal(fixed.output.questions.length, off.output.questions.length + 1);
  await assert.rejects(run(request, { ...options, services: { ...services, ask: a => reply(a, alternatives(bad)) } }), /NO_PROGRESS/);
});

test('Verify runs every scenario case and both declaration orders on the resolver', async () => {
  const result = await check(D, verified);
  assert.equal(result.status, 'VERIFIED');
  assert.equal(result.cases.length, R.document(verified).scenarios.reduce((n, sc) => n + sc.fixtures.length, 0));
  for (const r of result.cases) assert.ok(r.kernel && r.observed && r.observed === r.expected);
  assert.equal(result.rules.length, D.fixtures.fixtures.filter(f => !f.twin).length);
  assert.ok(result.rules.every(r => r.holds));
  assert.ok(result.handoffs.length && result.handoffs.every(h => h.holds));
  assert.equal((await check(off.D, off.state)).status, 'UNVERIFIED');
});

test('a rule pair that agrees but misses its expectation is named by the miss, and keeps the revision unverified', async () => {
  const data = structuredClone(D), twin = data.fixtures.fixtures.find(f => f.twin), original = data.fixtures.fixtures.find(f => f.id === twin.twin);
  const wrong = original.expect === 'PROPOSED' ? 'NO_MATCH' : 'PROPOSED';
  original.expect = twin.expect = wrong;
  const result = await check(data, verified), row = result.rules.find(r => r.fixture === original.id);
  assert.equal(row.twin, twin.id);
  assert.equal(row.disposition, row.reversed);
  assert.equal(row.holds, false);
  assert.equal(row.reason, 'EXPECTATION_MISSED');
  assert.equal(result.status, 'UNVERIFIED');
});

test('scenario-verification.v1 admits each rule row the verifier writes and refuses a pair that ran without its reversed answer', () => {
  const contract = inlined(contracts.get('frontend/contracts/flow/scenario-verification.v1.schema.json'), contracts.values());
  const row = contract.properties.rules.items, admits = x => !problems({ ...row, $defs: contract.$defs }, x).length;
  assert.ok(admits({ fixture: 'unique', disposition: 'PROPOSED', holds: true }));
  assert.ok(admits({ fixture: 'unique', disposition: 'NO_MATCH', holds: false, reason: 'EXPECTATION_MISSED' }));
  assert.ok(admits({ fixture: 'kept', twin: 'kept-reversed', disposition: 'RETAINED', reversed: 'RETAINED', holds: true }));
  assert.ok(admits({ fixture: 'kept', twin: 'kept-reversed', holds: false, reason: 'SEJ_PROGRAM_REQUIRED' }));
  assert.ok(!admits({ fixture: 'kept', twin: 'kept-reversed', disposition: 'RETAINED', holds: true }));
  assert.ok(!admits({ fixture: 'unique', holds: false }));
  assert.ok(!admits({ fixture: 'unique', holds: true }));
});

test('Publish requires the exact approval and verification, declares and retains, and rereads every digest', async () => {
  const proof = await check(D, verified), input = publicationRequest(proof);
  const effects = fixtureServices(), { handed, hand } = handing(), context = { D, state: verified, services: { ...effects, hand } };
  for (const change of [{authorization: { ...input.authorization, by: 'denied' }}, {verification:sha256('stale')}, {revision:sha256('other')}]) {
    await assert.rejects(turn('publish', { ...input, ...change }, context), /NOT_AUTHORIZED/);
    assert.deepEqual([effects.kept.size, effects.declared.length, effects.retained.length], [0, 0, 0]);
  }
  const published = await turn('publish', input, context);
  assert.equal(published.status, 'PUBLISHED');
  assert.deepEqual(effects.declared.sort(), [...verified.drafted].sort());
  assert.equal(effects.retained.length, R.resolution(verified).filter(r => r.disposition === D.ruleset.proposes).length);
  assert.ok(R.resolution(handed[0]).every(r => r.disposition === D.ruleset.kept));
  const read = await readPublished(D, published, effects.store);
  for (const sc of R.document(verified).scenarios) assert.deepEqual(read.sources.get(sc.id), scenarioSej(D, sc));
  const corrupt = read.record.artifacts[0].at;
  effects.kept.set(corrupt, 'changed');
  await assert.rejects(readPublished(D, published, effects.store), /DIGEST_MISMATCH/);
  await assert.rejects(turn('publish', input, context), /DIGEST_MISMATCH/);
});

test('a move follows content and rebinds changed registrations, then stores only the binding', async () => {
  const effects = fixtureServices(), proof = await check(D, verified), { handed, hand } = handing();
  const published = await turn('publish', publicationRequest(proof), { D, state: verified, services: { ...effects, hand } });
  const moved = D.project.revisions.find(r => r.from === rev && D.edits[r.edits].some(e => e.drop));
  const dropped = D.edits[moved.edits].filter(e => e.drop);
  for (const { source } of dropped) {
    const found = R.boundOf(moved.id, rev, { circuit: source });
    assert.ok(found.holds && found.moved === source);
    assert.deepEqual(R.world(moved.id).sources[found.circuit].steps, current.sources[source].steps);
  }
  // Registering the moved controls changes the initializer itself. A fresh
  // binding for those bytes is required even though the callbacks moved intact.
  const next = { ...handed[0], rev: moved.id, resolved: [rev, moved.id], observed: [rev, moved.id] };
  assert.equal((await check(D, next)).status, 'UNVERIFIED');
  // A range whose content no longer stands is bound again by content, as Transform binds it: a whole circuit, at its bytes now.
  const obligations = D.obligations.obligations.map(o => {
    const b = R.bindingAt(moved.id, o), stale = (/** @type {any} */ a) => !R.boundOf(moved.id, b.since, a).holds;
    if (!b?.operations.some(op => op.at?.some(stale))) return o;
    const operations = b.operations.map(op => op.at ? { ...op, at: op.at.map(a => stale(a) && R.boundOf(b.since, b.since, a).whole ? R.wholeAt(moved.id, a.circuit) : a) } : op);
    return { ...o, bindings: [...o.bindings, { ...b, operations, since: moved.id }] };
  });
  const data = { ...D, obligations: { ...D.obligations, obligations } }, again = await check(data, next);
  assert.equal(again.status, 'VERIFIED');
  const result = await turn('publish', publicationRequest(again), { D: data, state: next, services: effects });
  // Only the new binding is written: the publication's binding and the scenarios document that carries it, each read back as written.
  assert.deepEqual(result.stored.map(x => x.kind).sort(), ['binding', 'scenarios']);
  assert.ok(result.stored.every(x => x.read === x.digest));
  assert.equal(result.stored.find(x => x.kind === 'scenarios').digest, result.document.digest);
  assert.deepEqual(new Set(result.reused.map(x => x.digest)), new Set((await readPublished(D, published, effects.store)).record.artifacts.map(a => a.digest)));
  assert.equal(ctx(data).document(next).digests.semantic, R.document(verified).digests.semantic);
  assert.notEqual(ctx(data).document(next).digests.binding, R.document(verified).digests.binding);
});

test('Debug reproduces the failed case, checks the original bytes and verifies the reviewed revision and consumers', async () => {
  const changed = spansOf(D, broken, scenario(broken), 'operation:' + repair.operation).filter(x => x.circuit === repair.source);
  assert.ok(changed.length);
  // Lines whose content changed are no verified range: named unavailable, never linked.
  assert.ok(componentSourceOf(D, scenario(broken).id, 'operation:' + repair.operation, changed, standsOf(D, broken, scenario(broken))).spans.every(x => x.unavailable && !x.link));
  const context = overrides => ({ D, state: broken, services: { reproduce, reviewedFix, ...overrides } });
  assert.equal((await turn('debug', debugRequest, context({ reviewedFix: () => null }))).reason, 'REVIEW_REQUIRED');
  // A proposed repair is applied only on the engineer's approval of it by its digest, never on another's.
  const proposal = await turn('debug', debugRequest, context());
  assert.equal(proposal.reason, 'REVIEW_REQUIRED');
  const other = { repair: sha256('another repair'), by: proposal.repair, at: new Date().toISOString() };
  assert.equal((await turn('debug', { ...debugRequest, approval: other }, context())).reason, 'REVIEW_REQUIRED');
  const wrong = args => ({ ...reproduce(args), input: { different: args.revision } });
  assert.equal((await approvedDebug(debugRequest, context({ reproduce: wrong }))).reason, 'RETRY_FAILED');
  const { handed, hand } = handing(), result = await approvedDebug(debugRequest, context(), { services: { reproduce, reviewedFix, hand } });
  assert.equal(result.status, 'FIX_VERIFIED', result.reason);
  assert.deepEqual(handed.map(r => r.state), ['PROPOSED', 'APPLIED']);
  assert.equal(result.repair, digest(handed[1]));
  assert.equal(handed[0].reason, repair.reason);
  assert.notEqual(result.checks[0].before, result.checks[0].after);
  assert.ok(result.consumers.length && result.consumers.every(c => c.holds));
});

// The page follows the same path under a retained reader and governed-model
// fixture responses. Neither a server nor a client receives the fixtures.
function opened() {
  // Imported at its commit, every pinned file still standing: Transform's request names the repository and that commit.
  const base = projectExperience({ id: D.project.id, name: D.project.name, glyph: D.project.glyph,
    entry: D.project.from.entry, code: D.code, from: pinned(0) });
  return { base, s: initial(base, base.start) };
}

test('the real turn supplies the same board, chips, source and editor after the three edits are reloaded', async () => {
  const { base, s } = opened(), calls = [], runId = randomUUID();
  const read = () => ({ ...options, request });
  let files, run;
  const outputs = new Map(), conversationId = randomUUID(), saveId = randomUUID(), streams = [];
  async function call(path, init) {
    if (!init) {
      const id = path.split('/')[3];
      assert.equal(path, '/workspace/runs/' + id + '/output');
      assert.equal(id, streams.at(-1));
      return { status: 200, body: { output: outputs.get(id) } };
    }
    assert.equal(path, '/workspace/runs');
    assert.equal(init.method, 'POST');
    assert.ok(init.headers['idempotency-key']);
    const { subject, namespace, input } = JSON.parse(init.body);
    assert.equal(namespace, W.commands.namespace);
    calls.push(subject);
    if (subject === 'transformation-agent') {
      // The page sends Transform's request held to its contract: the repository's owner and name, at the full commit.
      assert.deepEqual(input, transformRequest);
      run = { runId, output: await transformRun(input) };
      outputs.set(runId, JSON.parse(JSON.stringify(run.output)));
      return { status: 202, body: { runId } };
    }
    assert.equal(subject, 'send-agent-message');
    assert.equal(input.project, request.project);
    assert.equal(input.as, 'edit');
    assert.equal(input.edit.length, 3);
    files = foldEdits({}, input.edit);
    outputs.set(saveId, { command: subject, status: 'KEPT', projectId: request.project, conversationId });
    return { status: 202, body: { runId: saveId } };
  }
  async function stream(path, on) {
    const id = path.split('/')[3];
    streams.push(id);
    on('run.exited', { cursor: 1, payload: { state: 'completed' } });
  }
  const transport = projectCommands(base, call, stream);
  const io = { current: () => true, state: () => s, keep: transport.keep, invoke: input => transport.start(base.agent, input) };
  assert.deepEqual(proposalSteps, form.steps);
  const transformed = await transformTurn(base, io);
  assert.deepEqual(calls, [base.agent, 'send-agent-message']);
  assert.deepEqual(streams, [runId, saveId]);
  assert.equal(transformed.data.editsIn, conversationId);
  const worded = transformationOf(base, s, { runId, output: { ...run.output, output: on.output } });
  assert.ok(worded.state.worded);
  assert.deepEqual(ctx(worded.data).document(worded.state).digests, off.output.document.digests);
  assert.equal(apply(worded.data, worded.state, 'worded').worded, false);
  const reload = () => savedTransformation(base, s, files, async key => { assert.equal(key, runId); return run.output; });
  const restored = await reload();
  assert.deepEqual(restored.receipt, { id: runId, outcome: run.output.status });
  const history = shellHtml({ ...restored.data, verbRun: { id: runId, provider: 'reader', phase: run.output.status, verb: 'transform' } }, restored.state);
  assert.ok(history.includes('run=' + runId + '&amp;capability=reader&amp;namespace=sidefx%3Acapabilities&amp;at=observe&amp;look=estate'));
  for (const {data, state} of [transformed, restored]) {
    const world = ctx(data);
    assert.equal(world.world(state.rev).digest, request.revision);
    assert.deepEqual(world.document(state), off.output.document);
    assert.deepEqual(world.record(state), off.output.resolution);
    const html = shellHtml(data, state);
    assert.match(html, /sr-asm/);
    // A completed turn can be run again without erasing the Assembly.
    assert.equal(html.match(/data-t="transform"/g)?.length, 1);
    const [choice] = run.output.output.choices;
    assert.equal(state.worded, false);
    const pending = apply(data, state, 'trigger:' + choice.action);
    assert.ok(shellHtml(data, pending).includes('data-t="choose:' + choice.action + '|'));
    for (const [press, need] of [['choose:' + choice.action + '|' + choice.ids[0], 'retain'], ['worded', 'models'],
      ['verify', 'verify'], ['publish', 'publish'], ['execute', 'execute'], ['ide:run', 'execute'], ['integrate', 'execute']]) {
      const next = apply(data, state, press);
      assert.equal(next.said.at(-1).evidence[0].from, need);
      for (const key of ['accepted', 'verified', 'published', 'executed', 'runs']) assert.deepEqual(next[key], state[key]);
      assert.doesNotThrow(() => shellHtml(data, next));
    }
    for (const sc of off.output.document.scenarios) {
      assert.ok(html.includes('data-t="chip:' + sc.obligation + '"'), sc.id);
      const selected = apply(data, state, 'chip:' + sc.obligation);
      const chip = shellHtml(data, selected);
      assert.ok(chip.includes(sc.label));
      assert.ok(!chip.includes(data.surface.assembly.fails) && !chip.includes(data.surface.assembly.holds));
      if (sc.operations.length) assert.doesNotThrow(() => shellHtml(data, apply(data, selected, 'part:operation:' + sc.operations[0].id)));
      const path = data.surface.workspace.paths.circuits + '/' + sc.id + data.surface.workspace.paths.sej;
      const file = apply(data, selected, 'ide:open:' + path);
      assert.ok(shellHtml(data, file).includes('data-path="' + path + '"'));
    }
  }
  files['scenarios/resolution.json'] += ' ';
  await assert.rejects(reload(), /SAVED_TRANSFORMATION_MISMATCH/);
  const bad = structuredClone(run);
  bad.output.circuits[Object.keys(bad.output.circuits)[0]].steps.pop();
  assert.throws(() => transformationOf(base, s, bad), /CIRCUIT_MISMATCH/);
  const hidden = structuredClone(run);
  hidden.output.output.choices = [];
  hidden.output.status = 'TRANSFORMED';
  assert.throws(() => transformationOf(base, s, hidden), /CHOICE_MISMATCH/);
  assert.throws(() => transformationOf(base, s, { ...run, runId: '../other' }), /NOT_TRANSFORMED/);
  assert.throws(() => transformationOf(base, s, { ...run, output: { ...run.output, inputRevision: sha256('late') } }), /STALE_REVISION/);
  for (const receipt of [{ status: 'REFUSED' }, { status: 'KEPT', projectId: 'other' }, { status: 'KEPT', conversationId: null }]) {
    await assert.rejects(transformTurn(base, { ...io, invoke: () => run,
      keep: () => ({ command: 'send-agent-message', conversationId, ...receipt }) }), /NOT_KEPT/);
    assert.equal(base.transforming, false);
    assert.equal(base.answered, undefined);
  }
});

test('navigation, absent provider bindings and superseded turns never write', async () => {
  const { base, s } = opened();
  assert.ok(shellHtml(base, s).includes('data-t="transform"'));
  assert.match(shellHtml(base, apply(base, s, 'view:rules')), /resolver/);
  const io = { current: () => true, state: () => s, invoke: assert.fail, keep: assert.fail };
  await assert.rejects(transformTurn(base, { ...io, invoke: () => { throw Error('PROVIDER_NOT_BOUND'); } }), /PROVIDER_NOT_BOUND/);
  let current = true;
  const pending = transformTurn(base, { ...io, invoke: () => ({code: 'RUN_FAILED'}) });
  assert.equal(await transformTurn(base, io), null);
  await assert.rejects(pending, /RUN_FAILED/);
  const late = await transformTurn(base, { ...io, current: () => current,
    invoke: async () => { current = false; return {}; } });
  assert.equal(late, null);
  assert.equal(base.transforming, false);
});

// A transformed revision's source review. With the import pinned, every part of a scenario bound to imported code opens lines of the
// imported file, at its commit, by the import's link template; a scenario a capability or an adapter serves opens none. With a pinned
// file changed, or no import, no part opens.
const pinned = (/** @type {number} */ changed) => ({ repo: D.project.from.repo, commit: D.project.from.commit,
  sources: Object.keys(D.code).map((path, i) => ({ path, digest: sha256(i < changed ? 'changed' : D.code[path]) })) });
const transformed = await transformRun(transformRequest);
test('debug-file: run, stop and step a saved project file under its recorded fixture', async () => {
  const { base, s } = opened();
  const { data, state } = transformationOf(base, s, { runId: randomUUID(), output: transformed });
  const api = workspaceApi(data, state), file = projectFiles(data, api)['circuits/drag-item.sej.json'];
  const result = await check(D, verified);
  const { revision, scenarios, working } = verifyRequest(api.doc, data, state);
  const cases = result.cases.filter(c => api.doc.scenarios.some(sc => sc.id === c.scenario));
  const before = apply(data, apply(data, state, 'ide:open:' + file.path), 'ide:debug');
  assert.ok(before.ide.message.includes('Verify'));
  assert.equal(before.ide.frames.length, 0);
  acceptVerification(data, state, { ...result, revision, scenarios, working, cases });
  const openedFile = apply(data, state, 'ide:open:' + file.path);
  const armed = apply(data, openedFile, 'ide:point:' + file.value.steps[1].name);
  const paused = apply(data, armed, 'ide:debug');
  assert.equal(paused.ide.frames.length, 1, paused.ide.message);
  assert.equal(paused.ide.hit.step, file.value.steps[1].name);
  const menu = (s, i) => editorShortcuts(data,s,file.path,file.text.indexOf(JSON.stringify(file.value.steps[i].name)));
  const later = menu(paused,4).commands.find(x => x.label === 'Run to cursor');
  assert.ok(later);
  const earlier = apply(data,paused,menu(paused,2).commands.find(x => x.label === 'Set breakpoint').action);
  const stopped = apply(data,earlier,later.action);
  assert.equal(stopped.ide.hit.step,file.value.steps[2].name);
  const advanced = apply(data,paused,later.action);
  assert.equal(advanced.ide.focus,file.value.steps[4].name);
  assert.equal(menu(advanced,1).commands.some(x=>x.label==='Run to cursor'),false);
  assert.equal(menu(advanced,1).commands.find(x=>x.key==='F9').label,'Remove breakpoint');
  const shared = editorShortcuts(data,paused,file.path,file.text.indexOf('"provider"'));
  assert.ok(shared.uses.length > 1);
  const found = apply(data,paused,shared.uses[1].action);
  assert.equal(found.ide.frames,paused.ide.frames);
  assert.equal(found.ide.source.site.property,'steps[1].provider');
  assert.ok(shellHtml(data, paused).includes('ide:over'));
  const graph = shellHtml(data, apply(data, paused, 'ide:circuit'));
  assert.match(graph, /aria-current="step"[^>]*data-t="ide:source:operation:light"/);
  assert.doesNotMatch(graph, /<g class="[^"]*is-lit[^"]*"[^>]*data-t="ide:source:variant:/);
  const next = apply(data, paused, 'ide:over');
  assert.equal(next.ide.focus, file.value.steps[2].name);
  const done = apply(data, next, 'ide:resume');
  assert.ok(done.ide.result.holds);
  assert.match(shellHtml(data, apply(data, done, 'ide:circuit')), /<g class="[^"]*is-lit[^"]*"[^>]*data-t="ide:source:variant:dragged"/);
  let all = apply(data, armed, 'ide:every');
  for (const f of file.cases) {
    assert.equal(all.ide.hit.fixture, f.id);
    all = apply(data, all, 'ide:resume');
  }
  assert.ok(all.ide.results.every(r => r.holds));
  assert.equal(all.ide.results.length, file.cases.length);
  for (const f of Object.values(projectFiles(data, api)).filter(f => f.sc)) {
    const at = apply(data, state, 'ide:open:' + f.path);
    for (const row of f.cases) {
      const ran = apply(data, apply(data, at, 'ide:fixture:' + row.id), 'ide:run');
      assert.equal(ran.ide.result?.holds, true, [f.path, row.id, ran.ide.message].join(' '));
      assert.equal(ran.ide.result.id, row.id);
    }
  }
  const changed = structuredClone(file.value);
  changed.steps.at(-1).expression.fields[data.ruleset.scenario.change] = { op: 'literal', value: 'unknown' };
  const edited = typeIn(openedFile, 'input:sej', JSON.stringify(changed), data);
  const miss = apply(data, edited, 'ide:run');
  assert.ok(!miss.ide.result?.holds && miss.ide.message);
  assert.equal(proofOf(data, edited), null);
});
test('explore-sej: every transformed circuit and supporting file opens from Explorer at its own source', () => {
  const { base, s } = opened();
  const { data, state } = transformationOf(base, s, { runId: randomUUID(), output: transformed });
  const files = projectFiles(data, workspaceApi(data, state));
  const paths = Object.keys(files).filter(path => path.endsWith('.sej.json'));
  const expanded = [...new Set(paths.flatMap(path => [path.split('/')[0], path, path + '#legend-provider']))];
  const sidebar = { ...state, ide: { ...state.ide, expanded, hidden: false } };
  const tree = explorerHtml(data, sidebar.ide, files);
  assert.ok(paths.some(path => files[path].kind === 'binding'));
  assert.ok(tree.includes('Open file · bindings/src-main-start.sej.json'));
  for (const path of paths) {
    assert.ok(tree.includes('data-t="ide:open:' + path + '"'), path);
    for (const part of ['given', 'event', 'legend-provider', 'then']) {
      const target = 'ide:locate:' + encodeURIComponent(path) + ':' + part;
      assert.ok(tree.includes('data-t="' + target + '"'), target);
      const hit = apply(data, sidebar, target);
      assert.equal(hit.ide.file, path);
      assert.equal(hit.ide.source.part, part);
      assert.equal(hit.ide.source.digest, files[path].digest);
      assert.equal(hit.runs, sidebar.runs);
      assert.equal(hit.ide.edits, sidebar.ide.edits);
    }
  }
});
test('view-circuit, return-json, locate-operation and invalid-file use the open working file and admit no run', () => {
  const { base, s } = opened();
  const { data, state } = transformationOf(base, s, { runId: randomUUID(), output: transformed });
  const files = projectFiles(data, workspaceApi(data, state));
  const file = files['circuits/drag-item.sej.json'];
  const editor = apply(data, state, 'ide:open:' + file.path);
  const edited = file.text.replace(file.value.intent, 'Follow the current working file');
  const working = typeIn(editor, 'input:sej', edited, data);
  const selected = apply(data, working, 'ide:fixture:' + file.cases.at(-1).id);
  const original = shellHtml(data, selected);
  assert.ok(original.includes('aria-pressed="true" data-t="ide:json"'));
  const graph = apply(data, selected, 'ide:circuit'), html = shellHtml(data, graph);
  assert.ok(html.includes('data-drawing="editor-' + sha256(edited) + '"'));
  assert.ok(html.includes('aria-label="Follow the current working file"'));
  assert.ok(html.includes('aria-pressed="true" data-t="ide:circuit"'));
  assert.ok(html.includes('class="ed-buffer" inert'));
  for (const step of file.value.steps) assert.ok(html.includes('data-t="ide:source:operation:' + step.name + '"'));
  assert.equal(graph.ide.tabs, selected.ide.tabs);
  assert.equal(graph.ide.fixture, selected.ide.fixture);
  assert.equal(graph.ide.edits, selected.ide.edits);
  assert.equal(graph.runs, selected.runs);
  assert.equal(shellHtml(data, apply(data, graph, 'ide:json')), original);
  const step = file.value.steps.at(-1).name;
  const located = apply(data, graph, 'ide:source:operation:' + step);
  assert.equal(located.ide.focus, step);
  const line = edited.split('\n').findIndex(l => l.includes('"name": "' + step + '"'));
  assert.ok(line > 0 && shellHtml(data, located).includes('data-line="' + line + '" data-position="' + step + '"'));
  const returned = shellHtml(data, apply(data, located, 'ide:circuit'));
  assert.ok(returned.includes('class="ed-views lens"'));
  assert.ok(returned.includes('data-focus="operation:' + step + '"'));
  assert.equal(apply(data, graph, 'ide:source:operation:missing'), graph);
  const targets = [...new Set([...html.matchAll(/data-t="ide:source:([^"]+)"/g)].map(m => m[1]))];
  const source = part => {
    assert.ok(targets.includes(part), part + ' missing from ' + targets.join(', '));
    const jump = apply(data, graph, 'ide:source:' + part);
    assert.equal(jump.ide.diagram, null, part);
    assert.equal(jump.ide.file, file.path);
    assert.equal(jump.ide.fixture, selected.ide.fixture);
    assert.equal(jump.ide.edits, selected.ide.edits);
    assert.equal(jump.runs, selected.runs);
    const { site } = jump.ide.source;
    assert.equal(edited.split('\n')[site.line].slice(site.from, site.to), JSON.stringify(site.property.split('.').at(-1)));
    return jump;
  };
  for (const part of targets) source(part);
  for (const [part, expected] of Object.entries({
    capability:'id', given:'given', 'field:pointer':'given[1].name', event:'intent', authority:'steps',
    'slot:drag-item-light':'steps[1].provider', 'operation:light':'steps[1].name', observe:'steps[5].name',
    then:'outcomes', 'variant:grouped':'outcomes[1].id', 'outcome-3':'outcomes', 'open-circuit':'steps',
    'legend-given':'given', 'legend-when':'steps', 'legend-then':'outcomes', 'legend-observe':'steps[5].name'
  })) assert.equal(source(part).ide.source.site.property, expected, part);
  for (const part of ['provider:embody', 'legend-provider', targets.find(t => t.startsWith('kernel:'))]) {
    let jump = source(part);
    assert.equal(jump.ide.source.uses.length, 6);
    assert.equal(apply(data, jump, 'ide:use:previous'), jump);
    for (let i = 0; i < 6; i++) {
      assert.equal(jump.ide.source.site.property, 'steps[' + i + '].provider');
      assert.equal(jump.ide.focus, file.value.steps[i].name);
      if (i < 5) jump = apply(data, jump, 'ide:use:next');
    }
    assert.equal(apply(data, jump, 'ide:use:next'), jump);
    assert.equal(apply(data, jump, 'ide:use:previous').ide.source.index, 4);
    assert.ok(shellHtml(data, jump).includes('aria-label="Previous use"'));
    assert.ok(!apply(data, jump, 'ide:line:pick').ide.source);
  }
  const dense = JSON.stringify(file.value);
  const compact = apply(data, typeIn(selected, 'input:sej', dense, data), 'ide:circuit');
  const pointed = apply(data, compact, 'ide:source:field:pointer');
  assert.equal(pointed.ide.source.site.line, 0);
  assert.equal(pointed.ide.source.site.offset, dense.indexOf('"name":"pointer"'));
  assert.ok(shellHtml(data, pointed).includes('<mark class="ed-key">'));
  assert.ok(!typeIn(pointed, 'input:sej', edited, data).ide.source);
  const invalid = typeIn(selected, 'input:sej', edited + '}', data);
  assert.ok(shellHtml(data, invalid).includes('data-t="ide:circuit" disabled'));
  assert.equal(apply(data, invalid, 'ide:circuit'), invalid);
  assert.doesNotMatch(shellHtml(data, apply(data, graph, 'ide:open:' + file.feature)), /data-t="ide:circuit"/);
});

test('watch-interactions: Run joins the transformed SEJ to the reader’s page and lights only reached operations until Stop', async () => {
  // Transform the page's own import closure, with the retained owner decision.
  const files = Object.fromEntries(Object.keys(D.code).filter(path => !readAll.page.modules.some(m => m.path === path)).map(path => [path, null]));
  const { answer, handed, code } = await subjects.turn({ scene: 'transform', change: { files, state: { accepted: verified.accepted } } }, []);
  assert.equal(answer.status, 'TRANSFORMED');
  const base = projectExperience({ id: D.project.id, name: D.project.name, glyph: D.project.glyph, entry: D.project.from.entry, code });
  const output = JSON.parse(JSON.stringify({ ...handed, ...answer }));
  const { data, state } = transformationOf(base, initial(base, base.start), { runId: randomUUID(), output });
  const page = readAll.page, links = pageLinks(page), host = page.profiles.embody.digest;
  assert.equal(canPreview(data, state), false);
  data.pageText = JSON.stringify(links);
  data.pageKernel = mine('data/kernel.json');
  assert.ok(links.modules.every(m => !('sources' in m)));
  assert.match(shellHtml(data, state), /data-t="page:run"/);
  assert.doesNotMatch(shellHtml(data, state), /class="sr-preview"/);
  assert.equal(canPreview(data, { ...state, ide: { ...state.ide, edits: { stale: '' } } }), false);
  assert.throws(() => linkedPage(data, sha256('different controller')), /STALE_PAGE/);
  assert.throws(() => linkedPage({ ...data, pageText: JSON.stringify({ ...links, entry: 'other' }) }, host), /PAGE_ENTRY/);
  const livePage = startPreview(data, state);
  livePage.page = linkedPage(data, host);
  assert.deepEqual(livePage.page, page);
  const running = { ...state, livePage };
  assert.match(shellHtml(data, running), /class="sr-preview"/);
  const visit = source => ({ source, steps: data.answered.world.sources[source].steps.map(x => x.name), outcome: 'RETURNED' });
  observePreview(livePage, [{ ...visit('src-main-drag'), steps: [] }]);
  assert.doesNotMatch(pageMonitor(data, running), /aria-current="step"/);
  for (const port of ['start', 'drag', 'drag', 'finish']) observePreview(livePage, [visit('src-main-' + port)]);
  const html = pageMonitor(data, running);
  assert.match(html, /aria-current="step"/);
  assert.match(html, /Live preview · src-main-finish · RETURNED/);
  assert.doesNotMatch(html, /Unobserved/);
  assert.match(html, /Follow ×2/);
  assert.match(html, /Drop ×1/);
  assert.equal(livePage.traces.get(livePage.sc.obligation).hits.size, 3);
  const target = 'page:part:' + encodeURIComponent(livePage.sc.obligation) + ':operation:';
  const follow = livePage.sc.operations.find(op => op.label === 'Follow');
  assert.ok(html.includes('data-t="' + target + follow.id + '" tabindex="0"'));
  const inspect = apply(data, running, target + follow.id);
  assert.equal(inspect.livePage, livePage);
  assert.equal(inspect.inspection.recent[inspect.inspection.index].source, 'src-main-drag');
  assert.match(pageMonitor(data, inspect), /src-main-drag · RETURNED/);
  assert.match(pageMonitor(data, inspect), /class="sej-out"/);
  const hit = inspect.inspection.recent[inspect.inspection.index];
  const projectCode = apply(data, inspect, 'page:project');
  assert.match(pageMonitor(data, projectCode), /src\/main.js #\d+–\d+/);
  assert.match(pageMonitor(data, projectCode), /class="sr-source-line selected"/);
  assert.match(pageMonitor({ ...data, code: { ...data.code, 'src/main.js': data.code['src/main.js'] + ' ' } }, projectCode), /No verified source range/);
  const mod = data.answered.world.modules.find(m => m.lines[hit.source]);
  const step = hit.steps[0], range = mod.lines[hit.source];
  const stepView = apply(data, projectCode, 'page:step:' + step);
  assert.ok(pageMonitor(data, stepView).includes(`src/main.js #${range.from}–${range.to}`));
  assert.match(pageMonitor(data, stepView), /Whole callback shown/);
  assert.ok(pageMonitor(data, apply(data, stepView, 'page:sej')).includes('&quot;' + step + '&quot;'));
  assert.equal(apply(data, stepView, 'page:step:never-reached'), stepView);
  assert.equal(apply(data, stepView, 'page:next').inspection.step, '');
  const original = apply(data, inspect, 'page:source');
  assert.match(pageMonitor(data, original), /data-original="operation:|class="ed-note"/);
  const drop = apply(data, inspect, 'page:next');
  assert.equal(drop.inspection.recent[drop.inspection.index].source, 'src-main-finish');
  assert.equal(apply(data, drop, 'page:next'), drop);
  assert.equal(apply(data, drop, 'page:prev').inspection.part, inspect.inspection.part);
  assert.equal(apply(data, inspect, 'page:back').inspecting, null);
  assert.equal(apply(data, inspect, target + 'missing'), inspect);
  const modified = structuredClone(data.answered.world.sources);
  modified['src-main-drag'].intent += ' edited';
  const changed = { ...data, answered: { ...data.answered, world: { ...data.answered.world, sources: modified } } };
  assert.throws(() => linkedPage(changed, host), /STALE_PAGE/);

  // watch-assembly: one page, one graph, only this Run's observed calls.
  const graph = apply(data, running, 'page:all'), drag = livePage.sc;
  assert.equal(graph.livePage, livePage);
  const { doc, edges } = ctx(data).assembly(state);
  const overview = pageMonitor(data, graph);
  assert.ok(doc.scenarios.length > 1 && edges.some(e => e.held));
  assert.equal(overview.match(/class="chip sr-chip /g).length, doc.scenarios.length);
  assert.equal(overview.match(/class="sr-wire"/g).length, edges.filter(e => e.held).length);
  assert.equal(overview.match(/aria-current="step"/g).length, 1);
  assert.doesNotMatch(overview, /inv sr-obs/);
  assert.ok(targets(data, graph).has('page:inspect:' + drag.obligation));
  const pinned = apply(data, graph, 'page:inspect:' + drag.obligation);
  observePreview(livePage, [visit('src-main-nudge')]);
  assert.notEqual(livePage.sc, drag);
  assert.equal(inspect.inspecting, drag);
  assert.match(pageMonitor(data, inspect), /src-main-drag · RETURNED/);
  assert.doesNotMatch(pageMonitor(data, inspect), /src-main-nudge/);
  assert.equal(apply(data, inspect, 'page:follow').inspection, null);
  assert.equal(pinned.livePage.page, livePage.page);
  assert.match(pageMonitor(data, pinned), /src-main-finish · RETURNED/);
  assert.doesNotMatch(pageMonitor(data, pinned), /src-main-nudge|aria-current="step"/);
  const returned = apply(data, pinned, 'page:all');
  const after = pageMonitor(data, returned);
  assert.match(after, /src-main-nudge · RETURNED/);
  assert.match(after, /src-main-finish · RETURNED/);
  const focus = apply(data, returned, 'page:follow');
  assert.doesNotMatch(pageMonitor(data, focus), /src-main-finish/);
  assert.equal(focus.livePage, livePage);
  observePreview(livePage, [visit('src-main-drag')]);
  assert.match(pageMonitor(data, focus), /Follow ×3/);
  const version = livePage.drawing;
  observePreview(livePage, [visit('src-main-drag')]);
  assert.equal(livePage.drawing, version);
  assert.match(pageMonitor(data, graph), /Follow ×4/);
  const held = inspect.inspection.recent.slice();
  for (let i = 0; i < livePage.limit; i++) observePreview(livePage, [visit('src-main-drag')]);
  assert.deepEqual(inspect.inspection.recent, held);
  const latest = apply(data, inspect, 'page:latest');
  assert.equal(latest.inspection.recent.length, data.look.player.previewHits);
  assert.ok(latest.inspection.recent.at(-1).n > held.at(-1).n);
  assert.equal(apply(data, latest, 'page:stop').inspection, null);
  assert.equal(apply(data, returned, 'page:stop').livePage, null);
  const closed = apply(data, running, 'page:stop');
  assert.equal(closed.livePage, null);
  assert.equal(startPreview(data, closed).count, 0);
  assert.deepEqual(closed.verified, state.verified);
});

test('Project code counts the estate rows for this assembly even when its local observations are empty', async () => {
  const { base, s } = opened();
  const { data, state } = transformationOf(base, s, { runId: randomUUID(), output: transformed });
  const doc = ctx(data).document(state), { revision, scenarios, working } = verifyRequest(doc, data, state);
  const labelled = projectExperience({ id: D.project.id, name: D.project.name + ' · ' + D.project.from.commit.slice(0, 8),
    glyph: D.project.glyph, entry: D.project.from.entry, code: D.code, from: pinned(0) });
  const reopened = transformationOf(labelled, initial(labelled, labelled.start), { runId: randomUUID(), output: transformed });
  assert.equal(verifyRequest(ctx(reopened.data).document(reopened.state), reopened.data, reopened.state).working, working);
  const result = await check(D, verified);
  const cases = result.cases.filter(c => doc.scenarios.some(sc => sc.id === c.scenario)).reverse();
  const answer = { ...result, revision, scenarios, working, cases };
  const seen = { ...state, verified: [state.rev] };
  assert.ok(cases.length > 1);
  assert.equal(proofOf(data, seen).held, 0);
  for (const key of ['revision', 'scenarios', 'working'])
    assert.throws(() => acceptVerification(data, state, { ...answer, [key]: sha256('different') }), /STALE_REVISION/);
  for (const bad of [cases.slice(1), [...cases, cases[0]], [cases[1], ...cases.slice(1)],
    ...['kernel', 'expected', 'observed', 'scenario'].map(k => [{ ...cases[0], [k]: 'wrong' }, ...cases.slice(1)])])
    assert.throws(() => acceptVerification(data, state, { ...answer, cases: bad }), /WRONG_VERIFICATION_CASE/);
  assert.equal(data.verification, undefined);
  acceptVerification(data, state, answer);
  assert.equal(data.verification, digest(answer));
  const proof = proofOf(data, seen);
  assert.equal(proof.held, cases.length);
  assert.equal(proof.cases, cases.length);
  assert.ok(shellHtml(data, seen).includes(`Fixtures hold · ${cases.length} of ${cases.length}`));
  assert.equal(proofOf(data, { ...seen, ide: { ...seen.ide, edits: { 'changed.sej.json': '{}' } } }), null);
  assert.equal(proofOf(data, { ...seen, resolved: [] }), null);
  const failed = { ...cases[0], observed: null, holds: false, reason: 'CASE_MISSED' };
  acceptVerification(data, seen, { ...answer, status: 'UNVERIFIED', cases: [failed, ...cases.slice(1)] });
  assert.equal(data.verification, null);
  const html = shellHtml(data, seen);
  assert.ok(html.includes(`Fixtures hold · ${cases.length - 1} of ${cases.length}`));
  assert.ok(!html.includes('data-t="publish"'));
  assert.equal(proofOf(data, seen).runs.find(r => r.scenario === failed.scenario && r.case === failed.case).outcome, null);
});

for (const [label, from, opens] of [['a pinned import', pinned(0), true], ['a pinned file changed', pinned(1), false], ['no import', null, false]]) {
  test(`the source review opens a part at its imported lines only while the import stands: ${label}`, () => {
    const base = projectExperience({ id: D.project.id, name: D.project.name, glyph: D.project.glyph, entry: D.project.from.entry, code: D.code, from });
    const { data, state } = transformationOf(base, initial(base, base.start), { runId: randomUUID(), output: transformed });
    let ranges = 0;
    for (const sc of ctx(data).document(state).scenarios) {
      const chip = apply(data, state, 'chip:' + sc.obligation), bound = opens && sc.operations.some(o => o.at.length);
      for (const t of [...targets(data, chip)].filter(t => t.startsWith('part:'))) {
        const spans = spansOf(data, chip, sc, t.slice(5));
        assert.equal(spans.length > 0, bound, `${sc.id} ${t}`);
        for (const { path, repo, commit, lines: [a, b], link } of spans) {
          assert.ok(1 <= a && a <= b && b <= D.code[path].split('\n').length, `${path}:${a}-${b}`);
          assert.equal(link, fill(W.frontendIde.github.permalink, { repo, commit, path, from: a, to: b }));
          ranges += 1;
        }
      }
    }
    assert.equal(ranges > 0, opens);
  });
}

// Transform's third outcome as the page reads it. With no choice open, a turn that leaves steps unplaced ends UNTRANSFORMED and names each
// one (transform-repository.v1). The page draws what the turn placed and the steps it left unassigned, never refusing the turn and never
// drawing it as transformed. The turn is the transformation agent's own, on the change its consumer fixture makes.
test('the page reads an UNTRANSFORMED turn: what it placed, and every step it left unplaced, never refused and never drawn as transformed', async () => {
  const fixture = agentFixtures.fixtures.find((/** @type {any} */ f) => f.id === 'transform-steps-left-unplaced');
  const { answer, handed, code } = await subjects.turn(fixture, []);
  assert.equal(answer.status, 'UNTRANSFORMED');
  assert.ok(answer.coverage.unread.length || answer.coverage.unassigned, 'the turn names what it left unplaced');
  const base = projectExperience({ id: D.project.id, name: D.project.name, glyph: D.project.glyph, entry: D.project.from.entry, code });
  const run = { runId: randomUUID(), output: JSON.parse(JSON.stringify({ ...handed, ...answer })) };
  const { data, state } = transformationOf(base, initial(base, base.start), run);
  const doc = ctx(data).document(state);
  assert.equal(doc.coverage.unassigned, answer.coverage.unassigned, 'every step it left unassigned is the page\'s too');
  assert.doesNotThrow(() => shellHtml(data, state));
  // The same turn claiming TRANSFORMED with steps left unplaced is refused: a transformation leaves none.
  assert.throws(() => transformationOf(base, initial(base, base.start), { ...run, output: { ...run.output, status: 'TRANSFORMED' } }), /PROJECTION_MISMATCH|WRONG_TRANSFORMATION/);
  // An UNTRANSFORMED turn that leaves nothing unplaced is no such turn.
  const none = structuredClone(run);
  none.output.coverage = { ...none.output.coverage, unassigned: 0, unread: [] };
  if (!answer.coverage.unassigned) assert.throws(() => transformationOf(base, initial(base, base.start), none), /WRONG_TRANSFORMATION/);
});
