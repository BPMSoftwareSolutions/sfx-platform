// A run of one of the API catalogue's capabilities, opened where any run opens: Maintenance's In the estate (js/page.js over js/reads.js
// runRead), the run drawn in place (js/run-circuits.js, the API catalogue's activation circuit among them) and Run analysis (its inspection,
// run-analysis/js/inspect.js). Over the retained API evidence of publisher run bf2465db and evolution proof e59dd518
// (docs/maintenance/evidence/2026-12-07), read from api-staging as the pages read them.
//
// Two things set these runs apart, and each is read from the runs' own events, never typed here:
//   - The run also runs graphs outside its own invocations. The publisher runs every fixture's graph under one root
//     (execution:graph:run-host-catalog-fixture), and the evolution proof's collector invokes its reads again and again under one root.
//     The whole run names no single execution; its admission names its own: the admitted capability's root and each execution it invoked
//     once (as Explorer reads a recorded run, console-sources.js invocationTree). An execution invoked again under one root is left out.
//   - The estate's reads do not list these capabilities. As api-staging answered on 2026-12-21, a circuit's scenario read refuses 404
//     CELL_EXECUTION_FAILED and its details read 404 CAPABILITY_NOT_FOUND: the pair of misses Explorer confirms before it reads another
//     source (explorer.js readOtherSource). Each is then drawn from the run that carries it (api-catalogue/js/run-circuit-of.js), as the
//     API catalogue draws its own. Any other refusal, a read route briefly undeclared among them, is drawn as not read, never replaced.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { recordsOf, timelineOf, admittedOf } from '../experience-timeline.js';
import { runRead, unlistedRead } from './js/reads.js';
import { runCircuits } from './js/run-circuits.js';
import { carriedCircuitOf } from '../api-catalogue/js/run-circuit-of.js';
import { inspectOf } from '../run-analysis/js/inspect.js';
import { R as RD } from '../run-analysis/js/data.js';
import { initial, step, activeOf, runReadsOf } from '../run-analysis/js/app.js';
import { runView } from '../run-analysis/js/views/run.js';
import { W } from './js/data.js';

const kept = (/** @type {string} */ path) => JSON.parse(gunzipSync(readFileSync(new URL('../../../docs/maintenance/evidence/' + path, import.meta.url))));
const RUNS = [kept('2026-12-07/api-catalogue-host/publisher-events.json.gz'), kept('2026-12-07/api-catalogue-circuits/verify-events.json.gz')];
/** The estate's answers to a circuit's reads, by read, as each page's read throws them (Maintenance's with the body, the others with the code). */
const NOT_LISTED = Object.freeze({ scenario: { status: 404, body: { error: 'CELL_EXECUTION_FAILED' } }, details: { status: 404, code: 'CAPABILITY_NOT_FOUND' } });
const UNDECLARED = Object.freeze({ scenario: { status: 404, code: 'OPERATION_NOT_DECLARED' }, details: { status: 404, body: { error: 'OPERATION_NOT_DECLARED' } } });
const BUSY = Object.freeze({ scenario: { status: 503, code: 'REQUEST_KERNEL_BUSY' }, details: { status: 503, code: 'REQUEST_KERNEL_BUSY' } });

/** What a run's own events say of it: its admitted capability, its root, each execution it invoked once, and what its root returned. @param {any[]} events */
function ownOf(events) {
  const admitted = events.find((e) => e.kind === 'run.admitted').payload.capability;
  const root = 'execution:graph:' + admitted.subject;
  const invoked = events.filter((e) => e.kind === 'nested-capability-invocation.v1').map((e) => e.payload);
  const times = new Map();
  for (const p of invoked) times.set(p.rootExecutionId, (times.get(p.rootExecutionId) ?? 0) + 1);
  const tree = new Set([root]), children = [];
  for (const p of invoked) if (tree.has(p.parentRootExecutionId) && times.get(p.rootExecutionId) === 1) { tree.add(p.rootExecutionId); children.push(p); }
  const returned = events.find((e) => e.kind === 'execution-outcome-returned.v1' && e.payload.rootExecutionId === root)?.payload;
  const steps = [...new Set(events.filter((e) => e.payload?.testimonyType === 'cell-execution-testimony.v1' && e.payload.rootExecutionId === root &&
    /^cell:mechanic:[^:]+$/.test(e.payload.cellId)).map((e) => e.payload.cellId))];
  const elsewhere = new Set(events.map((e) => e.payload?.rootExecutionId).filter((r) => r && !tree.has(r)));
  return { admitted, root, tree, children, returned, steps, elsewhere };
}

