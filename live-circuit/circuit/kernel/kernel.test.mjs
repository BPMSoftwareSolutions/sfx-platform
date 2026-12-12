// The frontend kernel, node-page (kernel/js/kernel.js), held to its loop and its evaluator (the frontend kernel plan's Tests, 2). It is part
// of the SFX platform, not the SDA kernel; it takes the Node law by design, so it is held to the same vectors:
//   - sej/js/sej.js answers every vector of sej/data/sej-vectors.json as the kernels' evaluator does, with the frontend operators registered;
//   - every vector of kernel/data/vectors.json answers what the same JavaScript answers, or is refused with its code, and every operator
//     the kernel declares is exercised by one;
//   - over every module's kept examples, run through the kernel in Node with the hosts answering as the browser's do:
//       every host call is resolved by its profile (sej/data/kernels.json), entry and digest, its request and answer held to its contracts;
//       a failure outcome commits nothing and hands nothing on;
//       one event runs at a time, and the ports a run raised run before an event waiting outside: two events raised together leave the
//       same runs and the same state as the two raised one after the other;
//   - an answer outside a host's contract is caught, never committed.
// Nothing here names a module, a port, a source or an outcome: every one is read from the kernel's data and the kept evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { evaluate } from '../sej/js/sej.js';
import { sha256 } from '../sej/js/declaration.js';
import { createKernel } from './js/kernel.js';
import { OPERATORS } from './js/operators.js';
import { OPERATORS as DECLARED } from '../agent/js/operators.js';
import { modules, moduleOf, revisionsOf, drive, hostsOf, settled, text } from '../../../tools/frontend-kernel/compose.mjs';

const json = async (/** @type {string} */ p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const answers = await json('../../../docs/maintenance/evidence/2026-12-11/sej-vectors/kernel-answers.json');
const sejVectors = await json('../sej/data/sej-vectors.json');
const vectors = await json('./data/vectors.json');
const K = await json('./data/kernel.json');
const KS = await json('../sej/data/kernels.json');
const hostsDigest = sha256(text(new URL('./js/hosts.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')));
const { contracts } = hostsOf(hostsDigest);
const profiles = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, KS.profiles[h.id]]));

/** @param {any} x @param {any} scope */
const run = (x, scope) => { try { return { value: evaluate(x, scope) }; } catch (e) { return { refused: /** @type {any} */ (e).code ?? String(/** @type {Error} */ (e).message) }; } };

test("sej.js answers every kernel vector as the kernels' evaluator does, with the frontend operators registered", () => {
  assert.deepEqual(sejVectors.vectors.map((/** @type {any} */ v) => v.id), answers.answers.map((/** @type {any} */ a) => a.id));
  for (const [i, v] of sejVectors.vectors.entries()) {
    const { id, ...theirs } = answers.answers[i];
    assert.deepEqual(JSON.parse(JSON.stringify(run(v.expression, { input: sejVectors.input }))), theirs, `vector ${v.id}`);
  }
});

test('every frontend vector answers what the same JavaScript answers, or is refused with its code', () => {
  for (const v of vectors.vectors) {
    const got = run(v.expression, { input: {} });
    if (v.refused) assert.deepEqual(got, { refused: v.refused }, v.id);
    else assert.deepEqual(got, { value: new Function(`return (${v.javascript});`)() }, v.id);
  }
});

test('every operator the kernel declares is registered and exercised, and every fraction operator a vector holds is declared', () => {
  const exercised = new Set(vectors.vectors.map((/** @type {any} */ v) => v.expression.op));
  assert.deepEqual(K.operators.map((/** @type {any} */ o) => o.op).filter((/** @type {string} */ op) => !(op in OPERATORS) || !exercised.has(op)), []);
  const fractions = vectors.vectors.filter((/** @type {any} */ v) => v.need === 'sej-fraction').map((/** @type {any} */ v) => v.expression.op);
  assert.deepEqual(fractions.filter((/** @type {string} */ op) => !(op in DECLARED)), []);
});

test('the kernels document stands node-page over every host, each pinned at the hosts module it loads', () => {
  assert.deepEqual(KS.kernels.find((/** @type {any} */ k) => k.id === K.kernel.id), K.kernel);
  for (const h of K.hosts) assert.deepEqual(KS.profiles[h.id], { kernel: K.kernel.id, host: h.id, profile: `${K.kernel.id}/${h.id}`, entry: `kernel/js/hosts.js#${h.id}`, digest: hostsDigest }, h.id);
});

let failuresThroughPorts = 0;
/** Every call step of a run, a scenario's own among them. @param {any} r @returns {any[]} */
const callsOf = (r) => (r.steps ?? []).flatMap((/** @type {any} */ s) => (s.kind === 'call' && !s.skipped ? [s] : s.run ? callsOf(s.run) : []));

