// Test 3. The reader's retained drawing revision and independent qualification.
// node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/propose.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { bundle, inputs, hold } from '../../../live-circuit/circuit/agent/frontend/resolution-design.mjs';
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { sourceText } from '../../../live-circuit/circuit/agent/js/project-files.js';
import { ctx, initial, repeatIssue, spansOf, scenarioSej, apply, shellHtml } from '../../../live-circuit/circuit/agent/js/resolution-view.js';
import { projectExperience, projectCommands, transformTurn, transformationOf, savedTransformation, proposalSteps } from '../../../live-circuit/circuit/agent/js/project-experience.js';
import { foldEdits } from '../../../live-circuit/circuit/agent/js/ide.js';
import { contracts, W } from '../../../live-circuit/circuit/agent/js/data.js';
import { proposalEdits, readScenarios, componentSourceOf, proposalRequestOf } from '../../../live-circuit/circuit/agent/js/scenarios.js';
import { form, run, twinOf, answerForm } from '../../../docs/coding-agent/propose-project-scenarios/form.mjs';
import { derive } from '../../../docs/coding-agent/propose-project-scenarios/derive.mjs';
import question from '../../../docs/coding-agent/propose-project-scenarios/question.json' with { type: 'json' };
import schema from '../../../live-circuit/circuit/agent/frontend/contracts/propose-project-scenarios-request.schema.json' with { type: 'json' };

const D = bundle(), R = ctx(D), first = D.project.revisions[0], rev = first.id;
const state = initial(D, 'transform'), current = R.world(rev);
const request = proposalRequestOf({ requestId: randomUUID(), project: D.project.id, entry: D.project.from.entry,
  files: D.code, revision: { ...current, page: D.taken[first.taken.file] } });
const scopes = { ...state, observed: [rev], resolved: [rev] };
const replies = [];
// Test-only model data. The design marks these answers simulated. They never enter a publication.
function reply(admission, value) {
  const { requestId, requestLineage } = admission.input;
  return { requestId, receipt: { requestId, requestLineage, httpStatus: 200 },
    carrierType: 'governed-model-response-evidence.v1', disposition: 'MODEL_RESPONSE_OBTAINED',
    response: { format: 'json', structuredValue: value } };
}
const alternatives = recommendation => ({ recommendation,
  obligations: D.obligations.obligations.filter(d => recommendation.candidates.includes(d.id)) });
const services = {
  observe: () => assert.fail('the SEJ digest already has evidence'),
  bind: ({ obligation }) => D.obligations.supplied.find(b => b.obligation === obligation),
  ask: (admission, consumer) => {
    const body = JSON.parse(admission.input.modelRequest.interaction.messages[1].content);
    assert.equal(body.consumer, consumer);
    assert.equal(body.files, undefined);
    const output = reply(admission, body.trigger
      ? alternatives(D.inference.inferences.find(i => i.action === body.trigger.action)) : D.wording.scenarios);
    replies.push(output);
    return output;
  },
};
const options = { D, state: scopes, services, accounts: D.inference.accounts };
const off = await run(request, options);
const on = await run(request, { ...options, wording: true });
const verified = initial(D, 'verify');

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
  assert.deepEqual(inference.inferences, D.inference.inferences);
  for (const r of resolution.answers) {
    assert.ok(r.disposition === D.ruleset.proposes || choices.some(x => x.action === r.action));
  }
});

