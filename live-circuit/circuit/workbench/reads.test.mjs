// The pace of Maintenance's reads (js/reads.js paced): the API host answers on two kernels, so a page asks a few at a
// time, the earliest first, and a read the person waits on (a circuit they open) goes before every read still queued.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paced } from './js/reads.js';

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