/** The API host's answers for one run, as the pages read them: the run, its events in pages, and the estate's circuit reads refused as given. @param {any} page @param {Record<string, any>} circuits */
function hostOf(page, circuits = NOT_LISTED) {
  const { runId, events } = page;
  const own = ownOf(events);
  // The run read names no capability: staging answered /workspace/runs/<id> for run 2b8e19fd with its runId alone (2026-12-21).
  const run = { runId };
  const asked = /** @type {string[]} */ ([]);
  const read = async (/** @type {string} */ path) => {
    asked.push(path);
    const at = `/workspace/runs/${runId}`;
    if (path === at) return run;
    if (path.startsWith(at + '/events?after=')) {
      const after = Number(new URL(path, 'https://workspace.invalid').searchParams.get('after'));
      const rest = events.filter((e) => e.cursor > after), part = rest.slice(0, 500);
      return { runId, events: part, nextCursor: part.at(-1)?.cursor ?? after, latestCursor: events.at(-1).cursor, hasMore: rest.length > part.length };
    }
    if (path.startsWith('/workspace/circuits/')) {
      const refusal = circuits[path.includes('/details') ? 'details' : 'scenario'];
      throw Object.assign(new Error(`${path} answered ${refusal.status}`), refusal);
    }
    throw Object.assign(new Error(`not retained: ${path}`), { status: 404, code: 'NOT_RETAINED' });
  };
  return { read, asked, own, runId, events };
}

/** A step's name within its capability: its cell without the mechanic prefix and the capability's own. @param {string} cap */
const local = (cap) => (/** @type {string} */ cellId) => { const id = cellId.replace(/^cell:mechanic:/, ''); return id.startsWith(cap + '.') ? id.slice(cap.length + 1) : id; };
const chipsOf = (/** @type {string} */ svg) => [...svg.matchAll(/<g class="chip end-([a-z]+)"[^>]*data-t="chip:([^"]+)"/g)].map((m) => ({ end: m[1], cap: m[2] }));

