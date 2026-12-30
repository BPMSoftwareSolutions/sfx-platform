// One run on its circuits (js/run-circuits.js), as the coding agent opens it under a turn, over the retained API evidence of run 321bffd5
// (docs/capability-experience/evidence/321bffd5, answered through the client's workspace adapter by experience-kept.mjs keptReads).
// A run that ended is read whole and drawn with every capability it reached. A run that still works is drawn from the events its live
// stream has sent so far, here the run's own kept events cut where a stream could have stopped: nothing until it reached a capability,
// then each capability it reached, an execution that has returned nothing yet drawn working, never as an outcome it did not match.
// One cache serves every drawing of a run, so each circuit is read once. Nothing expected is typed here: each expectation is read from the
// run's events, its timeline and the words Maintenance draws them with.
import test from 'node:test';
import assert from 'node:assert/strict';
import { keptReads, RUNS } from '../experience-kept.mjs';
import { capabilitiesOf, recordsOf, timelineOf } from '../experience-timeline.js';
import { runRead } from './js/reads.js';
import { runCircuits, circuitCache } from './js/run-circuits.js';
import { W } from './js/data.js';

const R = RUNS.find((r) => r.id.startsWith('321bffd5'));
const kept = await keptReads(R);
const { built } = await runRead(kept, R.id);
const reachedAll = [...new Set(capabilitiesOf(built).map((c) => c.capability))];
/** The run's events, as its stream sent them. */
const events = [];
for (let after = 0; ;) {
  const page = await kept(`/workspace/runs/${encodeURIComponent(R.id)}/events?after=${after}`);
  events.push(...page.events);
  if (!page.hasMore || !(page.nextCursor > after)) break;
  after = page.nextCursor;
}
/** Every read the drawing makes, counted by path. */
const counted = () => {
  const n = new Map();
  const read = (/** @type {string} */ path) => { n.set(path, (n.get(path) ?? 0) + 1); return kept(path); };
  return { read, n };
};
const chipsOf = (/** @type {string} */ svg) => [...svg.matchAll(/<g class="chip end-([a-z]+)"[^>]*data-t="chip:([^"]+)"/g)].map((m) => ({ end: m[1], cap: m[2] }));
const words = W.surface.estate.ends;

test('Explorer links follow the displayed execution and leave Maintenance actions intact', async () => {
  const all = [];
  const out = await runCircuits(kept, R.id, W, { explore: 'Explorer', drawn: d => all.push(d) });
  for (const frame of [all[0], out]) {
    const links = [...frame.svg.matchAll(/<a class="chip-explore" href="([^"]+)"/g)]
      .map(m => new URL(m[1].replaceAll('&amp;', '&'), 'https://workspace.invalid'));
    assert.deepEqual(links.map(u => u.searchParams.get('capability')), chipsOf(frame.svg).map(c => c.cap));
    assert.equal(links.length, (frame.svg.match(/data-cmd=/g) ?? []).length);
    for (const [i, url] of links.entries()) {
      const q = url.searchParams;
      assert.equal(url.pathname, '/circuit/explorer');
      assert.equal(q.get('run'), R.id);
      if (!i) { assert.equal(q.get('child'), null); continue; }
      const cap = capabilitiesOf(built).find(c => c.capability === q.get('capability'));
      assert.ok(cap.roots.includes(q.get('child')));
      if (cap.roots.length === 1) {
        assert.equal(q.get('namespace'), cap.namespace);
        assert.equal(q.get('scenario'), cap.scenario);
      }
    }
  }
});

