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
  assert.equal(all.length, reachedAll.length + 2);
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
  const fromStream = await runCircuits(read, R.id, W, { events, working: false });
  const fromKept = await runCircuits(read, R.id, W, {});
  assert.deepEqual(chipsOf(fromStream.svg), chipsOf(fromKept.svg));
  assert.deepEqual(fromStream.reached, fromKept.reached);
});