for (const page of RUNS) {
  const short = page.runId.slice(0, 8);
  const { own } = hostOf(page);

  test(`${short}: the run is read as its admission names it, not refused for the graphs it ran outside its own`, () => {
    assert.ok(own.elsewhere.size, 'the run also ran graphs outside its own invocations');
    const built = /** @type {any} */ (timelineOf(recordsOf(page.events), { admitted: admittedOf(page.events) }));
    assert.ok(!built.refused, 'the run names an execution');
    const [root, ...rest] = built.timeline.executions;
    assert.equal(root.capability, own.admitted.subject);
    assert.equal(root.variant, own.returned.outcomeVariant);
    assert.deepEqual(root.operations.map((/** @type {any} */ o) => o.id), own.steps.map(local(own.admitted.subject)));
    assert.deepEqual(rest.map((/** @type {any} */ x) => x.capability), own.children.map((p) => p.capabilityId));
    assert.deepEqual(rest.map((/** @type {any} */ x) => built.roots.get(x.key)), own.children.map((p) => p.rootExecutionId));
  });

  test(`${short}: Maintenance reads the run and Run analysis finds its executions`, async () => {
    const host = hostOf(page);
    const r = await runRead(host.read, host.runId);
    assert.ok(r.built && !(/** @type {any} */ (r.built).refused), 'Maintenance stands on the run');
    const I = /** @type {any} */ (inspectOf({ run: { runId: host.runId }, events: page.events }));
    assert.deepEqual(I.execs.map((/** @type {any} */ x) => x.cap), [own.admitted.subject, ...own.children.map((p) => p.capabilityId)]);
    assert.equal(I.execs[0].outcome.variant, own.returned.outcomeVariant);
  });

  test(`${short}: each capability the estate does not list is drawn from the run that carries it`, async () => {
    const host = hostOf(page);
    const out = await runCircuits(host.read, host.runId, W, {});
    const caps = [own.admitted.subject, ...new Set(own.children.map((p) => p.capabilityId))];
    assert.deepEqual(out.reached, caps);
    assert.deepEqual(out.unread, []);
    const chips = chipsOf(out.svg);
    assert.deepEqual(chips.map((c) => c.cap), caps);
    assert.ok(chips.every((c) => c.end !== 'unread' && c.end !== 'working'), JSON.stringify(chips));
    assert.ok(!out.svg.includes(W.surface.estate.ends.unread.split('{id}')[1]), 'no chip is said not read');
    // The circuit drawn is the one the run carries for that execution: its steps are the ones the run testified under its root.
    const circuit = /** @type {any} */ (carriedCircuitOf(own.admitted.subject, page.events, [own.root], { runId: host.runId }));
    assert.deepEqual(circuit.operations.map((/** @type {any} */ o) => o.name), own.steps.map(local(own.admitted.subject)));
    assert.equal(circuit.source.file, `GET /sfx/v1/runs/${host.runId}/events`);
  });

  test(`${short}: watch-transform keeps the circuit in view when a step calls one provider again and again`, async () => {
    const calls = page.events.filter((/** @type {any} */ e) => e.kind === 'nested-capability-invocation.v1'), roots = calls.map((/** @type {any} */ e) => e.payload.rootExecutionId);
    const again = calls.find((/** @type {any} */ e, /** @type {number} */ i) => roots.indexOf(e.payload.rootExecutionId) < i) ?? page.events.at(-1);
    // Followed as it runs, or stepped through afterwards, the run is drawn from the events up to the call in view.
    for (const cursor of [again.cursor, page.events.at(-1).cursor]) {
      const host = hostOf(page), events = page.events.filter((/** @type {any} */ e) => e.cursor <= cursor);
      const out = await runCircuits(host.read, host.runId, W, { events, working: cursor !== page.events.at(-1).cursor });
      assert.ok(out?.svg, 'the drawing stays at event ' + cursor);
      assert.equal(out.reached[0], own.admitted.subject);
    }
  });

  test(`${short}: Run analysis draws each execution on the circuit the run carries, once the estate confirms it does not list it`, () => {
    const id = page.runId, caps = [own.admitted.subject, ...new Set(own.children.map((p) => p.capabilityId))];
    let S = initial(RD, { tabs: [{ kind: 'run', run: id }] });
    S = step(S, { answered: { key: `run:${id}`, state: 'ok', value: { run: { runId: id }, events: page.events, graphs: [] } } }, RD);
    const drawn = (/** @type {any} */ T) => runView(T, RD, activeOf(T)).html;
    // The run read names no capability, so the circuit it asks for first is the one its admission names, in the admission's namespace.
    const asks = runReadsOf(S, RD, activeOf(S)).circuits;
    // Only the circuits its own executions draw, as Maintenance asks for them: none a graph it ran outside its own invocations reached.
    assert.deepEqual(asks.map((/** @type {any} */ c) => c.cap), caps);
    assert.equal(asks[0].namespace, own.admitted.namespace ?? null);
    for (const cap of caps) S = step(S, { answered: { key: `circuit:${cap}`, state: 'refused', code: 'CELL_EXECUTION_FAILED' } }, RD);
    assert.ok(drawn(S).includes('class="cx-missing"'), 'a refusal that is no confirmed miss draws no circuit');
    for (const cap of caps) S = step(S, { answered: { key: `circuit:${cap}`, state: 'absent', code: 'CAPABILITY_NOT_FOUND' } }, RD);
    const html = drawn(S);
    assert.ok(html.includes('class="cx-canvas"') && !html.includes('class="cx-missing"'), 'the root execution is drawn on its circuit');
    for (const name of own.steps.map(local(own.admitted.subject))) assert.ok(html.includes(`data-t="operation:${name}"`), name);
    // The execution it invoked, chosen as its chip chooses it.
    const I = /** @type {any} */ (inspectOf({ run: { runId: id }, events: page.events }));
    const T = step(S, { exec: I.execs.find((/** @type {any} */ x) => x.cap === own.children[0].capabilityId).key }, RD);
    assert.ok(drawn(T).includes('class="cx-canvas"') && !drawn(T).includes('class="cx-missing"'), 'the execution it invoked is drawn on its circuit');
  });

  test(`${short}: any other refusal of the estate's reads is drawn as not read, never replaced by the run's record`, async () => {
    for (const refused of [BUSY, UNDECLARED]) {
      const host = hostOf(page, refused);
      const out = await runCircuits(host.read, host.runId, W, {});
      assert.deepEqual(out.unread, out.reached);
      assert.ok(chipsOf(out.svg).every((c) => c.end === 'unread'));
    }
  });
}

test('only the pair of misses Explorer confirms says the estate does not list a capability', async () => {
  const [page] = RUNS;
  const selection = { capability: 'publish-host-capabilities', namespace: 'sidefx:capabilities' };
  const missed = async (/** @type {Record<string, any>} */ answers) => {
    const { read, asked } = hostOf(page, answers);
    const refusal = await read('/workspace/circuits/publish-host-capabilities/scenario').catch((e) => e);
    return { unlisted: await unlistedRead(read, selection, refusal), asked: asked.slice(1) };
  };
  const listed = await missed(NOT_LISTED);
  assert.equal(listed.unlisted, true);
  assert.deepEqual(listed.asked, ['/workspace/circuits/publish-host-capabilities/details?namespaceId=sidefx%3Acapabilities']);
  assert.equal((await missed(UNDECLARED)).unlisted, false);
  assert.deepEqual((await missed(BUSY)), { unlisted: false, asked: [] }, 'a refusal that is no miss asks nothing more');
  assert.equal((await missed({ scenario: NOT_LISTED.scenario, details: BUSY.details })).unlisted, false);
});

test('a run that carries none of a capability draws no circuit of it', () => {
  const [page] = RUNS;
  assert.equal(carriedCircuitOf('read-code-into-circuit', page.events, ['execution:graph:read-code-into-circuit']), null);
  assert.equal(carriedCircuitOf('publish-host-capabilities', page.events, []), null);
});
