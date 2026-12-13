// The converted files' fixtures (kernel/fixtures/<module>.json), each run through a kernel two ways (the frontend kernel plan's Tests, 5):
//   - fresh: written on the last revision, by the digest of the sources the kernel serves;
//   - through node-page by its own fixtureRun, only the hosts' answers mocked, each call resolved by its profile with its request and
//     answer held to the host's contracts;
//   - by the shared engine's fixtureRunOf on node-page, its kernels sej/data/kernels.json, each call resolved by node-page's profile;
//   - both reach the outcome the fixture declares with nothing caught (a refusal is never a pass), and every outcome of every source is
//     reached by one.
// A fixture's given that names an example's input ({ $example, at }) is that example's input as parity ran it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { sha256 } from '../sej/js/declaration.js';
import { fixtureRunOf } from '../sej/js/from-sej.js';
import { fixtureRun } from './js/kernel.js';
import { modules, moduleOf, runsDigest, text } from '../../../tools/frontend-kernel/compose.mjs';

const json = async (/** @type {string} */ p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const K = await json('./data/kernel.json');
const KS = await json('../sej/data/kernels.json');
const hostsDigest = sha256(text(new URL('./js/hosts.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')));
const contracts = Object.fromEntries(K.hosts.map((/** @type {any} */ h) => [h.id, { request: h.request, answer: h.answer }]));
/** The value at a dotted path. @param {any} v @param {string} p */
const at = (v, p) => p.split('.').reduce((x, k) => (x && typeof x === 'object' ? x[k] : undefined), v);
/** Every call step of a run, a scenario's own among them. @param {any} r @returns {any[]} */
const callsOf = (r) => (r.steps ?? []).flatMap((/** @type {any} */ s) => (s.kind === 'call' && !s.skipped ? [s] : s.run ? callsOf(s.run) : []));

for (const id of modules()) {
  const load = async () => {
    const m = moduleOf(id), F = await json(`./fixtures/${id}.json`), P = await json(`./parity/${id}.json`);
    const sources = Object.fromEntries(await Promise.all(m.sources.map(async (/** @type {string} */ s) => [s, await json(`./sources/${s}.json`)])));
    const inputs = P.revisions.find((/** @type {any} */ r) => r.digest === F.revision.digest).examples.map((/** @type {any} */ x) => x.input);
    /** @param {any} f */
    const givenOf = (f) => Object.fromEntries(Object.entries(f.given).map(([k, v]) => { const x = /** @type {any} */ (v); return [k, x && x.$example !== undefined ? (x.at === 'timeline' ? inputs[x.$example].timeline : at(inputs[x.$example], x.at)) : v]; }));
    return { m, F, sources, givenOf };
  };

  test(`${id}: its fixtures are fresh, written on the sources the kernel serves`, async () => {
    const { F, sources } = await load();
    assert.equal(F.revision.digest, runsDigest(sources), 'the fixtures ran on other sources: write them again (tools/frontend-kernel/fixtures.mjs)');
  });

  test(`${id}: every fixture holds through node-page, each call resolved by its profile and held to its contracts`, async () => {
    const { F, sources, givenOf } = await load();
    for (const f of F.fixtures) {
      const run = await fixtureRun(sources[f.source], { ...f, given: givenOf(f) }, { contractsOf: (p) => contracts[p] ?? { request: null, answer: null }, resolutionOf: (p) => { const x = KS.profiles[p]; return x ? { kernel: x.kernel, profile: x.profile, entry: x.entry, digest: x.digest } : null; }, world: sources });
      assert.ok(run.holds, `${f.source} on "${f.label}" ended at ${run.outcome ?? JSON.stringify(run.caught)}, not ${f.expect.outcome}`);
      for (const s of callsOf(run)) {
        assert.deepEqual(s.resolution, { kernel: K.kernel.id, profile: `${K.kernel.id}/${s.provider}`, entry: `kernel/js/hosts.js#${s.provider}`, digest: hostsDigest }, `${f.label}: ${s.name}`);
        for (const c of s.calls) { assert.deepEqual(c.holds, [], `${f.label}: ${s.name}'s request`); assert.ok(c.mocked, `${f.label}: ${s.name} was not answered by the fixture`); assert.deepEqual(c.answerHolds, [], `${f.label}: ${s.name}'s answer`); }
      }
    }
  });

  test(`${id}: every fixture holds by the shared engine's fixtureRunOf on node-page`, async () => {
    const { F, sources, givenOf } = await load();
    for (const f of F.fixtures) {
      const run = fixtureRunOf(sources[f.source], { ...f, given: givenOf(f) }, { world: sources, kernels: KS, kernel: K.kernel.id });
      assert.ok(run.holds, `${f.source} on "${f.label}" ended at ${run.outcome ?? JSON.stringify(run.caught)}, not ${f.expect.outcome}`);
      assert.equal(run.kernel, K.kernel.id);
      for (const s of callsOf(run)) assert.deepEqual(s.resolution, { kernel: K.kernel.id, profile: `${K.kernel.id}/${s.provider}`, entry: `kernel/js/hosts.js#${s.provider}`, digest: hostsDigest }, `${f.label}: ${s.name}`);
    }
  });

  test(`${id}: every outcome of every source is reached by a fixture`, async () => {
    const { F, sources } = await load();
    const reached = new Set(F.fixtures.map((/** @type {any} */ f) => `${f.source}#${f.expect.outcome}`));
    const outcomes = Object.values(sources).flatMap((/** @type {any} */ s) => s.outcomes.map((/** @type {any} */ o) => `${s.id}#${o.id}`));
    assert.deepEqual(outcomes.filter((o) => !reached.has(o)), []);
  });
}
