// The screen-capture host (js/capture.js, declared in data/kernel.json as `capture`), driven on doors that stand in for a browser's own:
//   - each of its four operations answers the shape the declaration names, and every answer holds to it;
//   - it asks the person for a source and reads their answer back: a refusal answers that the browser answered and allowed nothing, and the
//     same capture can be asked for again;
//   - a capture the person stops from the browser's own bar stops standing, and what it had is kept;
//   - stopping says how long it ran, how many bytes it came to and the digest of those bytes, and never a frame or the stream;
//   - nothing here says what a recording holds, so no answer carries a status, a chapter, a mask or a break.
// node --test live-circuit/circuit/kernel/capture.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash, webcrypto } from 'node:crypto';
import { problems } from '../contract-check.js';
import K from './data/kernel.json' with { type: 'json' };
import { drive } from './js/capture.js';

const DECLARED = K.hosts.find((/** @type {any} */ h) => h.id === 'capture');
/** Every answer is held to the host's own declared answer contract. @param {any} said */
const holds = (said) => assert.deepEqual(problems(DECLARED.answer, said), [], JSON.stringify(said));

/** A track the doors offer, which ends when the person stops sharing. @param {string} surface */
function track(surface) {
  const listeners = /** @type {any[]} */ ([]);
  return { readyState: 'live', getSettings: () => ({ displaySurface: surface }),
    addEventListener: (/** @type {string} */ name, /** @type {Function} */ f) => { if (name === 'ended') listeners.push(f); },
    stop() { this.readyState = 'ended'; }, end() { this.readyState = 'ended'; for (const f of listeners) f(); } };
}

/** Doors that stand in for a browser's: a capture it may or may not grant, and a recorder that writes the parts it is told to.
 * @param {{ grant?: string | null, refuses?: string, parts?: string[], records?: boolean }} how */
function doors(how = {}) {
  const t = track(how.grant ?? 'browser');
  const held = new Map();
  let at = 0;
  return {
    held, track: t, at: () => at, wind: (/** @type {number} */ ms) => { at += ms; },
    now: () => at, Blob, crypto: webcrypto, type: 'video/webm',
    display: how.refuses ? async () => { throw Object.assign(Error('no'), { name: how.refuses }); }
      : how.grant === null ? null : async () => ({ getTracks: () => [t] }),
    record: how.records === false ? null : (/** @type {any} */ _s, /** @type {any} */ _o) => {
      const on = /** @type {any} */ ({});
      return { addEventListener: (/** @type {string} */ n, /** @type {Function} */ f) => { on[n] = f; },
        start: () => { for (const text of how.parts ?? []) on.dataavailable?.({ data: new Blob([text]) }); },
        stop: () => on.stop?.() };
    },
  };
}

test('it asks the person for a source and reads their answer back', async () => {
  const d = doors({ grant: 'browser' });
  const unchosen = await drive(d, { do: 'ask', of: null });
  holds(unchosen);
  assert.deepEqual([unchosen.answered, unchosen.code, unchosen.capture], [false, 'CAPTURE_NOT_CHOSEN', null]);
  const said = await drive(d, { do: 'ask', of: 'workspace' });
  holds(said);
  assert.deepEqual([said.answered, said.code, said.allowed, said.stands, said.started, said.stopped], [true, null, true, true, false, false]);
  assert.match(said.capture, /^c[0-9]+$/);
});

test('a refusal captures nothing, says the browser answered, and can be asked again', async () => {
  const no = doors({ refuses: 'NotAllowedError' });
  const first = await drive(no, { do: 'ask', of: 'screen' });
  holds(first);
  assert.deepEqual([first.answered, first.code, first.allowed, first.capture], [true, 'CAPTURE_REFUSED', false, null]);
  // Nothing is held by a refusal, so asking again asks the person again.
  assert.equal(no.held.size, 0);
  const yes = doors({ grant: 'monitor' });
  yes.held = no.held;
  const again = await drive(yes, { do: 'ask', of: 'screen' });
  assert.deepEqual([again.answered, again.allowed, again.code], [true, true, null]);
});

test('a browser that will not ask at all is said so, and so is one with no capture to offer', async () => {
  holds(await drive(doors({ grant: null }), { do: 'ask', of: 'screen' }));
  assert.equal((await drive(doors({ grant: null }), { do: 'ask', of: 'screen' })).code, 'CAPTURE_NOT_OFFERED');
  assert.equal((await drive(doors({ refuses: 'NotFoundError' }), { do: 'ask', of: 'screen' })).code, 'CAPTURE_NOT_THERE');
  assert.equal((await drive(doors({ refuses: 'AbortError' }), { do: 'ask', of: 'screen' })).code, 'CAPTURE_NOT_GIVEN');
});

