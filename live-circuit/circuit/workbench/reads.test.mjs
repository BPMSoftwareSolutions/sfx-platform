// The pace of Maintenance's reads (js/reads.js paced): the API host answers on two kernels, so a page asks a few at a
// time, the earliest first, and a read the person waits on (a circuit they open) goes before every read still queued.
// And the run In the estate stands on with no run=<id>: the newest retained run of a capability the estate's catalogue lists, never a host
// capability's run, whose events name no execution of the estate (docs/maintenance/evidence/2026-12-07/newest-run, as staging answered).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { paced, newestEstateRun, catalogueRead } from './js/reads.js';

const EVIDENCE = new URL('../../../docs/maintenance/evidence/2026-12-07/newest-run/', import.meta.url);
const list = JSON.parse(await readFile(new URL('retained-runs.json', EVIDENCE), 'utf8'));
const circuits = JSON.parse(gunzipSync(await readFile(new URL('circuits.json.gz', EVIDENCE))).toString('utf8'));
/** The reads as staging answered them; anything else is not read. @param {string} path */
const kept = async (path) => {
  if (path === '/workspace/circuits') return circuits;
  if (/^\/workspace\/retained-runs\?/.test(path) && !new URLSearchParams(path.split('?')[1]).has('capabilityId')) return list;
  throw Object.assign(new Error(`${path} is not kept`), { status: 404 });
};

/** A read that answers only when told to, recording the order its paths were started in. */
function held() {
  const started = [], answer = new Map();
  const read = (path) => new Promise((ok) => { started.push(path); answer.set(path, ok); });
  return { started, read, answer: (path) => answer.get(path)(path) };
}
const settle = () => new Promise((r) => setImmediate(r));

test('reads go a few at a time, the earliest asked first', async () => {
  const h = held(), read = paced(h.read, 2);
  const got = ['a', 'b', 'c', 'd'].map((p) => read(p));
  await settle();
  assert.deepEqual(h.started, ['a', 'b']);
  h.answer('a');
  assert.equal(await got[0], 'a');
  await settle();
  assert.deepEqual(h.started, ['a', 'b', 'c']);
});

test('a read the person waits on goes before every read still queued', async () => {
  const h = held(), read = paced(h.read, 2);
  for (const p of ['a', 'b', 'c', 'd']) read(p);
  const opened = read.first('open');
  await settle();
  assert.deepEqual(h.started, ['a', 'b']);
  h.answer('a');
  await settle();
  assert.deepEqual(h.started, ['a', 'b', 'open']);
  h.answer('open');
  assert.equal(await opened, 'open');
  await settle();
  assert.deepEqual(h.started, ['a', 'b', 'open', 'c']);
});

test('In the estate stands on the newest retained run of a capability the estate lists, past a host capability’s newer run', async () => {
  const listed = (await catalogueRead(kept)).map((c) => c.capabilityId ?? c.id);
  const rows = list.runs;
  assert(!listed.includes(rows[0].capabilityId), `the newest run, ${rows[0].capabilityId}'s, is listed: the evidence no longer shows the case`);
  const want = rows.find((/** @type {any} */ r) => listed.includes(r.capabilityId)).runId;
  assert.equal(await newestEstateRun(kept, listed), want);
  assert.equal(await newestEstateRun(kept, Promise.resolve(listed)), want);
});

test('with no catalogue read, it stands on the newest retained run', async () => {
  assert.equal(await newestEstateRun(kept, null), list.runs[0].runId);
});
