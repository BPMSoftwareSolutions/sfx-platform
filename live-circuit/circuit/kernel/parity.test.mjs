// Parity, as the headless browser kept it (kernel/parity/<module>.json, written by tools/frontend-kernel/parity.mjs), held fresh and
// held (the frontend kernel plan's Tests, 5):
//   - fresh by both digests: the file it ran is the console's file as it is now, and it ran every revision the kept scene writes, each by
//     the digest of its sources;
//   - the last revision is the sources the kernel serves, and it holds on every example at every step: both sides drew the same, handed
//     out the same, set the same timers and met no fault;
//   - each example keeps the input it ran on, so the bench opens it again from what the clients serve.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { sha256 } from '../sej/js/declaration.js';
import { modules, moduleOf, revisionsOf, runsDigest } from '../../../tools/frontend-kernel/compose.mjs';

const json = async (/** @type {string} */ p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));

for (const id of modules()) {
  test(`${id}: parity is fresh by the file's digest and every revision's`, async () => {
    const m = moduleOf(id), p = await json(`./parity/${id}.json`);
    const copy = await readFile(new URL(`../${m.copy}`, import.meta.url), 'utf8');
    assert.equal(p.copy.path, m.copy);
    assert.equal(p.copy.digest, sha256(copy), `${m.copy} changed since parity ran: run it again (tools/frontend-kernel/parity.mjs)`);
    assert.deepEqual(p.revisions.map((/** @type {any} */ r) => [r.n, r.digest]), revisionsOf(id).map((r) => [r.n, r.digest]), 'parity did not run the revisions the scene writes');
  });

  test(`${id}: the last revision is the sources the kernel serves, and it holds on every example at every step`, async () => {
    const m = moduleOf(id), p = await json(`./parity/${id}.json`);
    const served = Object.fromEntries(await Promise.all(m.sources.map(async (/** @type {string} */ s) => [s, await json(`./sources/${s}.json`)])));
    const last = p.revisions.find((/** @type {any} */ r) => r.n === m.revision.n);
    for (const r of p.revisions.filter((/** @type {any} */ r) => r.again)) {
      assert.ok(r.holds && r.examples.length === m.examples.length);
      for (const [i, e] of r.examples.entries()) {
        assert.deepEqual(e.steps.map((/** @type {any} */ s) => s.action), m.examples[i].actions);
        assert.ok(e.holds && e.steps.every((/** @type {any} */ s) => s.same && s.pressed.a && s.pressed.b));
      }
    }
    assert.equal(last.digest, runsDigest(served));
    assert.equal(last.examples.length, m.examples.length);
    for (const [e, ex] of last.examples.entries()) {
      assert.equal(ex.label, m.examples[e].label);
      assert.ok(ex.input, `${ex.label} keeps no input`);
      assert.equal(ex.steps.length, m.examples[e].actions.length, `${ex.label}: a step more than its actions (the page's errors)`);
      for (const [i, s] of ex.steps.entries()) {
        assert.ok(s.same && !s.faults.length && !s.followedHref && s.pressed.a === s.pressed.b, `${ex.label}, step ${i + 1}: ${JSON.stringify({ drew: s.drew.parting, out: s.out.parting, timers: s.timers?.parting, faults: s.faults })}`);
      }
      assert.ok(ex.holds);
    }
    assert.ok(last.holds);
  });
}