test('an operation naming no capture of this browser is said so, and does nothing', async () => {
  for (const q of [{ do: 'start' }, { do: 'stands' }, { do: 'stop' }]) {
    const said = await drive(doors(), { ...q, capture: 'c9' });
    holds(said);
    assert.deepEqual([said.answered, said.code, said.started, said.stopped], [false, 'CAPTURE_NOT_HERE', false, false]);
  }
});

test('it starts, says how long it has run, and refuses to start twice', async () => {
  const d = doors({ parts: ['one'] });
  const { capture } = await drive(d, { do: 'ask', of: 'workspace' });
  const started = await drive(d, { do: 'start', capture });
  holds(started);
  assert.deepEqual([started.answered, started.code, started.started, started.stands], [true, null, true, true]);
  d.wind(2500);
  const stands = await drive(d, { do: 'stands', capture });
  holds(stands);
  assert.deepEqual([stands.stands, stands.started, stands.at], [true, true, 2500]);
  const twice = await drive(d, { do: 'start', capture });
  assert.equal(twice.code, 'CAPTURE_ALREADY_STARTED');
});

test('a browser with no recorder starts nothing, and an unasked operation does nothing', async () => {
  const d = doors({ records: false });
  const { capture } = await drive(d, { do: 'ask', of: 'workspace' });
  const said = await drive(d, { do: 'start', capture });
  holds(said);
  assert.deepEqual([said.code, said.started], ['CAPTURE_NOT_OFFERED', false]);
  const other = await drive(d, { do: 'rewind', capture });
  holds(other);
  assert.equal(other.code, 'CAPTURE_NOT_ASKED');
});

test('sharing the person stops from the browser\'s own bar stops standing, and nothing starts after it', async () => {
  const d = doors({ parts: ['one'] });
  const { capture } = await drive(d, { do: 'ask', of: 'screen' });
  d.wind(4000);
  d.track.end();
  const stands = await drive(d, { do: 'stands', capture });
  holds(stands);
  // The break is read at the second sharing ended, not at the second it was asked about.
  assert.deepEqual([stands.stands, stands.at], [false, 4000]);
  d.wind(9000);
  assert.equal((await drive(d, { do: 'stands', capture })).at, 4000);
  const late = await drive(d, { do: 'start', capture });
  assert.deepEqual([late.code, late.started], ['CAPTURE_NOT_SHARING', false]);
});

test('stopping says how long it ran, how many bytes, and the digest of those bytes, and never a frame', async () => {
  const d = doors({ parts: ['one', 'two'] });
  const { capture } = await drive(d, { do: 'ask', of: 'workspace' });
  await drive(d, { do: 'start', capture });
  d.wind(66000);
  const said = await drive(d, { do: 'stop', capture });
  holds(said);
  assert.deepEqual([said.answered, said.code, said.stopped, said.stands, said.at, said.seconds], [true, null, true, false, 66000, 66]);
  assert.deepEqual([said.bytes, said.type], [6, 'video/webm']);
  // The digest is of what the browser wrote, read back from the doors; nothing here composes it.
  assert.equal(said.frames, createHash('sha256').update('onetwo').digest('hex'));
  // Nothing of the screen is in the answer: the capture itself stays with the doors.
  assert.ok(!JSON.stringify(said).includes('one'), 'no frame of the capture is in the answer');
  assert.ok(d.held.get(capture).kept instanceof Blob);
  // It no longer stands, so it cannot be started again.
  assert.equal((await drive(d, { do: 'start', capture })).code, 'CAPTURE_NOT_SHARING');
});

test('a capture that wrote nothing says so, with no digest', async () => {
  const d = doors({ parts: [] });
  const { capture } = await drive(d, { do: 'ask', of: 'workspace' });
  await drive(d, { do: 'start', capture });
  const said = await drive(d, { do: 'stop', capture });
  holds(said);
  assert.deepEqual([said.stopped, said.bytes, said.frames, said.seconds], [true, 0, null, 0]);
});

test('no answer of the host says what a recording holds', async () => {
  const d = doors({ parts: ['one'] });
  const { capture } = await drive(d, { do: 'ask', of: 'workspace' });
  await drive(d, { do: 'start', capture });
  const every = [await drive(d, { do: 'stands', capture }), await drive(d, { do: 'stop', capture })];
  for (const said of every) {
    for (const word of ['status', 'chapters', 'chapter', 'masks', 'masked', 'breaks', 'says', 'simulated', 'recording'])
      assert.ok(!Object.hasOwn(said, word), `the answer says ${word}, which is hold-recording.v1's to say`);
    assert.deepEqual(Object.keys(said).sort(), [...DECLARED.answer.required].sort());
  }
});
