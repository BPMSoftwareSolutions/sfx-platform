// The caller's contract, including everything observed before the next microtask.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PlaybackClock as Original } from '../retirement/playback-clock.js';
import { sha256 } from '../sej/js/declaration.js';
import { bootDocument, bootModule } from './js/boot.js';

const read = url => readFile(url, 'utf8');
const json = async name => JSON.parse(await read(new URL(name, import.meta.url)));
const module = await json('modules/playback-clock.json');
const parity = await json('parity/playback-clock.json');
const address = new URL('../playback-clock.sej.json', import.meta.url);
const digest = sha256((await read(address)).replace(/\r\n/g, '\n'));
const { PlaybackClock: Clock } = await bootDocument(address.href, digest, read);
const examples = parity.revisions.at(-1).examples;
const timeline = examples[0].input.timeline;

function drive(Type, input, interval) {
  const events = [], timers = [];
  let times = [];
  const clock = new Type(input, frame => events.push(['apply', frame]), () => events.push(['changed']), {
    now: () => times.shift(),
    set(fn, after) { timers.push({ fn, after, cleared: false }); return timers.length; },
    clear(id) { if (timers[id - 1]) timers[id - 1].cleared = true; },
    frameMilliseconds: interval,
  });
  return {
    clock, events,
    run(action) {
      times = [...(action.now ?? [])];
      try {
        if (action.get) events.push([action.get, clock[action.get]]);
        else if (action.do === 'fire') {
          const timer = timers.at(-1);
          if (timer && !timer.cleared) { timer.cleared = true; timer.fn(); }
        } else if (action.method !== 'new') {
          clock[action.method](...(action.args ?? []).map(v => v === '@reset' ? () => events.push(['reset']) : v));
        }
      } catch (e) { events.push(['error', e.message]); }
      const fields = Object.fromEntries(Object.entries(clock).filter(([, v]) => typeof v !== 'function'));
      return { fields, events, timers: timers.map(({ after, cleared }) => ({ after, cleared })), times };
    },
  };
}

for (const [i, example] of module.examples.entries()) {
  test('standIn: ' + example.label, () => {
    const pair = [Original, Clock].map(Type => drive(Type, examples[i].input.timeline, example.actions[0].with.frameMilliseconds));
    for (const [n, action] of example.actions.entries()) {
      const [a, b] = pair.map(side => side.run(action));
      assert.deepEqual(b, a, 'action ' + (n + 1) + ': ' + JSON.stringify(action));
    }
  });
}

test('the console restores rate silently, resets before applying frames, and sees the new position immediately', () => {
  const pair = [Original, Clock].map(Type => drive(Type, timeline));
  for (const { clock, events } of pair) {
    clock.rate = 4;
    assert.deepEqual(events, []);
    clock.next();
    assert.equal(clock.position, timeline.frames[0].at);
    assert.equal(clock.gap, (timeline.frames[1].at - clock.position) / 4);
    const other = drive(Clock, timeline).clock;
    assert.equal(other.rate, 1);
    other.rate = clock.rate;
    assert.equal(other.rate, 4);
    assert.equal(other.index, 0);
    const start = events.length;
    clock.seek(timeline.frames[1].at, () => events.push(['reset']));
    assert.deepEqual(events.slice(start).map(e => e[0]), ['reset', 'apply', 'apply', 'changed']);
    assert.equal(clock.index, 2);
    assert.equal(clock.paused, true);
    for (const rate of [0, -1, Infinity, NaN]) assert.throws(() => clock.speed(rate), /^Error: Invalid replay rate$/);
    for (const position of [NaN, Infinity, 'end']) assert.throws(() => clock.seek(position, assert.fail), /^Error: Invalid replay position$/);
    assert.equal(clock.rate, 4);
    assert.equal(clock.position, timeline.frames[1].at);
  }
  assert.deepEqual(pair[1].events, pair[0].events);
});

test('a document change after resolving the import fails before the kernel boots', async () => {
  await assert.rejects(bootDocument(address.href, digest, async () => 'changed'), /changed SEJ/);
});

test('boot rejects a changed host, kernel, profile, source or parity before constructing a machine', async () => {
  for (const file of ['js/hosts.js', 'js/kernel.js', 'sej/data/kernels.json', 'sources/playback-clock-load.json', 'parity/playback-clock.json']) {
    await assert.rejects(bootModule(module.id, async url => {
      const text = await read(url);
      if (!url.pathname.endsWith(file)) return text;
      if (file.endsWith('.js')) return text + ' ';
      const doc = JSON.parse(text);
      if (doc.profiles) doc.profiles.timer.entry = 'other';
      else if (doc.revisions) doc.revisions.at(-1).holds = false;
      else doc.steps = [];
      return JSON.stringify(doc);
    }), Error, file);
  }
});

test('synchronous ports reject pending hosts and queued calls recover after a failed turn', async () => {
  const { createKernel } = await import('./js/kernel.js');
  const written = await json('written/playback-clock.json');
  const sources = Object.fromEntries(await Promise.all(written.sources.map(async id => [id, await json('sources/' + id + '.json')])));
  const { profiles } = await json('../sej/data/kernels.json');
  const timer = req => req.set ? { id: 1 } : { cleared: req.clear };
  const k = createKernel({ app: written.app, sources, profiles, hosts: {
    timer, clock: async () => ({ now: 1 }),
  } });
  k.raiseSync('load', { timeline });
  const saved = structuredClone(k.state());
  assert.throws(() => k.raiseSync('resume'), /Asynchronous provider/);
  assert.deepEqual(k.state(), saved);
  assert.ok(k.idle());
  const off = k.on('changed', () => { throw new Error('listener failed'); });
  const failed = k.raise('resume');
  const following = k.raise('cancel');
  await assert.rejects(failed, /listener failed/);
  off();
  assert.equal((await following).port, 'cancel');
  assert.equal(k.state()[written.original.state].timer, null);
  assert.ok(k.idle());
});