for (const id of modules()) {
  const last = /** @type {any} */ (revisionsOf(id).at(-1));
  const m = moduleOf(id);
  const failures = new Set(Object.values(last.sources).flatMap((/** @type {any} */ s) => s.outcomes.filter((/** @type {any} */ o) => o.classification === 'failure').map((/** @type {any} */ o) => `${s.id}#${o.id}`)));

  test(`${id}: every host call is resolved by its profile, its request and answer held, and nothing is caught`, async () => {
    for (const e of m.examples.keys()) {
      const { kernel } = await drive(id, last.sources, e, { createKernel, profiles, contracts });
      for (const r of kernel.runs) {
        assert.equal(r.caught, null, `${id} example ${e}: ${r.why} was caught: ${JSON.stringify(r.caught)}`);
        for (const s of callsOf(r)) {
          assert.deepEqual(s.resolution, { kernel: KS.profiles[s.provider].kernel, profile: KS.profiles[s.provider].profile, entry: KS.profiles[s.provider].entry, digest: hostsDigest }, `${r.why}: ${s.name}`);
          for (const c of s.calls) { assert.deepEqual(c.holds, [], `${r.why}: ${s.name}'s request`); assert.deepEqual(c.answerHolds, [], `${r.why}: ${s.name}'s answer`); }
        }
      }
    }
  });

  test(`${id}: a failure outcome commits nothing and hands nothing on`, async () => {
    let seen = 0;
    for (const e of m.examples.keys()) {
      const { steps } = await drive(id, last.sources, e, { createKernel, profiles, contracts });
      for (const s of steps) {
        const port = s.runs.find((/** @type {any} */ r) => r.why.startsWith('port:'));
        if (!port || !failures.has(`${port.source}#${port.outcome}`)) continue;
        seen++;
        assert.deepEqual(s.after, s.before, `${id}: ${port.source} ended ${port.outcome} and changed the state`);
        assert.deepEqual(s.handed, [{ failed: port.outcome }], `${id}: ${port.source} ended ${port.outcome} and handed something on`);
      }
    }
    // A module whose examples reach no failure through a port has its failures reached by its fixtures alone (kernel/fixtures.test.mjs).
    failuresThroughPorts += seen;
  });

  if (m.original.kind === 'machine') {
    test(`${id}: one event at a time, what a run raised before what waits outside`, async () => {
      let paired = 0;
      for (const [e, ex] of m.examples.entries()) {
        const one = await drive(id, last.sources, e, { createKernel, profiles, contracts });
        const sequential = one.steps.map((/** @type {any} */ s) => s.runs.map((/** @type {any} */ r) => `${r.why}>${r.source}#${r.outcome}`));
        for (let i = 1; i + 1 < ex.actions.length; i++) {
          const a = ex.actions[i], b = ex.actions[i + 1];
          if (!(a.method || a.get) || !(b.method || b.get) || a.method === 'new' || b.method === 'new') continue;
          // The two raised together, the time each reads handed in the order the two read it one after the other.
          /** @type {number[]} */
          const handed = [];
          let timers = 0;
          const k = createKernel({ app: m.app, sources: last.sources, profiles, contracts, hosts: { embody: () => ({ drawn: 0, digest: hostsDigest }), clock: () => ({ now: handed.shift() ?? NaN }), timer: (/** @type {any} */ q) => (q.set ? { id: ++timers } : { cleared: q.clear ?? null }) } });
          for (const [j, x] of ex.actions.slice(0, i).entries()) {
            handed.splice(0, handed.length, ...(x.now ?? []));
            // A timer firing raises the port the timer was set for: the port the same action's first run was started at.
            if (x.do === 'fire') await k.raise(one.steps[j].runs[0]?.why.replace(/^port:/, '') ?? '', null);
            else await k.raise(x.port, x.method === 'new' ? { ...x.with, timeline: one.input.timeline } : x.with ?? null);
            await settled(k);
          }
          handed.splice(0, handed.length, ...(a.now ?? []), ...(b.now ?? []));
          const from = k.runs.length;
          await Promise.all([k.raise(a.port, a.with ?? null), k.raise(b.port, b.with ?? null)]);
          await settled(k);
          assert.deepEqual(k.runs.slice(from).map((/** @type {any} */ r) => `${r.why}>${r.source}#${r.outcome}`), [...sequential[i], ...sequential[i + 1]], `${id} example ${e}: actions ${i + 1} and ${i + 2} raised together`);
          assert.deepEqual(k.state(), one.steps[i + 1].after, `${id} example ${e}: the state after actions ${i + 1} and ${i + 2} raised together`);
          paired++;
        }
      }
      assert.ok(paired > 0, `${id}: no two actions could be raised together`);
    });
  }

  test(`${id}: an answer outside a host's contract is caught and nothing is committed`, async () => {
    const host = K.hosts.find((/** @type {any} */ h) => callsOf({ steps: Object.values(last.sources).flatMap((/** @type {any} */ s) => s.steps.map((/** @type {any} */ x) => ({ ...x, kind: x.provider ? 'call' : 'value' }))) }).some((/** @type {any} */ s) => s.provider === h.id));
    const { kernel, steps } = await drive(id, last.sources, 0, { createKernel, profiles, contracts, hosts: { [host.id]: () => ({ out: 'of contract' }) } });
    const caught = kernel.runs.filter((/** @type {any} */ r) => r.caught?.side === 'answer');
    assert.ok(caught.length > 0, `${id}: ${host.id} answered out of its contract and nothing was caught`);
    for (const s of steps) if (s.runs.some((/** @type {any} */ r) => r.why.startsWith('port:') && r.caught)) assert.deepEqual(s.after, s.before, `${id}: a caught run changed the state`);
  });
}

test('the kept examples reach a failure through a port, so a failure committing nothing is held on real runs', () => {
  assert.ok(failuresThroughPorts > 0, 'no kept example reaches a failure through a port');
});
