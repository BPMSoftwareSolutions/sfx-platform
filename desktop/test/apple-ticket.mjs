import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appleTicket } from '../scripts/apple-ticket.mjs';

const lost = { status: 68, stderr: 'NSURLErrorDomain Code=-1005 "The network connection was lost."' };
test('retries only ticket retrieval after a demonstrated transport failure', async () => {
  const calls = [], waits = [], results = [lost, lost, { status: 0 }];
  await appleTicket('staple', 'SideFX.app', { run: (...args) => { calls.push(args); return results.shift(); }, wait: ms => waits.push(ms), log() {} });
  assert.equal(calls.length, 3); assert.deepEqual(waits, [2000, 5000]);
  assert(calls.every(([command, args]) => command === 'xcrun' && JSON.stringify(args) === JSON.stringify(['stapler', 'staple', 'SideFX.app'])));
});
test('persistent transport failure stays failed after bounded attempts', async () => {
  let calls = 0;
  await assert.rejects(appleTicket('validate', 'SideFX.dmg', { run: () => { calls++; return lost; }, wait() {}, log() {} }), /APPLE_TICKET_VALIDATE_FAILED/);
  assert.equal(calls, 3);
});
test('invalid or missing tickets and unknown failures never retry', async () => {
  for (const result of [{ status: 65, stderr: 'invalid signature' }, { status: 68, stderr: 'ticket missing' }, { status: null, error: new Error('spawn failed') }]) {
    let calls = 0;
    await assert.rejects(appleTicket('validate', 'SideFX.app', { run: () => { calls++; return result; }, wait() { assert.fail('unexpected retry'); }, log() {} }));
    assert.equal(calls, 1);
  }
});