test('watch-invocation draws only the exact execution on the chip, including a repeated capability', async () => {
  const cache = circuitCache(), repeated = capabilitiesOf(built).find(c => c.roots.length > 1);
  for (const focusRoot of repeated.roots.slice(0,2)) {
    const overview = await runCircuits(kept,R.id,W,{events,cache,focusRoot,working:false});
    assert.ok(overview.svg.includes('aria-current="step" data-invocation="' + focusRoot + '"'));
    const own = await runCircuits(kept,R.id,W,{events,cache,focusRoot,individual:true,working:false});
    assert.match(own.svg,/^<svg class="bp"/);
    assert.match(own.svg,/data-t="operation:/);
    assert.doesNotMatch(own.svg,/class="chip |data-cmd=/);
    assert.equal(own.root,focusRoot);
    const provisional = { id:repeated.capability, circuit:cache.circuits[repeated.capability] };
    const frames = [];
    await runCircuits(kept,R.id,W,{events,focusRoot,individual:true,working:false,provisional,drawn:d=>frames.push(d)});
    assert.equal(frames[0].svg,own.svg);
    assert.equal(frames.at(-1).svg,own.svg);
  }
  const absent = await runCircuits(kept,R.id,W,{events,cache,individual:true,focusRoot:'unrelated'});
  assert.equal(absent.svg,'');
});

test('report-replay restricts the drawing to the chosen admission and keeps the Explorer child identity', async () => {
  const calls = events.filter(e => e.kind === 'nested-capability-invocation.v1' && e.payload.kind === 'admission');
  const admitted = calls.at(-1), entryRoot = admitted.payload.rootExecutionId;
  const drawing = await runCircuits(kept,R.id,W,{events,entryRoot,explore:'Explorer',working:false});
  assert.deepEqual(drawing.reached,[admitted.payload.capabilityId]);
  assert.ok(drawing.svg.includes('child='+encodeURIComponent(entryRoot)));
  assert.ok(drawing.svg.includes('data-invocation="'+entryRoot+'"'));
  const before = events.filter(e => e.cursor < admitted.cursor);
  assert.equal(await runCircuits(kept,R.id,W,{events:before,entryRoot}),null);
  assert.equal(await runCircuits(kept,R.id,W,{events:[...events,admitted],entryRoot}),null);
});

test('watch-transform lights the selected invocation on the shared estate drawing, including repeated providers', async () => {
  const repeated = capabilitiesOf(built).find(c => c.roots.length > 1);
  const cache = circuitCache();
  for (const root of repeated.roots.slice(0,2)) {
    const at = events.findIndex(e => e.payload?.rootExecutionId === root && e.kind === 'nested-capability-invocation.v1');
    assert.ok(at > 0);
    const frame = await runCircuits(kept, R.id, W, {
      events:events.slice(0,at+1), cache, focusRoot:root, explore:'Explorer'
    });
    assert.deepEqual([...frame.svg.matchAll(/data-t="chip:([^"]+)" aria-current="step"/g)].map(m => m[1]),[repeated.capability]);
    const links = [...frame.svg.matchAll(/<a class="chip-explore" href="([^"]+)"/g)];
    const href = links[frame.reached.indexOf(repeated.capability)][1].replaceAll('&amp;', '&');
    assert.equal(new URL(href,'https://workspace.invalid').searchParams.get('child'), root);
  }
  const end = await runCircuits(kept,R.id,W,{events,cache,working:false,focusRoot:'unrelated'});
  assert.doesNotMatch(end.svg,/aria-current="step"/);
});

test('a run that ended is drawn with every capability it reached, each lit by its circuit', async () => {
  const { read } = counted();
  const all = [];
  const out = await runCircuits(read, R.id, W, { drawn: (d) => all.push(d) });
  assert.deepEqual(out.reached, reachedAll);
  assert.equal(out.reading, 0);
  assert.deepEqual(chipsOf(out.svg).map((c) => c.cap), reachedAll);
  assert(!chipsOf(out.svg).some((c) => c.end === 'working' || c.end === 'unread'), 'no chip of a run that ended works or is unread');
  assert(!out.svg.includes(words.working));
  // Drawn at once with every circuit not read yet, then again as each is read.
  assert.equal(all[0].reading, reachedAll.length);
  assert.equal(all.at(-1).reading, 0);
  assert.deepEqual(all.at(-1).pending, []);
});

// provider-receipt (view-project-file.v1): the drawing, Explorer and a request's receipt read one outcome from one return.
test('a return that names only its transport is lit by the declared outcome its retained response names', async () => {
  const returns = [...built.run.cells.values()].filter((p) => p.cellAltitude === 'scenario' && p.outcomeVariant === 'completed'), cache = circuitCache();
  for (const p of returns) {
    const d = await runCircuits(kept, R.id, W, { events, working: false, cache, focusRoot: p.rootExecutionId });
    const chip = chipsOf(d.svg).find((c) => p.semanticAddress.startsWith(c.cap + '/')), said = p.outcomeShape?.payload;
    // Its digest alone names nothing: the response itself has to be held.
    assert.equal(chip.end, said ? 'success' : 'unmatched', p.rootExecutionId);
  }
  assert.ok(returns.some((p) => p.outcomeShape?.payload?.status === 'EXCHANGED') && returns.some((p) => p.outcomeShape?.payloadRef));
});

test('a run that still works is drawn from the events its stream sent: nothing before it reached a capability, then each it reached', async () => {
  const { read } = counted();
  const reachedBy = (/** @type {number} */ k) => {
    const b = timelineOf(recordsOf(events.slice(0, k), new Map()));
    return b && !b.refused && b.timeline ? [...new Set(capabilitiesOf(b).map((c) => c.capability))] : [];
  };
  const first = events.findIndex((_, i) => reachedBy(i + 1).length > 0);
  assert(first > 0, 'the run reached its first capability after some events');
  assert.equal(await runCircuits(read, R.id, W, { events: events.slice(0, first), wait: false }), null);
  const half = Math.floor(events.length / 2);
  const out = await runCircuits(read, R.id, W, { events: events.slice(0, half), wait: true });
  assert(out.reached.length > 0 && out.reached.length <= reachedAll.length);
  assert.deepEqual(out.reached, reachedAll.slice(0, out.reached.length), 'reached in the run\'s order');
  assert.deepEqual(chipsOf(out.svg).map((c) => c.cap), out.reached);
});

test('an execution that has returned nothing yet is drawn working, never as an outcome it did not match', async () => {
  const { read } = counted();
  // The run cut just before its root returned its outcome: the root has returned nothing yet.
  const returned = events.findLastIndex((e) => e.kind === 'execution-outcome-returned.v1');
  assert(returned > 0);
  const cut = events.slice(0, returned);
  const out = await runCircuits(read, R.id, W, { events: cut, wait: true });
  const chips = chipsOf(out.svg);
  assert(chips.some((c) => c.end === 'working'), `some chip works: ${chips.map((c) => c.end)}`);
  assert(out.svg.includes(words.working));
  assert(!out.svg.includes(words.unmatched.replace('{id}', 'RUNNING')), 'no execution still working is said to match no declared outcome');
  // The same run read whole: nothing works.
  const whole = await runCircuits(read, R.id, W, {});
  assert(!chipsOf(whole.svg).some((c) => c.end === 'working'));
});

test('every drawing of one run shares one cache: each circuit is read once however often the run is drawn', async () => {
  const { read, n } = counted();
  const cache = circuitCache();
  for (const k of [Math.floor(events.length / 3), Math.floor((events.length * 2) / 3), events.length]) {
    await runCircuits(read, R.id, W, { events: events.slice(0, k), cache, wait: true });
  }
  await runCircuits(read, R.id, W, { cache });
  const circuitReads = [...n.entries()].filter(([p]) => !p.startsWith('/workspace/runs/'));
  assert(circuitReads.length > 0);
  for (const [p, times] of circuitReads) assert.equal(times, 1, `${p} read ${times} times`);
  assert.deepEqual(Object.keys(cache.circuits).sort(), [...reachedAll].sort());
});

test('a stream followed to the run\'s exit draws the run as its kept read does', async () => {
  assert.equal(events.at(-1).kind, 'run.exited');
  const { read } = counted();
  const fromStream = await runCircuits(path => {
    assert(!path.startsWith('/workspace/runs/') || path.includes('/graph?'), path);
    return read(path);
  }, R.id, W, { events, working: false });
  const fromKept = await runCircuits(read, R.id, W, {});
  assert.deepEqual(chipsOf(fromStream.svg), chipsOf(fromKept.svg));
  assert.deepEqual(fromStream.reached, fromKept.reached);
});

test('layouts arrive before blocked words, and survive a refusal', async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let ready;
  const layouts = new Promise(resolve => { ready = resolve; });
  const done = runCircuits(async path => {
    if (path.includes('/details')) { await gate; throw new Error('HTTP_403'); }
    return kept(path);
  }, R.id, W, { events, working: false, drawn: d => { if (!d.reading) ready(d); } });
  const early = await layouts;
  release();
  const last = await done;
  assert.equal(early.reading, 0);
  assert.deepEqual(early.pending.sort(), [...reachedAll].sort());
  assert.deepEqual(chipsOf(last.svg), chipsOf(early.svg));
  assert.equal(Object.keys(last.refused).length, reachedAll.length);
  assert.deepEqual(last.pending, []);
});

test('a second whole stream reuses declaration reads, and clearing forces fresh reads', async () => {
  const { declarationReads } = await import('./js/reads.js');
  const shared = declarationReads();
  const { read, n } = counted();
  const draw = () => runCircuits(read, R.id, W, { events, working: false, shared });
  await draw();
  n.clear();
  await draw();
  assert.deepEqual([...n.keys()].filter(p => !p.includes('/graph?')), []);
  shared.clear();
  await draw();
  assert([...n.keys()].some(p => p.includes('/scenario')));
});

test('explicit opens, whole runs, newest entries, executed scenarios, then details', async () => {
  const { paced } = await import('./js/reads.js');
  const order = [];
  const read = paced(async path => { order.push(path); }, 1);
  await Promise.all([read('busy'), read('/a/details'), read.executed('/a/scenario'),
    read.forTurn(() => 1)('/old/scenario'), read.forTurn(() => 2)('/new/scenario'),
    read('/workspace/runs/r'), read.first('/opened/details')]);
  assert.deepEqual(order, ['busy', '/opened/details', '/workspace/runs/r', '/new/scenario', '/old/scenario', '/a/scenario', '/a/details']);
});

test('declarations expire independently, evict by use, and isolate graph and session changes', async () => {
  const { declarationReads } = await import('./js/reads.js');
  let time = 0, calls = 0;
  const shared = declarationReads({ limit: 2, age: 10, now: () => time });
  const read = (path, digest = 'a') => shared.get(path, digest, async () => ++calls);
  assert.equal(await read('entry'), 1);
  assert.equal(await read('details'), 2);
  time = 9;
  assert.equal(await read('entry'), 1);
  assert.equal(await read('extra'), 3);
  assert.equal(await read('details'), 4);
  assert.equal(await read('details', 'b'), 5);
  time = 19;
  assert.equal(await read('details', 'b'), 6);
  const late = read('entry');
  shared.clear();
  await late;
  assert.equal(await read('entry'), 8);
});

test('queued reads of a closed turn never start', async () => {
  const { paced } = await import('./js/reads.js');
  const started = [];
  const read = paced(async path => started.push(path), 1);
  let turn = 1;
  const first = read('running'), closed = read.forTurn(() => turn)('closed');
  turn = -1;
  await assert.rejects(closed, { name: 'AbortError' });
  await first;
  assert.deepEqual(started, ['running']);
});

test('the experience receives all executed scenarios before details resolve', async () => {
  const { readCircuit } = await import('../experience-derive.js');
  const selection = capabilitiesOf(built)[0];
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  const early = [];
  const result = await readCircuit(async path => {
    if (path.includes('/details')) await gate;
    return kept(path);
  }, selection, built.run, frame => {
    early.push(frame);
    if (frame.complete) release();
  });
  assert(result.scenarios.length > 1);
  assert.deepEqual(early.at(-1).scenarios, result.scenarios);
  assert.equal(early.at(-1).details, null);
  assert(result.details.body);
});

test('a different graph refreshes just that capability on a second turn', async () => {
  const { declarationReads } = await import('./js/reads.js');
  const shared = declarationReads(), { read, n } = counted();
  await runCircuits(read, R.id, W, { events, shared });
  const root = capabilitiesOf(built)[0];
  const other = events.find(e => e.payload?.canonicalGraphDigest && !root.roots.includes(e.payload.rootExecutionId));
  const changed = events.map(e => root.roots.includes(e.payload?.rootExecutionId) && e.payload.canonicalGraphDigest
    ? { ...e, payload: { ...e.payload, canonicalGraphDigest: other.payload.canonicalGraphDigest } } : e);
  n.clear();
  await runCircuits(read, R.id, W, { events: changed, shared });
  const paths = [...n.keys()].filter(p => p.startsWith('/workspace/circuits/'));
  assert(paths.some(p => p.includes('/details')));
  assert(paths.some(p => p.includes('/scenario')));
  assert(paths.every(p => p.includes('/' + root.capability + '/')));
});

test('only the missing executed scenario is fetched on the next turn, and words arrive after layout', async () => {
  const { declarationReads } = await import('./js/reads.js');
  const shared = declarationReads(), { read, n } = counted();
  const root = capabilitiesOf(built)[0];
  let omitted, release, ready;
  const gate = new Promise(resolve => { release = resolve; });
  const layout = new Promise(resolve => { ready = resolve; });
  const partial = { ...shared, get(path, digest, ask) {
    if (path.includes('/' + root.capability + '/scenario') && path.includes('scenarioId=') && !omitted) {
      omitted = path;
      return ask(path);
    }
    return shared.get(path, digest, ask);
  } };
  const first = runCircuits(async path => {
    if (path.includes('/details')) await gate;
    return read(path);
  }, R.id, W, { events, working: false, shared: partial, drawn: d => { if (!d.reading) ready(d); } });
  const early = await layout;
  release();
  const complete = await first;
  assert(omitted);
  assert(early.pending.length);
  assert.deepEqual(complete.pending, []);
  assert.notEqual(complete.svg, early.svg);
  n.clear();
  const next = await runCircuits(read, R.id, W, { events, working: false, shared });
  assert.deepEqual([...n.keys()].filter(p => p.startsWith('/workspace/circuits/')), [omitted]);
  assert.equal(next.svg, complete.svg);
});

test('the catalogue drawing preserves the retained SVG, rechecks one version per turn and refreshes changed projections', async () => {
  const { declarationReads } = await import('./js/reads.js');
  const { declaredWorkspaceResponse } = await import('../../../clients/api/workspace.mjs');
  const { readCircuit } = await import('../experience-derive.js');
  const shared = declarationReads(), documents = new Map();
  for (const selection of capabilitiesOf(built)) documents.set(selection.capability, await readCircuit(kept, selection, built.run));
  const sample = documents.values().next().value.details.body;
  let stamp = sample.readingDefinitionSha256;
  let changeDuringRead = false, layoutOnly = false, originals = 0;
  const requests = [];
  async function read(path) {
    if (path.startsWith('/workspace/runs/')) return kept(path);
    if (changeDuringRead && /\/(scenario|details)(?:\?|$)/.test(path)) { originals++; return kept(path); }
    const response = await declaredWorkspaceResponse(new URL(path, 'http://client'), 'GET', async route => {
      const url = new URL(route, 'http://api'), [, , , , id, kind] = url.pathname.split('/');
      requests.push(url.pathname);
      const common = { stamp, estateModelPk: sample.estateModelPk };
      if (url.pathname.endsWith('/circuit-drawing-version')) return Response.json({ ...common, contractId: 'read-circuit-drawing-version-result.v1' });
      assert.equal(kind, 'drawing');
      if (changeDuringRead) common.stamp = '0'.repeat(64);
      assert(Array.isArray(JSON.parse(url.searchParams.get('addresses'))));
      const doc = documents.get(decodeURIComponent(id));
      return Response.json({ ...common, contractId: 'read-circuit-drawing-result.v1',
        scenarios: doc.scenarios.map(s => s.body), details: layoutOnly ? null : doc.details.body });
    });
    assert.equal(response.status, 200, path);
    return response.json();
  }
  const expected = await runCircuits(kept, R.id, W, { events, working: false });
  const draw = () => runCircuits(read, R.id, W, { events, working: false, shared, project: true });
  const first = await draw();
  assert.deepEqual(first.refused, {});
  assert.equal(first.svg, expected.svg);
  assert.equal(requests.length, reachedAll.length + 1);
  requests.length = 0;
  assert.equal((await draw()).svg, expected.svg);
  assert.deepEqual(requests, ['/sfx/v1/circuit-drawing-version']);
  stamp = documents.values().next().value.scenarios[0].body.snapshotDigest;
  requests.length = 0;
  assert.equal((await draw()).svg, expected.svg);
  assert.equal(requests.length, reachedAll.length + 1);
  let attempts = 0;
  const busyOnce = async path => {
    if (path.endsWith('/circuit-drawing-version') && ++attempts === 1)
      throw Object.assign(new Error('REQUEST_KERNEL_BUSY'), { status: 503, code: 'REQUEST_KERNEL_BUSY' });
    return read(path);
  };
  assert.equal((await runCircuits(busyOnce, R.id, W, { events, working: false, shared, project: true })).svg, expected.svg);
  assert.equal(attempts, 2);
  changeDuringRead = true;
  stamp = '1'.repeat(64);
  const changed = await draw();
  assert.deepEqual(changed.refused, {});
  assert.equal(changed.svg, expected.svg);
  assert.equal(originals, 0, 'a complete newer drawing needs no original reads');
  const before = requests.length;
  await draw();
  assert(requests.length > before + 1, 'newer results were not cached against the older version');
  // A second invocation arrives while the first selection still owns the pending drawing.
  const repeated = capabilitiesOf(built).find(c => c.roots.length > 1);
  const cut = events.findIndex(e => e.payload?.rootExecutionId === repeated.roots[1]);
  assert(cut > 0);
  const cache = circuitCache();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let issued = 0;
  const delayed = async path => {
    if (path.includes('/drawing?')) {
      if (decodeURIComponent(path).includes('/' + repeated.capability + '/')) issued++;
      await gate;
    }
    return read(path);
  };
  const options = { project: true, cache, wait: false };
  await runCircuits(delayed, R.id, W, { ...options, events: events.slice(0, cut) });
  assert.equal(issued, 1);
  await runCircuits(delayed, R.id, W, { ...options, events, working: false });
  release();
  const recovered = await runCircuits(delayed, R.id, W, { ...options, events, working: false, wait: true });
  assert.equal(issued, 1, 'both selections shared the pending drawing');
  assert.deepEqual(recovered.refused, {});
  assert.equal(recovered.svg, expected.svg);
  assert.equal(originals, 0);
  layoutOnly = true;
  const fallback = await draw();
  assert.deepEqual(fallback.refused, {});
  assert.equal(fallback.svg, expected.svg);
  assert(originals > 0, 'an incomplete changed drawing still rebuilds from the original reads');
});
