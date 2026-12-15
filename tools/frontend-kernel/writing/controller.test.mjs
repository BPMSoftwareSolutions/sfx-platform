// Read the actual controller and linked files. Run the original and draft
// separately in isolated pages, with only retained data at the network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { test } from 'node:test';
import { chromium } from '../../../desktop/node_modules/playwright/index.mjs';
import { CIRCUIT_FILES } from '../../../live-circuit/circuit/web-assets.mjs';
import { CIRCUIT, mine } from '../compose.mjs';
import { sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';
import { fixtureRun } from '../../../live-circuit/circuit/kernel/js/kernel.js';
import { fixtureRunOf } from '../../../live-circuit/circuit/sej/js/from-sej.js';
import { closureOf, convertedOf } from '../../../live-circuit/circuit/agent/js/converted.js';
import { convertModule } from '../../../live-circuit/circuit/agent/js/convert-module.js';
import { sejProblems } from '../validate-sej.mjs';
import { inventory } from './modules.mjs';
import { linkedReader, attachmentOf } from './linked.mjs';

const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const root = 'circuit-runtime.js', moduleId = 'circuit/' + root;
const listing = new Map([...inventory({ includeRetired: true })].map(([id, file]) =>
  [path.relative(CIRCUIT, file).split(path.sep).join('/').replace(/^retirement\//, ''), id]));
const held = await closureOf(root, async name => {
  const file = [name, 'retirement/' + name].map(p => path.join(CIRCUIT, p)).find(p => fs.existsSync(p));
  return file ? read(file) : null;
});
const [file,...links] = [...held].map(([path, source]) => attachmentOf({ name: listing.get(path) ?? 'client/' + path, path, source }));
const reader = await linkedReader({ revision: 30 });
// Historical qualification runs against the writer this fixture pins.
const pinned = Object.assign((...args)=>sejProblems(...args),{conversion:{revision:reader.declared.authority.revision}});
const registry = reader.declared.mapping.writes.rules.find(r => r.id === 'module-bindings').revisions.at(-1).sej.$module.controller;
const frontend = { includeSource: false, model: { names: {}, types: {}, failures: [] } };
const answer = reader.read({ file, links, frontend }), { written } = answer;
const doc = convertedOf({ answer, code: held.get(root), path: root, run: null });

test('the page factory, methods and callbacks are written by rule and validate as SEJ sources', () => {
  assert.equal(answer.status, 'WRITTEN');
  assert.equal(doc.file, moduleId);
  assert.equal(doc.whole, 1);
  assert.deepEqual(written.holes, []);
  assert.deepEqual(doc.unresolved, []);
  assert.deepEqual(new Set(written.controller.bindings.map(link => link.path)), new Set(Object.keys(registry.imports)));
  for (const source of Object.values(written.sources)) {
    assert.deepEqual(sejProblems(source, 'source'), [], source.id);
    assert.ok(source.steps.every(st => written.trace[source.id].some(form => form.at === st.name && form.by === 'rule')));
  }
});
test('the Coding agent keeps the factory and reviews only open slots in one bounded request', async () => {
  const calls = [];
  const result = await convertModule({ file, links, code: held.get(root), current: () => true,
    contract: pinned, schema: sha256(read('.sej.schema.json')),
    invoke: async ({ input }, step) => {
      calls.push(step);
      if (step !== 'types') return { runId: step, output: reader.read(input) };
      const lines = Object.values(input.state);
      assert.equal(lines.length, new Set(lines).size);
      assert.ok(lines.join('').length <= 16000 && lines.every(s => !s.includes('function createCircuitRuntime')));
      assert.ok(Object.keys(input.questions).length <= 24);
      return { runId: step, output: { contractId: 'system-one-answers.v1', status: 'ANSWERED', httpStatus: 200,
        context: input.context, answers: Object.fromEntries(Object.keys(input.questions).map(k => [k, { type: 'choice', choice: 'object' }])) } };
    } });
  assert.deepEqual(calls, ['rules', 'types', 'checked']);
  assert.equal(result.review.reason, 'applied');
  assert.equal(result.review.asked, 24);
  assert.ok(result.review.total > result.review.asked);
  assert.equal(result.whole, 1);
  assert.equal(result.order.length, Object.keys(written.controller.entries).length);
  assert.equal(result.holes.length, 0);
  assert.deepEqual(result.bindings, written.controller.bindings);
});
test('a changed binding, source range, port or rule credit is refused before a review', async () => {
  const first = written.original.call;
  for (const change of [
    w => { w.controller.bindings[0].digest = file.digest; },
    w => { w.controller.entries[first].end = 100000; },
    w => { delete w.app.ports[first].given; },
    w => { delete w.trace[w.app.ports[first].source][0].rule; }
  ]) {
    const copy = structuredClone(answer);
    change(copy.written);
    const calls = [];
    await assert.rejects(convertModule({ file, links, code: held.get(root), current: () => true,
      contract: pinned, schema: sha256(read('.sej.schema.json')), invoke: async (_, step) => {
        calls.push(step);
        return { runId: step, output: copy };
      } }), /INVALID_SEJ_SOURCE/);
    assert.deepEqual(calls, ['rules']);
  }
});
test('missing bindings, unregistered calls and unknown syntax cannot use controller ports', () => {
  assert.ok(!reader.read({ file, links: links.filter(x => x.path !== 'dom.js'), frontend }).written.controller);
  for (const change of [s => s.replace('shell.selection()', 'shell.other()'),
    s => s.replace('return true;', 'debugger; return true;'), s => s.replace('./dom.js', './other.js')]) {
    const changed = attachmentOf({ name: moduleId, path: root, source: change(held.get(root)) });
    assert.notEqual(changed.digest, file.digest);
    const result = reader.read({ file: changed, links, frontend }).written;
    assert.ok(!result.controller && result.holes.length > 0);
  }
});

const kernel = JSON.parse(read(path.join(CIRCUIT, 'kernel/data/kernel.json')));
const code = read(path.join(CIRCUIT, 'kernel/js/controller.js')), digest = sha256(code);
const providers = new Set(Object.values(written.sources).flatMap(s => s.steps.map(st => st.provider).filter(Boolean)));
const profiles = {}, contracts = {};
for (const host of kernel.hosts.filter(h => providers.has(h.id))) {
  profiles[host.id] = { kernel: kernel.kernel.id, profile: kernel.kernel.id + '/' + host.id,
    entry: 'kernel/js/controller.js#' + host.id, digest };
  contracts[host.id] = { request: host.id === 'embody' ? registry.pageRequest : host.request, answer: host.answer };
}
const examples = mine('parity/navigation.json').revisions.find(r => r.digest === mine('written/navigation.json').revision.digest).examples;

function serve(req, res) {
  const key = new URL(req.url, 'http://localhost').pathname;
  if (key === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><main></main>');
  if (key === '/circuit/kernel/js/controller.js') return res.writeHead(200, { 'content-type': 'text/javascript' }).end(code);
  if (key === '/circuit/observe-panel.js') return res.writeHead(200, { 'content-type': 'text/javascript' }).end(`
    export * from './recorded-panel.js';
    import { createObservePanel as mount } from './recorded-panel.js';
    export function createObservePanel(hooks) { window.observer = hooks; return mount(hooks); }
  `);
  if (key === '/circuit/run-context.js') return res.writeHead(200, { 'content-type': 'text/javascript' }).end(`
    export * from './recorded-context.js';
    import { createRunContext as mount } from './recorded-context.js';
    export function createRunContext(hooks) { window.contextHooks = hooks; return mount(hooks); }
  `);
  const asset = CIRCUIT_FILES.get(key.replace('/recorded-panel.', '/observe-panel.').replace('/recorded-context.', '/run-context.'));
  if (!asset) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': asset[1] });
  if (asset[2]) return res.end(asset[2]);
  fs.createReadStream(path.join(CIRCUIT, asset[0])).pipe(res);
}

async function check(page, url, input, draft) {
  const errors = [], requested = new Set();
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => requested.add(new URL(req.url()).pathname));
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'));
  await page.route('**/workspace/**', route => {
    const id = new URL(route.request().url()).searchParams.get('detailId');
    const provider = input.deck.navigation.items.find(x => x.id === id && x.kind === 'provider');
    if (provider) return route.fulfill({ json: { detail: provider } });
    const example = examples.find(e => e.input.detail.id === id);
    return example ? route.fulfill({ json: { detail: example.input.detail } }) : route.abort();
  });
  await page.goto(url);
  const finish = await page.evaluateHandle(async ({ input: { deck, records }, draft, examples }) => {
    const { mountPane, consoleSlots } = await import('/circuit/explorer-shell.js');
    const { newRun, applyRecord } = await import('/circuit/deck-trace.js');
    const reached = new Set(), fixtures = new Map();
    async function converted() {
      const { sha256 } = await import('/circuit/sej/js/declaration.js');
      const path = '/circuit/kernel/js/controller.js';
      if (sha256(await (await fetch(path)).text()) !== draft.digest) throw Error('Changed binding');
      const { controllerFactory } = await import(path);
      const modules = new Map();
      for (const file of Object.keys(draft.registry.imports)) modules.set(file, await import('/circuit/' + file));
      return controllerFactory(draft.written, { ...draft, window, modules, observe: (port, run, given) => {
        if (run.caught || !run.outcome) throw Error(port);
        reached.add(port);
        const source = draft.written.app.ports[port].source, label = source + '#' + run.outcome;
        if (fixtures.has(label)) return;
        const answers = Object.fromEntries(run.steps.filter(s => s.calls?.length).map(s => [s.name, s.calls[0].answer]));
        fixtures.set(label, { label, source, given, answers, expect: { outcome: run.outcome, result: run.result } });
      } });
    }
    const create = draft ? await converted() : (await import('/circuit/circuit-runtime.js')).createCircuitRuntime;
    mountPane(document.querySelector('main'), 'section', consoleSlots());
    const streams = [], actions = [];
    window.EventSource = class {
      constructor(url) { this.path = new URL(url, location.href).pathname; streams.push(this); }
      close() { this.closed = true; }
    };
    let selected = deck, prepare, cancelled;
    const runtime = create({ selection: () => selected, location: push => actions.push(['location', push]),
      runsChanged: () => actions.push('changed'), authenticationRequired: () => actions.push('auth'),
      openRun: row => actions.push(['open', row.runId]), loadRoot: async () => {
        if (cancelled) throw cancelled;
        actions.push('root');
      },
      component: id => actions.push(['component', id]), scenario: id => actions.push(['scenario', id]),
      prepareReplay: () => prepare?.() });
    const runs = [];
    for (const record of records) {
      if (record.kind === 'run-start') runs.push(newRun(record));
      else if (runs.length) applyRecord(runs.at(-1), record);
    }
    const run = runs.findLast(r => r.ended && r.graph?.graphId === 'graph:' + deck.capabilityId);
    if (!run) throw Error('Missing retained run');
    Object.assign(runtime.state, { deck, apiRun: run, apiOwned: true });
    const steps = [], sample = name => {
      const playback = runtime.testimony().playback;
      if (!playback) throw Error(runtime.state.replayError ?? name);
      const { clock, timeline, run } = playback;
      const expected = timeline.frames.slice(0, clock.index).flatMap(frame => frame.records);
      const seen = run.events.map(e => e.record);
      if (JSON.stringify(seen) !== JSON.stringify(expected)) throw Error('Receipt prefix ' + name);
      steps.push({ name, rate: clock.rate, position: clock.position, paused: clock.paused, index: clock.index,
        done: clock.done, seen: seen.length, data: { ...document.getElementById('cm-map').dataset } });
    };
    runtime.speed(4);
    runtime.replayLatest();
    runtime.togglePause(); sample('pause');
    runtime.step(); sample('step');
    runtime.seekFraction(0.5); sample('half');
    runtime.seek(0); sample('back');
    runtime.speed(2); sample('rate');
    runtime.togglePause(); sample('resume');
    return async () => {
      runtime.togglePause(); sample('tick');
      runtime.seekFraction(1); sample('end');
      runtime.live();
      if (runtime.testimony().playback) throw Error('Replay did not stop');
      const inspectors = deck.nodes.map(node => {
        if (!runtime.focus(node.id)) throw Error(node.id);
        return document.querySelector('#inspector')?.innerHTML;
      });
      const first = deck.nodes[0].id;
      window.contextHooks.select(first);
      document.querySelector('#inspector details').open = true;
      runtime.focus(first);
      if (!document.querySelector('#inspector details').open) throw Error('Inspector lost disclosure');
      if (runtime.hasComponent(null)) throw Error('Unknown component');
      const details = [];
      const provider = deck.navigation.items.find(x => x.kind === 'provider');
      await runtime.openDetail(provider.id);
      const refusal = document.querySelector('[data-refusal]')?.dataset.refusal;
      if (!refusal) throw Error('Missing provider refusal');
      const scenario = deck.navigation.links.find(l => l.targetKind === 'scenario' && deck.nodes.some(n => n.id === l.sourceId));
      if (scenario) {
        runtime.focus(scenario.sourceId);
        const target = [...document.querySelectorAll('#inspector a')].find(a => a.textContent === scenario.label);
        target?.click();
      }
      for (const { input } of examples) {
        runtime.state.deck = { ...deck, navigation: input.deck.navigation };
        await runtime.openDetail(input.detail.id, false);
        details.push(document.getElementById('declaration-detail').innerHTML);
      }
      const pending = runtime.openDetail(examples.at(-1).input.detail.id, false);
      runtime.closeDetail();
      await pending;
      if (runtime.state.detailId !== null || document.getElementById('declaration-detail').childNodes.length) throw Error('Stale detail');
      await runtime.openDetail(null);
      const warning = document.getElementById('declaration-detail').textContent;
      await runtime.selectInput(deck);
      if (deck.navigation.findings?.length) {
        runtime.install({ ...deck, slides: [], findings: deck.navigation.findings });
        actions.push(runtime.state.message);
      }
      runtime.install(deck);
      try { await runtime.openRun(''); throw Error('Accepted invalid identity'); }
      catch (e) { if (!e.message.includes('Invalid run identity')) throw e; }
      const hooks = window.observer;
      cancelled = new DOMException('Cancelled', 'AbortError');
      try { await hooks.prepare(); throw Error('Lost cancellation'); }
      catch (error) { if (error !== cancelled) throw error; }
      cancelled = null;
      await hooks.prepare();
      hooks.authenticationRequired();
      const id = runtime.runIdOf(run);
      hooks.admitted(id);
      hooks.output(id, null);
      hooks.completed({ runId: id }, null, null);
      hooks.failed(warning);
      hooks.record(run.startRecord);
      hooks.gap();
      const failed = [runtime.state.apiGap, runtime.state.apiRun.ambiguous, runtime.state.outputError];
      hooks.release();
      hooks.execution({ globalObserver: false });
      hooks.execution({ globalObserver: true });
      const old = streams.at(-1);
      hooks.execution({ globalObserver: true });
      const current = streams.at(-1);
      current.onopen();
      old.onerror();
      if (!old.closed || current.closed || runtime.state.connection !== 'connected') throw Error('Stale stream');
      current.onmessage({ data: '' });
      const malformed = runtime.state.connection;
      current.onopen();
      // Fill the observer's bounded history from the same retained run
      // before delivering a fresh stream. Check eviction at the boundary.
      runtime.state.runs = Array(20).fill(run);
      current.onmessage({ data: JSON.stringify(records[0]) });
      if (runtime.state.runs.length !== 20) throw Error('History limit');
      runtime.state.runs = [];
      runtime.state.lastSeq = 0;
      for (const record of records) current.onmessage({ data: JSON.stringify(record) });
      current.onmessage({ data: JSON.stringify(records.at(-1)) });
      if (runtime.state.connection !== 'connected' || !runtime.state.runs.length) throw Error(runtime.state.connection);
      selected = {};
      const following = runtime.following();
      runtime.replayLatest();
      const held = runtime.held(following), pinned = runtime.pin(following);
      runtime.state.joined.set(following, runtime.liveRuns().at(-1));
      const live = { following, held, pinned, lag: runtime.lag(), count: runtime.liveRuns().length, last: runtime.state.lastSeq };
      selected = deck;
      runtime.live();
      runtime.replay();
      runtime.live();
      prepare = () => Promise.resolve();
      runtime.replayLatest();
      await Promise.resolve();
      runtime.live();
      prepare = () => Promise.reject(new Error(warning));
      runtime.replayLatest();
      await Promise.resolve();
      await Promise.resolve();
      const replayError = runtime.state.replayError;
      const evidence = !!runtime.evidence(), snapshot = !!runtime.snapshot();
      current.onerror();
      if (runtime.state.connection !== 'reconnecting' || !current.closed) throw Error('No reconnect');
      return () => {
        const reconnected = streams.length === 3 && !streams.at(-1).closed;
        if (!reconnected) throw Error('Reconnect timer');
        runtime.reset();
        const selection = runtime.selection();
        runtime.clear('done');
        document.getElementById('cm-map').remove();
        runtime.render();
        return { reached: [...reached], fixtures: [...fixtures.values()], result: { methods: Object.keys(runtime), steps, inspectors, details, selection,
          actions, failed, malformed, live, warning, refusal, replayError, evidence, snapshot, reconnected, disconnected: streams.at(-1).closed,
          cleared: runtime.state.deck === null && runtime.state.message === 'done' } };
      };
    };
  }, { input, examples, draft });
  await page.clock.fastForward(750);
  const reconnect = await finish.evaluateHandle(done => done());
  await page.clock.fastForward(1600);
  const result = await reconnect.evaluate(done => done());
  assert.deepEqual(errors, []);
  if (draft) assert.ok(!requested.has('/circuit/circuit-runtime.js'));
  return result;
}

test('the generated controller matches the original on the console captures in Chromium', async t => {
  // Visible where a person runs it; CI has no screen.
  const shown = { headless: !!process.env.CI };
  const browser = await chromium.launch(shown).catch(() => chromium.launch({ ...shown, channel: 'chrome' }));
  const server = http.createServer(serve);
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    const reached = new Set(), covered = new Set();
    const kernels = JSON.parse(read(path.join(CIRCUIT, 'sej/data/kernels.json')));
    for (const name of ['replay-timing-fidelity', 'ui-landing-acceptance']) {
      const load = file => read(new URL('../../../docs/' + name + '/' + file, import.meta.url));
      const input = { deck: JSON.parse(load('scene.json')), records: load('capture.sse').split('\n')
        .filter(l => l.startsWith('data: ')).map(l => JSON.parse(l.slice(6))) };
      async function run(candidate) {
        const page = await browser.newPage();
        try { return await check(page, url, input, candidate); } finally { await page.close(); }
      }
      const before = await run(null);
      const after = await run({ written, profiles, registry, contracts, digest });
      after.reached.forEach(port => reached.add(port));
      assert.deepEqual(after.result, before.result);
      for (const f of after.fixtures) {
        const source = written.sources[f.source];
        const local = await fixtureRun(source, f, { world: written.sources, contractsOf: p => contracts[p], resolutionOf: p => profiles[p] });
        const shared = fixtureRunOf(source, f, { world: written.sources, kernels, kernel: kernel.kernel.id });
        for (const result of [local, shared]) {
          assert.equal(result.caught, null, f.label + ' ' + JSON.stringify(result.caught));
          assert.equal(result.outcome, f.expect.outcome, f.label);
          assert.deepEqual(result.result, f.expect.result, f.label);
        }
        covered.add(f.label);
      }
      t.diagnostic(name + ' ' + after.result.steps.length + ' replay actions, ' + after.result.inspectors.length + ' inspectors, ' + after.result.details.length + ' detail reads');
    }
    t.diagnostic(reached.size + '/' + Object.keys(written.sources).length + ' ports reached');
    assert.deepEqual(Object.keys(written.controller.entries).filter(p => !reached.has(p)), [], 'Untested controller ports');
    const expected = Object.values(written.sources).flatMap(s => s.outcomes.map(o => s.id + '#' + o.id));
    t.diagnostic(covered.size + '/' + expected.length + ' outcomes checked on both fixture paths');
    assert.deepEqual(expected.filter(id => !covered.has(id)), [], 'Untested outcomes');
  } finally { await browser.close(); server.close(); }
});