test('keep three project edits only on the same reading, checked by content', () => {
  const { output } = off, revision = { ...current, project: request.project };
  const edits = proposalEdits(output, revision, contracts);
  assert.deepEqual(edits.map(e => e.file), ['scenarios/resolution.json', 'scenarios/inference.json', 'scenarios/scenarios.json']);
  const files = Object.fromEntries(edits.map(e => [e.file, e.text]));
  const read = readScenarios(files, revision, null, contracts.get('frontend/contracts/resolution-document.schema.json'));
  assert.deepEqual(read.doc, output.document);
  assert.ok(read.same && read.canonical);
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

test('each contributing component range matches the exact bytes and commit or has no link', () => {
  const seen = new Set();
  for (const sc of R.document(verified).scenarios) {
    const parts = [...sc.input.fields.map(f => 'field:' + f.name), ...sc.outcomes.map(v => 'variant:' + v.id),
      ...sc.operations.map(o => 'operation:' + o.id), ...scenarioSej(D, sc).steps.filter(s => s.provider).map(s => 'provider:' + s.provider)];
    for (const part of new Set(parts)) {
      const spans = spansOf(D, verified, sc, part);
      const read = componentSourceOf(D, current, sc.id, part, spans);
      hold('component-source', read, sc.id + '/' + part);
      assert.equal(read.ranges.length, spans.length, part);
      for (const [i, range] of read.ranges.entries()) {
        const span = spans[i], file = D.project.from.files.find(f => f.path === span.path);
        const origin = file.origin ?? { ...D.project.from, path: file.path };
        const text = inputs[file.file], start = origin.first ?? 1;
        assert.equal(sha256(text), file.bytes);
        assert.deepEqual([range.commit, range.repository, range.path], [origin.commit, origin.repo, origin.path]);
        assert.deepEqual([range.from, range.to], span.lines);
        const lines = text.split('\n').slice(range.from - start, range.to - start + 1);
        assert.equal(lines.length, range.to - range.from + 1);
        assert.ok(range.link.includes('/' + range.commit + '/' + range.path));
        seen.add(part.split(':')[0]);
        const changed = { ...D, code: { ...D.code, [file.path]: text + ' ' } };
        for (const bad of [componentSourceOf(changed, current, sc.id, part, [span]),
          componentSourceOf(D, current, sc.id, part, [{ ...span, held: false }])]) {
          assert.ok(bad.unavailable && !bad.ranges.length);
        }
      }
    }
  }
  assert.deepEqual([...seen].sort(), ['field', 'operation', 'provider', 'variant']);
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

import { turn } from '../../../docs/coding-agent/transformation-agent/form.mjs';
import { digest, readPublished } from '../../../docs/coding-agent/publish-project-scenarios/form.mjs';

const check = (data, s) => {
  const doc = ctx(data).document(s);
  return turn('verify', { revision: doc.revision, scenarios: digest(doc) }, { D: data, state: s });
};
function fixtureServices() {
  const kept = new Map(), declared = [], retained = [];
  return {
    kept, declared, retained,
    store: {
      get: async key => kept.get(key) ?? null,
      putIfAbsent: async (key, text) => { assert.ok(!kept.has(key)); kept.set(key, text); }
    },
    approve: ({ authorization }) => authorization === 'reviewed',
    declare: ({ revision, obligation }) => {
      declared.push(obligation.id);
      return { revision, obligation: obligation.id, digest: digest(obligation) };
    },
    retain: ({ project, revision, action, obligation }) => {
      retained.push(action);
      return { project, revision, action, obligation };
    }
  };
}
const publicationRequest = proof => ({ revision: proof.revision, verification: digest(proof), authorization: 'reviewed' });

test('Transform leaves the declared ambiguity to the engineer and drops late answers', async () => {
  const args = { repository: D.project.from.repo, revision: request.revision };
  const read = () => ({ ...options, request });
  const result = await turn('transform', args, { D, services: { ...services, read, current: () => true } });
  assert.equal(result.status, 'EXCEPTION');
  assert.deepEqual(result.output, off.output);
  await assert.rejects(turn('transform', args, { D, services: { ...services, read, current: () => false } }), /STALE_REVISION/);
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
  assert.ok(result.held, result.reason);
  assert.equal(result.proof.cases, R.document(verified).scenarios.reduce((n, sc) => n + sc.fixtures.length, 0));
  for (const r of result.proof.runs) assert.ok(r.kernel && r.outcome && r.outcome === r.expect);
  assert.equal(result.proof.rules.length, D.fixtures.fixtures.length);
  for (const rule of result.proof.rules) assert.equal(rule.outcome, rule.expect);
  assert.equal((await check(off.D, off.state)).held, false);
});

test('Publish requires the exact approval and verification, declares and retains, and rereads every digest', async () => {
  const proof = await check(D, verified), input = publicationRequest(proof);
  const effects = fixtureServices(), context = { D, state: verified, services: effects };
  for (const change of [{authorization:'denied'}, {verification:sha256('stale')}, {revision:sha256('other')}]) {
    await assert.rejects(turn('publish', { ...input, ...change }, context), /NOT_AUTHORIZED/);
    assert.deepEqual([effects.kept.size, effects.declared.length, effects.retained.length], [0, 0, 0]);
  }
  const published = await turn('publish', input, context);
  assert.equal(published.status, 'PUBLISHED');
  assert.deepEqual(effects.declared.sort(), [...verified.drafted].sort());
  assert.equal(effects.retained.length, R.resolution(verified).filter(r => r.disposition === D.ruleset.proposes).length);
  assert.ok(R.resolution(published.state).every(r => r.disposition === D.ruleset.kept));
  const read = await readPublished(D, published.result, effects.store);
  for (const sc of R.document(verified).scenarios) assert.deepEqual(read.sources.get(sc.id), scenarioSej(D, sc));
  const corrupt = published.result.artifacts[0].at;
  effects.kept.set(corrupt, 'changed');
  await assert.rejects(readPublished(D, published.result, effects.store), /DIGEST_MISMATCH/);
  await assert.rejects(turn('publish', input, context), /DIGEST_MISMATCH/);
});

test('a move follows content and rebinds changed registrations, then stores only the binding', async () => {
  const effects = fixtureServices(), proof = await check(D, verified);
  const published = await turn('publish', publicationRequest(proof), { D, state: verified, services: effects });
  const moved = D.project.revisions.find(r => r.from === rev && D.edits[r.edits].some(e => e.drop));
  const dropped = D.edits[moved.edits].filter(e => e.drop);
  for (const { source } of dropped) {
    const found = R.boundOf(moved.id, rev, { circuit: source });
    assert.ok(found.holds && found.moved === source);
    assert.deepEqual(R.world(moved.id).sources[found.circuit].steps, current.sources[source].steps);
  }
  // Registering the moved controls changes the initializer itself. A fresh
  // binding for those bytes is required even though the callbacks moved intact.
  const next = { ...published.state, rev: moved.id, resolved: [rev, moved.id], observed: [rev, moved.id] };
  assert.equal((await check(D, next)).held, false);
  const obligations = D.obligations.obligations.map(o => {
    const b = R.bindingAt(moved.id, o);
    if (!b?.operations.some(op => op.at?.some(a => !R.boundOf(moved.id, b.since, a).holds))) return o;
    return { ...o, bindings: [...o.bindings, { ...b, since: moved.id }] };
  });
  const data = { ...D, obligations: { ...D.obligations, obligations } }, again = await check(data, next);
  assert.ok(again.held, again.reason);
  const result = await turn('publish', publicationRequest(again), { D: data, state: next, services: effects });
  assert.deepEqual(result.result.stored, [result.result.binding.at]);
  assert.deepEqual(new Set(result.result.reused), new Set(published.result.artifacts.map(a => a.at)));
  assert.equal(ctx(data).document(next).digests.semantic, R.document(verified).digests.semantic);
  assert.notEqual(ctx(data).document(next).digests.binding, R.document(verified).digests.binding);
});

test('Debug reproduces the failed case, checks the original bytes and verifies the reviewed revision and consumers', async () => {
  const broken = initial(D, 'debug'), repair = D.project.repairs.find(x => x.failure === broken.rev);
  const fixed = { ...broken, rev: repair.candidate, resolved: [...broken.resolved, repair.candidate] };
  const scenario = s => R.document(s).scenarios.find(sc => sc.obligation === repair.obligation);
  const circuit = s => sha256(sourceText(scenarioSej(D, scenario(s))));
  const request = { revision: R.world(broken.rev).digest, circuit: circuit(broken), evidence: digest(R.observations(broken.rev)[repair.action][repair.fixture]) };
  const changed = spansOf(D, broken, scenario(broken), 'operation:' + repair.operation).filter(x => x.circuit === repair.source);
  assert.ok(changed.length);
  const current = componentSourceOf(D, R.world(broken.rev), scenario(broken).id, 'operation:' + repair.operation, changed);
  assert.ok(current.unavailable && !current.ranges.length);
  const reproduce = args => {
    const state = args.revision === request.revision ? broken : fixed;
    const r = repeatIssue(D, state, repair);
    return { ...args, run: randomUUID(), scenario: scenario(state).id, operation: repair.operation, source: repair.source,
      kernel: r.kernel, fixture: repair.fixture, input: { action: repair.action, fixture: repair.fixture },
      expected: r.expect, actual: r.outcome };
  };
  const reviewedFix = (failure, source) => {
    assert.equal(source.revision, repair.baseline);
    assert.ok(source.ranges.some(r => r.from <= repair.line && repair.line <= r.to));
    return { approved: true, D, state: fixed, revision: R.world(fixed.rev).digest, circuit: circuit(fixed) };
  };
  const run = overrides => turn('debug', request, { D, state: broken, services: { reproduce, reviewedFix, ...overrides } });
  assert.equal((await run({ reviewedFix: () => null })).reason, 'REVIEW_REQUIRED');
  const wrong = args => ({ ...reproduce(args), input: { different: args.revision } });
  assert.equal((await run({ reproduce: wrong })).reason, 'RETRY_FAILED');
  const result = await run({});
  assert.equal(result.status, 'FIX_VERIFIED', result.reason);
  assert.notEqual(result.failure.actual, result.after.actual);
  assert.equal(result.verification.proof.held, result.verification.proof.cases);
});

test('Execute uses retrieved circuits, separate visits, new input and only this run’s output', async () => {
  const effects = fixtureServices();
  const { result: publication } = await turn('publish', publicationRequest(await check(D, verified)), { D, state: verified, services: effects });
  const project = await readPublished(D, publication, effects.store);
  const entry = project.record.manifest.files.find(f => f.calls?.length);
  const source = project.record.artifacts.find(a => a.path === entry.path);
  const sc = project.record.document.scenarios.find(s => s.id === source.scenario);
  const recorded = D.output.records.find(o => o.circuit === sc.id && o.file && o.file.text === o.payload);
  const fixture = recorded.run;
  const input = Object.fromEntries(sc.input.fields.map(field => [field.name, randomUUID()]));
  const request = { circuit: entry.digest, input, mode: 'fixture' };
  const adapter = {
    mode: request.mode,
    effect(call) {
      assert.deepEqual(call.input, input);
      const member = project.record.document.scenarios.find(s => s.id === call.circuit);
      return { ...call, answer: R.observations(rev)[member.actions[0]][fixture] };
    },
    output: info => ({ ...info, kind: 'cli', command: info.circuit, stdout: canonical(info.input), stderr: '', exitCode: 0 })
  };
  const execute = changes => turn('execute', request, { D, publication, services: { ...effects, adapter: () => ({ ...adapter, ...changes }) } });
  const a = await execute(), b = await execute();
  assert.equal(a.status, 'EXECUTED', a.reason);
  assert.equal(b.status, 'EXECUTED', b.reason);
  assert.notEqual(a.run, b.run);
  assert.equal(a.output.stdout, canonical(input));
  assert.equal(a.output.trace, digest(a.visits));
  const [root, ...children] = a.visits;
  assert.equal(children.length, entry.calls.length);
  assert.equal(new Set(children.map(c => c.id)).size, children.length);
  for (const v of children) {
    const op = sc.operations.find(o => o.id === v.via);
    const target = project.record.document.scenarios.find(s => s.obligation === op.invokes);
    assert.equal(v.parent, root.id);
    assert.deepEqual([v.circuit, v.kernel], [target.id, target.kernel]);
    assert.ok(root.calls.some(c => c.operation === v.via && c.provider === v.circuit && c.kernel === v.kernel));
  }
  for (const bad of [{ output: () => null }, { output: () => a.output }, { effect: () => null }, { mode: 'project' }]) {
    assert.equal((await execute(bad)).status, 'UNEXECUTED');
  }
});

// The page follows the same path under a retained reader and governed-model
// fixture responses. Neither a server nor a client receives the fixtures.
function opened() {
  const base = projectExperience({ id: D.project.id, name: D.project.name, glyph: D.project.glyph,
    entry: D.project.from.entry, code: D.code, from: null });
  return { base, s: initial(base, base.start) };
}

test('the real turn supplies the same board, chips, source and editor after the three edits are reloaded', async () => {
  const { base, s } = opened(), calls = [], runId = randomUUID();
  const catalogue = async () => ({ ids: new Set(base.takes.transform), proposal: async () => form.steps });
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
      assert.deepEqual(input, { repository: request.project, revision: digest(D.code) });
      run = { runId, output: await turn('transform', input, { D, services: { ...services, read, current: () => true } }) };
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
  const io = { catalogue, current: () => true, state: () => s, ...projectCommands(base, call, stream) };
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
  for (const {data, state} of [transformed, restored]) {
    const world = ctx(data);
    assert.equal(world.world(state.rev).digest, request.revision);
    assert.deepEqual(world.document(state), off.output.document);
    assert.deepEqual(world.record(state), off.output.resolution);
    const html = shellHtml(data, state);
    assert.match(html, /sr-asm/);
    assert.doesNotMatch(html, /data-t="transform"/);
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
    await assert.rejects(transformTurn(base, { ...io, start: () => run,
      keep: () => ({ command: 'send-agent-message', conversationId, ...receipt }) }), /NOT_KEPT/);
    assert.equal(base.transforming, false);
    assert.equal(base.answered, undefined);
  }
});

test('navigation, incomplete catalogues, the old proposal and superseded turns never write', async () => {
  const { base, s } = opened();
  assert.ok(shellHtml(base, s).includes('data-t="transform"'));
  assert.match(shellHtml(base, apply(base, s, 'view:rules')), /resolver/);
  const ids = new Set(base.takes.transform);
  const io = { current: () => true, state: () => s, start: assert.fail, keep: assert.fail };
  for (const missing of ids) {
    const part = new Set(ids);
    part.delete(missing);
    assert.deepEqual(await transformTurn(base, { ...io, catalogue: () => ({ids: part}) }), {missing: [missing]});
  }
  const old = () => ({ids, proposal: () => ['derive', 'ask', 'answer']});
  assert.deepEqual(await transformTurn(base, { ...io, catalogue: old }), {missing: [form.id]});
  let current = true;
  const catalogue = () => ({ids, proposal: () => form.steps});
  const pending = transformTurn(base, { ...io, catalogue, start: () => ({code: 'RUN_FAILED'}) });
  assert.equal(await transformTurn(base, { ...io, catalogue: assert.fail }), null);
  await assert.rejects(pending, /RUN_FAILED/);
  const late = await transformTurn(base, { ...io, catalogue, current: () => current,
    start: async () => { current = false; return {}; } });
  assert.equal(late, null);
  assert.equal(base.transforming, false);
});
