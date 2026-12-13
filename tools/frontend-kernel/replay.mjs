// Exercise the console's replay controls on a retained API capture in Chromium.
// This test serves only the registered client files. It never opens a subscription.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from '../../desktop/node_modules/playwright/index.mjs';
import { CIRCUIT_FILES } from '../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT } from './compose.mjs';
import { PlaybackClock } from '../../live-circuit/circuit/retirement/playback-clock.js';
import { newRun, applyRecord } from '../../live-circuit/circuit/deck-trace.js';
import { runReplayTimeline } from '../../live-circuit/circuit/run-evidence.mjs';

// Run the reference outside the page. No original module should reach the client.
function reference(deck, records) {
  const runs = [];
  for (const record of records) {
    if (record.kind === 'run-start') runs.push(newRun(record));
    else if (runs.length) applyRecord(runs.at(-1), record);
  }
  const run = runs.findLast(r => r.ended && r.graph?.graphId === 'graph:' + deck.capabilityId);
  const timeline = runReplayTimeline(deck, run);
  let receipts = 0, time = 0, fire;
  const clock = new PlaybackClock(timeline, frame => { receipts += frame.records.length; }, () => {}, {
    now: () => time, set: fn => { fire = fn; return 1; }, clear: () => { fire = undefined; },
  });
  const steps = [];
  function sample(name) {
    const { position, rate, paused, done, index, gap } = clock;
    steps.push({ name, position, rate, paused, done, index, gap, receipts });
  }
  const reset = () => { receipts = 0; };
  clock.rate = 4;
  clock.resume();
  clock.pause();
  sample('pause');
  clock.next();
  sample('step');
  clock.seek(timeline.duration / 2, reset);
  sample('half');
  clock.seek(0, reset);
  sample('back');
  clock.speed(2);
  sample('speed');
  clock.resume();
  sample('resume');
  time += 750;
  fire();
  clock.pause();
  sample('tick');
  clock.seek(timeline.duration, reset);
  sample('end');
  return steps;
}
const loaded = new Set();
const server = http.createServer((req, res) => {
  const key = new URL(req.url, 'http://localhost').pathname;
  if (key === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><main></main>');
  const asset = CIRCUIT_FILES.get(key);
  if (!asset) return res.writeHead(404).end();
  loaded.add(key);
  res.writeHead(200, { 'content-type': asset[1] });
  if (asset[2]) return res.end(asset[2]);
  fs.createReadStream(path.join(CIRCUIT, asset[0])).pipe(res);
});
const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
try {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  for (const name of ['replay-timing-fidelity', 'ui-landing-acceptance']) await check(name);
} finally {
  await browser.close();
  server.close();
}

async function check(name) {
  loaded.clear();
  const errors = [];
  const read = file => fs.readFileSync(new URL('../../docs/' + name + '/' + file, import.meta.url), 'utf8');
  const deck = JSON.parse(read('scene.json'));
  const records = read('capture.sse').split(/\r?\n/).filter(l => l.startsWith('data: ')).map(l => JSON.parse(l.slice(6)));
  const page = await browser.newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'));
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  const finish = await page.evaluateHandle(async ({ deck, records }) => {
    const { mountPane, consoleSlots } = await import('/circuit/explorer-shell.js');
    const { createCircuitRuntime } = await import('/circuit/circuit-runtime.js');
    const { newRun, applyRecord } = await import('/circuit/deck-trace.js');
    mountPane(document.querySelector('main'), 'section', consoleSlots());
    const runtime = createCircuitRuntime({ selection: () => ({ capabilityId: deck.capabilityId }) });
    const runs = [];
    for (const record of records) {
      if (record.kind === 'run-start') runs.push(newRun(record));
      else if (runs.length) applyRecord(runs.at(-1), record);
    }
    const run = runs.findLast(r => r.ended && r.graph?.graphId === 'graph:' + deck.capabilityId);
    if (!run) throw Error('Missing retained run');
    Object.assign(runtime.state, { deck, apiRun: run, apiOwned: true });
    const steps = [];
    const sample = name => {
      const playback = runtime.testimony().playback;
      if (!playback) throw Error(runtime.state.replayError ?? name);
      const { clock, timeline, run } = playback;
      const expected = timeline.frames.slice(0, clock.index).flatMap(frame => frame.records);
      const seen = run.events.map(e => e.record);
      if (JSON.stringify(seen) !== JSON.stringify(expected)) throw Error(name + ' receipt prefix ' + seen.length + '/' + expected.length);
      const { position, rate, paused, done, index, gap } = clock;
      const displayed = document.getElementById('cm-map').dataset;
      if (Number(displayed.replayPosition) !== position || Number(displayed.replayRate) !== rate) throw Error(name + ' stale drawing');
      steps.push({ name, position, rate, paused, done, index, gap, receipts: seen.length });
    };
    runtime.speed(4);
    runtime.replayLatest();
    runtime.togglePause();
    sample('pause');
    runtime.step();
    sample('step');
    runtime.seekFraction(0.5);
    sample('half');
    runtime.seek(0);
    sample('back');
    runtime.speed(2);
    sample('speed');
    runtime.togglePause();
    sample('resume');
    return () => {
      const position = runtime.testimony().playback.clock.position;
      if (position !== 1500) throw Error('The browser timer did not deliver its tick: ' + position);
      runtime.togglePause();
      sample('tick');
      runtime.seekFraction(1);
      sample('end');
      runtime.live();
      if (runtime.testimony().playback) throw Error('Replay did not stop');
      return steps;
    };
  }, { deck, records });
  await page.clock.fastForward(750);
  const steps = await finish.evaluate(done => done());
  await page.close();
  assert.deepEqual(errors, []);
  assert.deepEqual(steps, reference(deck, records));
  assert.ok(![...loaded].some(s => s.includes('/kernel/sources/') || s.startsWith('/circuit/retirement/')), 'the console requested the original clock');
  assert.ok(loaded.has('/circuit/kernel/js/stand-in.js'));
  assert.ok(loaded.has('/circuit/playback-clock.js') && loaded.has('/circuit/playback-clock.sej.json'));
  const sources = JSON.parse(fs.readFileSync(path.join(CIRCUIT, 'playback-clock.sej.json'))).written.sources;
  assert.equal(sources.length, 10);
  const { index, receipts, done } = steps.at(-1);
  assert.ok(done);
  console.log(`${name}: ${steps.length} actions matched the original, ${index} frames, ${receipts} receipts, ${sources.length} verified SEJ sources`);
}
