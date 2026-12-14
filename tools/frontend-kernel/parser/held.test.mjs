// The reader's program held by the step that runs it: what every run carries of it stays small, and only the admitted text ever runs.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';
import { guardOf } from './held.mjs';
import { linkedReader } from '../writing/linked.mjs';

const sha = (/** @type {string} */ t) => `sha256:${createHash('sha256').update(t).digest('hex')}`;
const admits = (/** @type {string} */ digest, /** @type {any} */ program) => new Script(guardOf(digest)).runInNewContext({ program }, { timeout: 10000, contextCodeGeneration: { strings: false, wasm: false } });

test('the guard hands on the text its digest names, whatever its length or characters, and nothing else', () => {
  for (const text of ['', 'a', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(63), 'x'.repeat(64), 'x'.repeat(119), 'é…🙂 and the rest', 'line\n'.repeat(40000)]) {
    assert.equal(admits(sha(text), text), text, `${text.length} characters`);
    assert.match(admits(sha(text), `${text} `), /PROGRAM_NOT_ADMITTED/);
  }
  assert.match(admits(sha('undefined '), undefined), /PROGRAM_NOT_ADMITTED/);
});

test('a guard given the programs a release moves between hands on either, and nothing else', () => {
  const going = 'the program the active generation serves', coming = 'the program the release publishes';
  const both = [sha(going), sha(coming)], admits2 = (/** @type {any} */ program) => new Script(guardOf(both)).runInNewContext({ program }, { timeout: 10000, contextCodeGeneration: { strings: false, wasm: false } });
  assert.equal(admits2(going), going);
  assert.equal(admits2(coming), coming);
  assert.match(admits2(`${coming} `), /PROGRAM_NOT_ADMITTED/);
  assert.match(admits2(undefined), /PROGRAM_NOT_ADMITTED/);
});

test('a release\'s provider admits the program it publishes and the one the active generation serves, so a rollback still reads', async () => {
  const served = sha('the program the active generation serves');
  const p = await linkedReader({ admit: [served] }), text = JSON.stringify(p.entry);
  assert.ok(text.includes(p.bundleDigest) && text.includes(served));
  assert.equal(JSON.stringify(p.dependency).includes(served), true);
  assert.equal(p.step.program, (await linkedReader()).step.program, 'what is admitted changes nothing the command holds');
});

test('what every run carries of the reader is its guard and its digest, and the command\'s step holds the program', async () => {
  const p = await linkedReader();
  // The limit chain.mjs (sfx-api tools/source_reading) holds an entry to before it is declared.
  assert.ok(JSON.stringify(p.entry).length < 32 * 1024, `${JSON.stringify(p.entry).length} characters`);
  assert.ok(JSON.stringify(p.dependency).length < 32 * 1024);
  assert.equal(sha(p.step.program), p.bundleDigest);
  assert.ok(JSON.stringify(p.entry).includes(p.bundleDigest));
  assert.ok(!JSON.stringify(p.entry).includes(p.step.program.slice(1000, 1400)));
});
